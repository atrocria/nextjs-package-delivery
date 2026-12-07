"use client";

import { useRouter } from "next/navigation";
import { type ChangeEvent, type FormEvent, type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock3, ImagePlus, MessageSquareWarning, Star, Ticket, X } from "lucide-react";

import {
  type AccountRole,
  type TicketCategory,
  type TicketDetail,
  type TicketPriority,
  type TicketStatus,
  type TicketSummary,
  type TicketType,
  LOW_RATING_THRESHOLD,
  MAX_EVIDENCE_FILES,
  MAX_EVIDENCE_SIZE,
  categoryLabels,
  priorityLabels,
  statusLabels,
  typeLabels,
} from "@/models/ticket";
import { loadDashboard, loadTicket, submitRating, submitTicket, updateTicket } from "@/server/actions/tickets";

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const fieldClass =
  "mt-1 w-full rounded-lg border border-[#d9dddf] bg-white px-3 py-2 text-sm text-[#292923] outline-none focus:border-[#ff914d]";
const cardClass =
  "rounded-[22px] border border-[#c6cbcd] bg-white p-4 shadow-[0_10px_28px_rgba(37,43,47,0.08)] sm:p-5";
const darkButton =
  "mt-2 rounded-lg bg-[#292923] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#45443c] disabled:opacity-60";

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export default function DashboardPage() {
  const router = useRouter();
  const [role, setRole] = useState<AccountRole>("CUSTOMER");
  const [tickets, setTickets] = useState<TicketSummary[]>([]);
  const [selected, setSelected] = useState<TicketDetail | null>(null);

  // submit form
  const [type, setType] = useState<TicketType>("COMPLAINT");
  const [priority, setPriority] = useState<TicketPriority>("NORMAL");
  const [category, setCategory] = useState<TicketCategory>("DELAYED");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [files, setFiles] = useState<File[]>([]);

  // admin update form
  const [newStatus, setNewStatus] = useState<TicketStatus>("IN_PROGRESS");
  const [reply, setReply] = useState("");

  // rating form
  const [rating, setRating] = useState(0);
  const [ratingComment, setRatingComment] = useState("");

  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const previews = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files]);
  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews]);

  const loadRecords = useCallback(async () => {
    try {
      const result = await loadDashboard();
      if (!result.ok) {
        if (result.code === "AUTH_REQUIRED") router.replace("/login?next=%2Ffeedback_Complaint");
        else setErrorMessage(result.error);
        return;
      }
      setRole(result.data.role);
      setTickets(result.data.tickets);
      setErrorMessage("");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to load tickets.");
    } finally {
      setIsLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadRecords();
  }, [loadRecords]);

  const openTicket = useCallback(async (ticketNumber: string) => {
    const result = await loadTicket(ticketNumber);
    if (!result.ok) {
      setErrorMessage(result.error);
      return;
    }
    setSelected(result.data);
    setRating(0);
    setRatingComment("");
    setReply("");
    setNewStatus(result.data.current_status === "OPEN" ? "IN_PROGRESS" : "RESOLVED");
  }, []);

  const total = tickets.length;
  const active = useMemo(
    () => tickets.filter((t) => t.current_status === "OPEN" || t.current_status === "IN_PROGRESS").length,
    [tickets],
  );
  const resolved = useMemo(
    () => tickets.filter((t) => t.current_status === "RESOLVED" || t.current_status === "CLOSED").length,
    [tickets],
  );
  const escalated = useMemo(() => tickets.filter((t) => t.current_status === "ESCALATED").length, [tickets]);
  const monthlyTotals = useMemo(() => {
    const totals = Array.from({ length: 12 }, () => 0);
    const year = new Date().getFullYear();
    for (const t of tickets) {
      const d = new Date(t.created_at);
      if (!Number.isNaN(d.getTime()) && d.getFullYear() === year) totals[d.getMonth()] += 1;
    }
    return totals;
  }, [tickets]);
  const monthlyPeak = Math.max(...monthlyTotals, 1);

  const title = role === "ADMIN" ? "Support control." : "We're listening.";
  const roleDescription =
    role === "ADMIN"
      ? "Review tickets, reply to customers, update progress and resolve cases."
      : "Submit feedback or complaints, attach evidence and follow every response.";

  function onPickFiles(event: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(event.target.files ?? []);
    event.target.value = "";
    setErrorMessage("");
    const next = [...files];
    for (const file of picked) {
      if (!file.type.startsWith("image/")) return setErrorMessage("Only image files are allowed.");
      if (file.size > MAX_EVIDENCE_SIZE) return setErrorMessage("Each image must be under 5 MB.");
      if (next.length >= MAX_EVIDENCE_FILES) return setErrorMessage(`Maximum ${MAX_EVIDENCE_FILES} images.`);
      next.push(file);
    }
    setFiles(next);
  }

  async function onSubmitTicket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setErrorMessage("");
    setNotice("");
    try {
      const formData = new FormData();
      formData.set("type", type);
      formData.set("priority", priority);
      formData.set("category", category);
      formData.set("subject", subject);
      formData.set("description", description);
      files.forEach((file) => formData.append("evidence", file));

      const result = await submitTicket(formData);
      if (!result.ok) throw new Error(result.error);
      setNotice(`Submitted. Your ticket number is ${result.data.ticket_number}.`);
      setSubject("");
      setDescription("");
      setFiles([]);
      await loadRecords();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to submit.");
    } finally {
      setIsSaving(false);
    }
  }

  async function onUpdateTicket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    setIsSaving(true);
    setErrorMessage("");
    setNotice("");
    try {
      const result = await updateTicket(selected.ticket_number, newStatus, reply);
      if (!result.ok) throw new Error(result.error);
      setNotice("Ticket updated.");
      setReply("");
      await Promise.all([loadRecords(), openTicket(selected.ticket_number)]);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to update the ticket.");
    } finally {
      setIsSaving(false);
    }
  }

  async function onSubmitRating(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    if (rating < 1) return setErrorMessage("Please choose a star rating.");
    setIsSaving(true);
    setErrorMessage("");
    setNotice("");
    try {
      const result = await submitRating(selected.ticket_number, rating, ratingComment);
      if (!result.ok) throw new Error(result.error);
      setNotice(
        result.data.escalated
          ? "Thanks for your feedback. Because of the low rating, your ticket was escalated to a senior team."
          : "Thanks for rating our service!",
      );
      await Promise.all([loadRecords(), openTicket(selected.ticket_number)]);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to submit rating.");
    } finally {
      setIsSaving(false);
    }
  }

  const canRate =
    role === "CUSTOMER" && selected && selected.current_status === "RESOLVED" && !selected.rating;

  return (
    <div className="dashboard-background min-h-screen px-4 py-4 sm:px-7 sm:py-6">
      <div className="mx-auto max-w-7xl">
        <header className="mb-4 flex flex-col gap-4 px-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold tracking-[0.18em] text-[#555d61]">{role} WORKSPACE</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#1c1c19] sm:text-4xl">{title}</h1>
            <p className="mt-2 text-sm text-[#78756f]">{roleDescription}</p>
          </div>
        </header>

        {errorMessage && (
          <p className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
            {errorMessage}
          </p>
        )}
        {notice && (
          <p className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">
            {notice}
          </p>
        )}

        <div className="grid gap-4 lg:grid-cols-[minmax(0,2.05fr)_minmax(300px,0.95fr)]">
          <div className="min-w-0 space-y-4">
            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Ticket metrics">
              <MetricCard
                featured
                icon={<Ticket size={19} />}
                note="Visible to your account based on its role"
                title="Total tickets"
                value={isLoading ? "—" : String(total)}
              />
              <MetricCard
                icon={<Clock3 size={19} />}
                note="Waiting for a response"
                title="Active"
                value={isLoading ? "—" : String(active)}
              />
              <MetricCard
                icon={<CheckCircle2 size={19} />}
                note="Resolved or closed"
                title="Resolved"
                value={isLoading ? "—" : String(resolved)}
              />
              <MetricCard
                icon={<AlertTriangle size={19} />}
                note="Needs senior attention"
                title="Escalated"
                value={isLoading ? "—" : String(escalated)}
              />
            </section>

            <section className={cardClass}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-[#1c1c19]">Ticket activity</h2>
                  <p className="mt-1 text-sm text-[#78756f]">
                    Tickets created by month in {new Date().getFullYear()}.
                  </p>
                </div>
                <span className="rounded-md bg-[#edf0f1] px-3 py-2 text-xs font-medium text-[#66635b]">Current year</span>
              </div>
              <div className="mt-5 h-48 rounded-xl border border-dashed border-[#aeb6ba] bg-[#e5e8e9] px-4 pt-4 sm:h-52">
                <div className="flex h-full items-end gap-2 sm:gap-3" aria-label="Monthly ticket counts" role="img">
                  {monthlyTotals.map((count, index) => {
                    const height = count === 0 ? 0 : Math.max(8, (count / monthlyPeak) * 100);
                    return (
                      <div className="flex h-full flex-1 flex-col justify-end gap-2" key={months[index]}>
                        <div
                          className="relative rounded-t-md bg-gradient-to-t from-[#1c1c19] via-[#554132] to-[#e8874c] opacity-90"
                          style={{ height: `${height}%` }}
                          title={`${months[index]}: ${count} tickets`}
                        >
                          {count > 0 && <span className="absolute inset-x-0 top-0 h-1.5 bg-[#f4b77f]" />}
                        </div>
                        <span className="text-center text-[10px] font-medium text-[#969188]">{months[index]}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            <section
              className="overflow-hidden rounded-[22px] border border-[#c6cbcd] bg-white shadow-[0_10px_28px_rgba(37,43,47,0.08)]"
              id="tickets"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-5 sm:px-6">
                <div>
                  <h2 className="text-lg font-semibold text-[#1c1c19]">
                    {role === "ADMIN" ? "All tickets" : "My tickets"}
                  </h2>
                  <p className="mt-1 text-sm text-[#78756f]">Open a ticket to see its responses and progress.</p>
                </div>
                <span className="rounded-md bg-[#edf0f1] px-3 py-2 text-xs font-semibold text-[#555d61]">
                  {isLoading ? "Loading" : `${tickets.length} records`}
                </span>
              </div>
              <div className="overflow-x-auto border-t border-[#d9dddf]">
                <table className="w-full min-w-[700px] text-left text-sm">
                  <thead className="bg-[#f1f3f4] text-xs font-semibold text-[#555d61]">
                    <tr>
                      <th className="px-5 py-3 sm:px-6">Ticket ID</th>
                      <th className="px-5 py-3">Type</th>
                      <th className="px-5 py-3">Subject</th>
                      <th className="px-5 py-3">Date</th>
                      <th className="px-5 py-3">Rating</th>
                      <th className="px-5 py-3 sm:px-6">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e6e9ea] text-[#5f5f5b]">
                    {tickets.map((t) => (
                      <tr className="transition-colors hover:bg-[#f6f8f8]" key={t.ticket_id}>
                        <td className="px-5 py-4 font-semibold text-[#1c1c19] sm:px-6">
                          <button
                            type="button"
                            className="underline decoration-[#e8874c]/50 underline-offset-4"
                            onClick={() => void openTicket(t.ticket_number)}
                          >
                            {t.ticket_number}
                          </button>
                        </td>
                        <td className="px-5 py-4">
                          {typeLabels[t.type]}
                          {t.category && <span className="block text-xs text-[#969188]">{categoryLabels[t.category]}</span>}
                        </td>
                        <td className="max-w-xs truncate px-5 py-4 text-[#78756f]">
                          {role === "ADMIN" ? `${t.customer_name} — ` : ""}
                          {t.subject}
                        </td>
                        <td className="px-5 py-4 text-[#78756f]">{formatDate(t.created_at)}</td>
                        <td className="px-5 py-4 text-[#78756f]">{t.rating ? `${t.rating}/5` : "—"}</td>
                        <td className="px-5 py-4 sm:px-6">
                          <StatusBadge status={t.current_status} />
                        </td>
                      </tr>
                    ))}
                    {!isLoading && tickets.length === 0 && (
                      <tr>
                        <td className="px-5 py-8 text-center text-sm text-[#77746c]" colSpan={6}>
                          No tickets yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <aside className="min-w-0 space-y-4">
            {role === "CUSTOMER" && (
              <section className={cardClass} id="submit">
                <div className="flex items-center gap-2">
                  <MessageSquareWarning size={18} className="text-[#a8531d]" aria-hidden="true" />
                  <h2 className="text-lg font-semibold text-[#1c1c19]">Submit feedback / complaint</h2>
                </div>
                <form className="mt-5 space-y-3" onSubmit={onSubmitTicket}>
                  <label className="block text-xs font-semibold text-[#393832]">
                    Type
                    <select className={fieldClass} value={type} onChange={(e) => setType(e.target.value as TicketType)}>
                      {Object.entries(typeLabels).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                  {type === "COMPLAINT" && (
                    <>
                    <label className="block text-xs font-semibold text-[#393832]">
                      Category
                      <select
                        className={fieldClass}
                        value={category}
                        onChange={(e) => setCategory(e.target.value as TicketCategory)}
                      >
                        {Object.entries(categoryLabels).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-xs font-semibold text-[#393832]">
                      Priority
                      <select
                        className={fieldClass}
                        value={priority}
                        onChange={(e) => setPriority(e.target.value as TicketPriority)}
                      >
                        {Object.entries(priorityLabels).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                    </>
                  )}
                  <label className="block text-xs font-semibold text-[#393832]">
                    Subject
                    <input
                      className={fieldClass}
                      required
                      maxLength={120}
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="Short summary"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#393832]">
                    Description
                    <textarea
                      className={`${fieldClass} min-h-28 resize-y`}
                      required
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Tell us what happened"
                    />
                  </label>

                  <div>
                    <p className="text-xs font-semibold text-[#393832]">
                      Evidence images (up to {MAX_EVIDENCE_FILES}, 5 MB each)
                    </p>
                    <label className="mt-1 flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-[#aeb6ba] bg-[#f6f8f8] px-3 py-3 text-sm text-[#555d61] hover:border-[#ff914d]">
                      <ImagePlus size={17} aria-hidden="true" />
                      Add images
                      <input className="sr-only" type="file" accept="image/*" multiple onChange={onPickFiles} />
                    </label>
                    {files.length > 0 && (
                      <ul className="mt-3 grid grid-cols-3 gap-2">
                        {files.map((file, index) => (
                          <li className="relative" key={`${file.name}-${index}`}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={previews[index]}
                              alt={file.name}
                              className="h-20 w-full rounded-lg border border-[#d9dddf] object-cover"
                            />
                            <button
                              type="button"
                              aria-label={`Remove ${file.name}`}
                              className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-[#1c1c19] text-white"
                              onClick={() => setFiles(files.filter((_, i) => i !== index))}
                            >
                              <X size={12} aria-hidden="true" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <button disabled={isSaving} className={darkButton}>
                    {isSaving ? "Submitting…" : "Submit"}
                  </button>
                </form>
              </section>
            )}

            <section className={cardClass} id="tracking">
              {selected ? (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-[#78756f]">
                        {typeLabels[selected.type]}
                        {selected.category ? ` · ${categoryLabels[selected.category]}` : ""} ·{" "}
                        {priorityLabels[selected.priority]} priority
                      </p>
                      <h2 className="mt-1 text-xl font-semibold text-[#1c1c19]">{selected.ticket_number}</h2>
                    </div>
                    <StatusBadge status={selected.current_status} pill />
                  </div>
                  <p className="mt-4 text-xs text-[#78756f]">Submitted {formatDate(selected.created_at)}</p>
                  <p className="mt-3 text-sm font-semibold text-[#393832]">{selected.subject}</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-[#78756f]">{selected.description}</p>

                  {selected.evidence_urls.length > 0 && (
                    <ul className="mt-4 grid grid-cols-3 gap-2">
                      {selected.evidence_urls.map((url) => (
                        <li key={url}>
                          <a href={url} target="_blank" rel="noreferrer">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={url}
                              alt="Evidence"
                              className="h-20 w-full rounded-lg border border-[#d9dddf] object-cover"
                            />
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}

                  <h3 className="mt-5 text-sm font-semibold text-[#1c1c19]">Responses & progress</h3>
                  <ol className="mt-3 space-y-3 border-l border-[#e6c19a] pl-4">
                    <li className="text-xs text-[#78756f]">
                      <span className="font-semibold text-[#393832]">Ticket created</span> ·{" "}
                      {formatDate(selected.created_at)}
                    </li>
                    {selected.responses.map((r) => (
                      <li key={r.response_id} className="text-sm">
                        <p className="text-xs text-[#78756f]">
                          <span className="font-semibold text-[#393832]">{r.author_name}</span> ·{" "}
                          {formatDate(r.created_at)}
                          {r.status_after ? ` · ${statusLabels[r.status_after]}` : ""}
                        </p>
                        <p className="mt-1 whitespace-pre-wrap text-[#5f5f5b]">{r.message}</p>
                      </li>
                    ))}
                  </ol>

                  {selected.rating && (
                    <p className="mt-4 rounded-lg bg-[#fff1e5] px-3 py-2 text-sm text-[#393832]">
                      Rating: {selected.rating}/5
                      {selected.rating_comment ? ` — ${selected.rating_comment}` : ""}
                    </p>
                  )}

                  {role === "ADMIN" && selected.current_status !== "CLOSED" && (
                    <form className="mt-5 space-y-3 border-t border-[#e6e9ea] pt-4" onSubmit={onUpdateTicket}>
                      <label className="block text-xs font-semibold text-[#393832]">
                        Update status
                        <select
                          className={fieldClass}
                          value={newStatus}
                          onChange={(e) => setNewStatus(e.target.value as TicketStatus)}
                        >
                          <option value="IN_PROGRESS">In progress</option>
                          <option value="ESCALATED">Escalated</option>
                          <option value="RESOLVED">Resolved</option>
                        </select>
                      </label>
                      <label className="block text-xs font-semibold text-[#393832]">
                        Response to customer
                        <textarea
                          className={`${fieldClass} min-h-24 resize-y`}
                          required
                          value={reply}
                          onChange={(e) => setReply(e.target.value)}
                        />
                      </label>
                      <button disabled={isSaving} className={darkButton}>
                        {newStatus === "RESOLVED" ? "Resolve ticket" : "Save update"}
                      </button>
                    </form>
                  )}

                  {canRate && (
                    <form className="mt-5 space-y-3 border-t border-[#e6e9ea] pt-4" onSubmit={onSubmitRating}>
                      <p className="text-sm font-semibold text-[#1c1c19]">How was our service?</p>
                      <div className="flex gap-1" role="radiogroup" aria-label="Rating">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            type="button"
                            key={n}
                            role="radio"
                            aria-checked={rating === n}
                            aria-label={`${n} star${n > 1 ? "s" : ""}`}
                            onClick={() => setRating(n)}
                          >
                            <Star
                              size={26}
                              className={n <= rating ? "fill-[#e8874c] text-[#e8874c]" : "text-[#aeb6ba]"}
                              aria-hidden="true"
                            />
                          </button>
                        ))}
                      </div>
                      {rating > 0 && rating <= LOW_RATING_THRESHOLD && (
                        <p className="text-xs text-[#a8531d]">
                          A low rating will automatically escalate this ticket to a senior team.
                        </p>
                      )}
                      <label className="block text-xs font-semibold text-[#393832]">
                        Comment (optional)
                        <textarea
                          className={`${fieldClass} min-h-20 resize-y`}
                          value={ratingComment}
                          onChange={(e) => setRatingComment(e.target.value)}
                        />
                      </label>
                      <button disabled={isSaving} className={darkButton}>
                        Submit rating
                      </button>
                    </form>
                  )}
                </>
              ) : (
                <>
                  <p className="text-sm font-medium text-[#78756f]">Ticket details</p>
                  <h2 className="mt-1 text-xl font-semibold text-[#1c1c19]">No ticket selected</h2>
                  <p className="mt-4 text-sm text-[#78756f]">Choose a ticket from the list to follow its progress.</p>
                </>
              )}
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status, pill = false }: { status: TicketStatus; pill?: boolean }) {
  const tone =
    status === "ESCALATED"
      ? "bg-red-50 text-red-800 ring-red-200"
      : status === "RESOLVED" || status === "CLOSED"
        ? "bg-emerald-50 text-emerald-800 ring-emerald-200"
        : "bg-[#fff1e5] text-[#393832] ring-[#f2d1b6]";
  return (
    <span
      className={`${pill ? "rounded-full px-3 py-1.5" : "rounded-md px-2.5 py-1"} text-xs font-semibold ring-1 ring-inset ${tone}`}
    >
      {statusLabels[status]}
    </span>
  );
}

function MetricCard({
  title,
  value,
  note,
  icon,
  featured = false,
}: {
  title: string;
  value: string;
  note: string;
  icon: ReactNode;
  featured?: boolean;
}) {
  return (
    <article
      className={`relative overflow-hidden rounded-2xl border p-4 shadow-[0_8px_24px_rgba(27,31,34,0.08)] transition hover:-translate-y-0.5 hover:shadow-[0_12px_30px_rgba(27,31,34,0.12)] ${
        featured
          ? "border-[#1c1c19] bg-[#1c1c19] text-white shadow-[0_10px_26px_rgba(24,25,26,0.2)]"
          : "border-[#c6cbcd] bg-white text-[#1c1c19]"
      }`}
    >
      {featured && (
        <span
          aria-hidden="true"
          className="absolute left-1/2 top-0 h-3 w-12 -translate-x-1/2 rounded-b-sm bg-[#f4b77f]/80 shadow-sm"
        />
      )}
      <div className="relative z-10 flex items-start justify-between">
        <div>
          <p className={`text-sm font-medium ${featured ? "text-white/80" : "text-[#78756f]"}`}>{title}</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight">{value}</p>
        </div>
        <span
          aria-hidden="true"
          className={`grid size-10 place-items-center rounded-2xl ${
            featured ? "bg-[#f4b77f] text-[#1c1c19]" : "bg-[#fce6d5] text-[#a8531d]"
          }`}
        >
          {icon}
        </span>
      </div>
      <p className={`relative z-10 mt-4 text-xs ${featured ? "text-white/80" : "text-[#78756f]"}`}>{note}</p>
    </article>
  );
}