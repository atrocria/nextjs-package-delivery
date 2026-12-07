"use server";

import type { SupabaseClient } from "@supabase/supabase-js";

import { actionResult } from "@/server/actions/result";
import { optionalText, requiredText } from "@/models/validation";
import { getRole } from "@/server/data/parcels";
import { requireSession } from "@/server/data/session";
import {
  type AccountRole,
  type TicketDetail,
  type TicketPriority,
  type TicketCategory,
  type TicketStatus,
  type TicketSummary,
  type TicketType,
  LOW_RATING_THRESHOLD,
  MAX_EVIDENCE_FILES,
  MAX_EVIDENCE_SIZE,
} from "@/models/ticket";

/*
  需要的 Supabase 表（database.ts 的类型里还没有，所以这里把 client 转成无类型的）：
  tickets(ticket_id, ticket_number, user_id, customer_name, type, subject, description, priority,
          current_status, rating, rating_comment, evidence_paths text[], created_at)
  ticket_responses(response_id, ticket_id, author_id, author_name, author_role, message, status_after, created_at)
  Storage bucket: ticket-evidence (private)
*/

const BUCKET = "ticket-evidence";
const TYPES: TicketType[] = ["FEEDBACK", "COMPLAINT", "INQUIRY"];
const PRIORITIES: TicketPriority[] = ["LOW", "NORMAL", "HIGH", "URGENT"];
const CATEGORIES: TicketCategory[] = ["DELAYED", "DAMAGED", "LOST", "WRONG_ITEM", "STAFF_SERVICE", "OTHER"];
const UPDATE_STATUSES: TicketStatus[] = ["IN_PROGRESS", "ESCALATED", "RESOLVED"];

async function context() {
  const { client, user } = await requireSession();
  const db = client as unknown as SupabaseClient;
  const dbRole = await getRole(client, user.id);
  const role: AccountRole = dbRole === "ADMIN" ? "ADMIN" : "CUSTOMER";
  const { data: profile } = await db.from("profiles").select("full_name").eq("user_id", user.id).maybeSingle();
  const name = (profile?.full_name as string | undefined) || user.email || "User";
  return { db, user, role, name };
}

// ---- 记录存储 + 列表 ---------------------------------------------------
export async function loadDashboard() {
  return actionResult(async () => {
    const { db, user, role } = await context();
    let query = db.from("tickets").select("*").order("created_at", { ascending: false });
    if (role === "CUSTOMER") query = query.eq("user_id", user.id);
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return { role, tickets: (data ?? []) as TicketSummary[] };
  });
}

// ---- 状态 & 回复追踪 ---------------------------------------------------
export async function loadTicket(ticketNumber: string) {
  return actionResult(async () => {
    const number = requiredText(ticketNumber, "Ticket number", 40);
    const { db, user, role } = await context();

    const { data: ticket, error } = await db.from("tickets").select("*").eq("ticket_number", number).maybeSingle();
    if (error) throw new Error(error.message);
    if (!ticket) throw new Error("Ticket not found.");
    if (role === "CUSTOMER" && ticket.user_id !== user.id) throw new Error("Ticket not found.");

    const { data: responses } = await db
      .from("ticket_responses")
      .select("*")
      .eq("ticket_id", ticket.ticket_id)
      .order("created_at", { ascending: true });

    const evidence_urls: string[] = [];
    for (const path of (ticket.evidence_paths ?? []) as string[]) {
      const { data } = await db.storage.from(BUCKET).createSignedUrl(path, 3600);
      if (data?.signedUrl) evidence_urls.push(data.signedUrl);
    }

    return { ...ticket, evidence_urls, responses: responses ?? [] } as TicketDetail;
  });
}

