import type { Database } from "./database";
import type { ParcelStatus } from "../utils/supabase/parcel-types";

type Tables = Database["public"]["Tables"];

export const paymentStatuses = ["PENDING", "PAID", "CANCELLED", "REFUNDED"] as const;
export type PaymentStatus = (typeof paymentStatuses)[number];

export const paymentMethods = ["CARD", "ONLINE_BANKING", "EWALLET", "CASH"] as const;
export type PaymentMethod = (typeof paymentMethods)[number];

export const refundStatuses = ["PENDING_REVIEW", "APPROVED", "REJECTED", "WITHDRAWN"] as const;
export type RefundStatus = (typeof refundStatuses)[number];

export const deliveryZones = ["WITHIN_CITY", "CROSS_STATE", "REMOTE"] as const;
export type DeliveryZone = (typeof deliveryZones)[number];

export type RefundDecision = "APPROVED" | "REJECTED";

export const paymentStatusLabels: Record<PaymentStatus, string> = {
  PENDING: "Pending payment",
  PAID: "Paid",
  CANCELLED: "Cancelled",
  REFUNDED: "Refunded",
};

export const paymentMethodLabels: Record<PaymentMethod, string> = {
  CARD: "Credit / debit card",
  ONLINE_BANKING: "Online banking",
  EWALLET: "E-wallet",
  CASH: "Cash on delivery",
};

export const refundStatusLabels: Record<RefundStatus, string> = {
  PENDING_REVIEW: "Pending review",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
};

export const deliveryZoneLabels: Record<DeliveryZone, string> = {
  WITHIN_CITY: "Within city",
  CROSS_STATE: "Cross state",
  REMOTE: "Remote area",
};

export type Payment = Omit<Tables["payments"]["Row"], "status" | "method"> & {
  status: PaymentStatus;
  method: PaymentMethod;
};

export type PaymentSummary = Pick<Payment, "payment_id" | "receipt_number" | "parcel_id" | "amount" | "method" | "status" | "paid_at" | "created_at" | "reference_number"> & {
  tracking_number: string | null;
  /** Current parcel status, used to preview the refundable amount before submitting. */
  parcel_stage: ParcelStatus | null;
};

export type RefundRequest = Omit<Tables["refund_requests"]["Row"], "status" | "parcel_stage"> & {
  status: RefundStatus;
  parcel_stage: ParcelStatus;
};

/** Shape returned by public.refund_request_summary(), already joined for display. */
export type RefundSummary = Pick<
  RefundRequest,
  "request_number" | "paid_amount" | "refund_amount" | "parcel_stage" | "status" | "reason" | "created_at"
> & {
  receipt_number: string;
  tracking_number: string;
  decision_remark: string | null;
  processed_at: string | null;
};

export type FeeBreakdown = {
  parcelId: number;
  weight: number;
  zone: DeliveryZone;
  baseCharge: number;
  extraCharge: number;
  total: number;
};

export type PaymentRequestInput = {
  parcelId: string;
  method: string;
  referenceNumber: string;
};

export type RefundRequestInput = {
  receiptNumber: string;
  reason: string;
};

export function parsePaymentStatus(value: string): PaymentStatus {
  const status = paymentStatuses.find((item) => item === value);
  if (status) return status;
  throw new Error(`Unknown payment status: ${value}`);
}

export function parsePaymentMethod(value: string): PaymentMethod {
  const method = paymentMethods.find((item) => item === value);
  if (method) return method;
  throw new Error(`Unknown payment method: ${value}`);
}

export function parseRefundStatus(value: string): RefundStatus {
  const status = refundStatuses.find((item) => item === value);
  if (status) return status;
  throw new Error(`Unknown refund status: ${value}`);
}

export function parseDeliveryZone(value: string): DeliveryZone {
  const zone = deliveryZones.find((item) => item === value);
  if (zone) return zone;
  throw new Error(`Unknown delivery zone: ${value}`);
}

export function formatMoney(value: number): string {
  return `RM ${Number(value).toFixed(2)}`;
}

/** Mirrors public.calculate_refund_amount() so the UI can preview before submitting. */
export function previewRefundAmount(paidAmount: number, stage: ParcelStatus): number {
  const paid = paidAmount > 0 ? paidAmount : 0;
  const raw = (() => {
    switch (stage) {
      case "REGISTERED":
      case "PICKED_UP":
        return paid;
      case "IN_TRANSIT":
        return Math.max(paid - 3, 0);
      case "OUT_FOR_DELIVERY":
        return paid * 0.5;
      default:
        return 0;
    }
  })();
  return Math.round(Math.min(raw, paid) * 100) / 100;
}

export function canRequestRefund(status: PaymentStatus, stage: ParcelStatus): boolean {
  if (status !== "PAID") return false;
  return stage !== "DELIVERED" && stage !== "CANCELLED";
}
