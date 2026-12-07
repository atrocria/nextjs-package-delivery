// models/ticket.ts
export type AccountRole = "CUSTOMER" | "ADMIN";

export type TicketStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED" | "ESCALATED" | "CLOSED";
export type TicketType = "FEEDBACK" | "COMPLAINT" | "INQUIRY";
export type TicketPriority = "LOW" | "NORMAL" | "HIGH" | "URGENT";
export type TicketCategory = "DELAYED" | "DAMAGED" | "LOST" | "WRONG_ITEM" | "STAFF_SERVICE" | "OTHER";

export const categoryLabels: Record<TicketCategory, string> = {
  DELAYED: "Delayed delivery",
  DAMAGED: "Damaged parcel",
  LOST: "Lost parcel",
  WRONG_ITEM: "Wrong item / address",
  STAFF_SERVICE: "Staff or service issue",
  OTHER: "Other",
};

export const statusLabels: Record<TicketStatus, string> = {
  OPEN: "Open",
  IN_PROGRESS: "In progress",
  RESOLVED: "Resolved",
  ESCALATED: "Escalated",
  CLOSED: "Closed",
};

export const typeLabels: Record<TicketType, string> = {
  FEEDBACK: "Feedback",
  COMPLAINT: "Complaint",
  INQUIRY: "Inquiry",
};

export const priorityLabels: Record<TicketPriority, string> = {
  LOW: "Low",
  NORMAL: "Normal",
  HIGH: "High",
  URGENT: "Urgent",
};

export type TicketSummary = {
  ticket_id: string;
  ticket_number: string; // e.g. TKT-20261202-00000001
  type: TicketType;
  category: TicketCategory | null;
  subject: string;
  customer_name: string;
  priority: TicketPriority;
  current_status: TicketStatus;
  rating: number | null;
  created_at: string;
};

export type TicketResponse = {
  response_id: string;
  author_name: string;
  author_role: AccountRole | "SYSTEM";
  message: string;
  status_after: TicketStatus | null;
  created_at: string;
};

export type TicketDetail = TicketSummary & {
  description: string;
  evidence_urls: string[];
  rating_comment: string | null;
  responses: TicketResponse[];
};

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; code?: "AUTH_REQUIRED"; error: string };

export const MAX_EVIDENCE_FILES = 5;
export const MAX_EVIDENCE_SIZE = 5 * 1024 * 1024; // 5 MB
export const LOW_RATING_THRESHOLD = 2; // rating <= 2 escalates