// ---- 提交反馈/投诉 + 上传证据图片 ---------------------------------------
export async function submitTicket(formData: FormData) {
  return actionResult(async () => {
    const type = requiredText(String(formData.get("type") ?? ""), "Type", 20) as TicketType;
    if (!TYPES.includes(type)) throw new Error("Choose a valid type.");
    const subject = requiredText(String(formData.get("subject") ?? ""), "Subject", 120);
    const description = requiredText(String(formData.get("description") ?? ""), "Description", 2000);
    const rawPriority = String(formData.get("priority") ?? "NORMAL") as TicketPriority;
    const priority: TicketPriority = type === "COMPLAINT" && PRIORITIES.includes(rawPriority) ? rawPriority : "NORMAL";

    const rawCategory = String(formData.get("category") ?? "") as TicketCategory;
    if (type === "COMPLAINT" && !CATEGORIES.includes(rawCategory)) throw new Error("Choose a complaint category.");
    const category: TicketCategory | null = type === "COMPLAINT" ? rawCategory : null;

    const files = formData.getAll("evidence").filter((f): f is File => f instanceof File && f.size > 0);
    if (files.length > MAX_EVIDENCE_FILES) throw new Error(`Maximum ${MAX_EVIDENCE_FILES} images.`);
    for (const file of files) {
      if (!file.type.startsWith("image/")) throw new Error("Only image files are allowed.");
      if (file.size > MAX_EVIDENCE_SIZE) throw new Error("Each image must be under 5 MB.");
    }

    const { db, user, role, name } = await context();
    if (role !== "CUSTOMER") throw new Error("Only customers can submit tickets.");

    const stamp = new Date().toISOString().slice(0, 10).replaceAll("-", "");
    const ticket_number = `TKT-${stamp}-${String(Date.now()).slice(-8)}`;

    const evidence_paths: string[] = [];
    for (const file of files) {
      const ext = (file.name.split(".").pop() ?? "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
      const path = `${user.id}/${ticket_number}/${crypto.randomUUID()}.${ext || "jpg"}`;
      const { error } = await db.storage.from(BUCKET).upload(path, file, { contentType: file.type });
      if (error) throw new Error(`Image upload failed: ${error.message}`);
      evidence_paths.push(path);
    }

    const { error } = await db.from("tickets").insert({
      ticket_number,
      user_id: user.id,
      customer_name: name,
      type,
      category,
      subject,
      description,
      priority,
      current_status: "OPEN",
      evidence_paths,
    });
    if (error) throw new Error(error.message);
    return { ticket_number };
  });
}

// ---- 进度更新 & 结案（管理员）-------------------------------------------
export async function updateTicket(ticketNumber: string, status: string, message: string) {
  return actionResult(async () => {
    const number = requiredText(ticketNumber, "Ticket number", 40);
    const next = status as TicketStatus;
    if (!UPDATE_STATUSES.includes(next)) throw new Error("Choose a valid status.");
    const text = requiredText(message, "Response", 1000);

    const { db, user, role, name } = await context();
    if (role !== "ADMIN") throw new Error("Only administrators can update tickets.");

    const { data: ticket } = await db.from("tickets").select("ticket_id").eq("ticket_number", number).maybeSingle();
    if (!ticket) throw new Error("Ticket not found.");

    const { error: updateError } = await db
      .from("tickets")
      .update({ current_status: next })
      .eq("ticket_id", ticket.ticket_id);
    if (updateError) throw new Error(updateError.message);

    const { error } = await db.from("ticket_responses").insert({
      ticket_id: ticket.ticket_id,
      author_id: user.id,
      author_name: name,
      author_role: "ADMIN",
      message: text,
      status_after: next,
    });
    if (error) throw new Error(error.message);
  });
}

// ---- 评分 + 低分自动升级 -------------------------------------------------
export async function submitRating(ticketNumber: string, rating: number, comment: string) {
  return actionResult(async () => {
    const number = requiredText(ticketNumber, "Ticket number", 40);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new Error("Rating must be 1 to 5.");
    const note = optionalText(comment, "Comment", 500);

    const { db, user } = await context();
    const { data: ticket } = await db
      .from("tickets")
      .select("ticket_id, user_id, current_status, rating")
      .eq("ticket_number", number)
      .maybeSingle();
    if (!ticket || ticket.user_id !== user.id) throw new Error("Ticket not found.");
    if (ticket.current_status !== "RESOLVED") throw new Error("You can rate a ticket only after it is resolved.");
    if (ticket.rating) throw new Error("This ticket has already been rated.");

    const escalated = rating <= LOW_RATING_THRESHOLD;
    const { error } = await db
      .from("tickets")
      .update({
        rating,
        rating_comment: note ?? null,
        ...(escalated ? { current_status: "ESCALATED", priority: "HIGH" } : { current_status: "CLOSED" }),
      })
      .eq("ticket_id", ticket.ticket_id);
    if (error) throw new Error(error.message);

    if (escalated) {
      await db.from("ticket_responses").insert({
        ticket_id: ticket.ticket_id,
        author_name: "System",
        author_role: "SYSTEM",
        message: `Automatically escalated after a low rating (${rating}/5).`,
        status_after: "ESCALATED",
      });
    }
    return { escalated };
  });
}