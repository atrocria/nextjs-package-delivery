import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/models/database";
import {
  parseDeliveryZone,
  parsePaymentMethod,
  parsePaymentStatus,
  parseRefundStatus,
  type FeeBreakdown,
  type PaymentSummary,
  type RefundSummary,
} from "@/models/payment";
import { parseParcelStatus } from "@/models/parcel";
import type { ParcelStatus } from "@/utils/supabase/parcel-types";

type Client = SupabaseClient<Database>;
type Functions = Database["public"]["Functions"];

const paymentColumns =
  "payment_id, receipt_number, parcel_id, customer_id, amount, method, reference_number, status, paid_at, created_at";

type ParcelRef = { trackingNumber: string; stage: ParcelStatus };

async function parcelRefs(client: Client, parcelIds: number[]) {
  const unique = [...new Set(parcelIds)];
  const map = new Map<number, ParcelRef>();
  if (!unique.length) return map;
  const { data, error } = await client
    .from("parcels")
    .select("parcel_id, tracking_number, current_status")
    .in("parcel_id", unique);
  if (error) throw new Error(error.message);
  for (const row of data) {
    map.set(row.parcel_id, {
      trackingNumber: row.tracking_number,
      stage: parseParcelStatus(row.current_status),
    });
  }
  return map;
}

export async function listPayments(client: Client): Promise<PaymentSummary[]> {
  const { data, error } = await client
    .from("payments")
    .select(paymentColumns)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);

  const refs = await parcelRefs(client, data.map((row) => row.parcel_id));
  return data.map((row) => {
    const ref = refs.get(row.parcel_id);
    return {
      payment_id: row.payment_id,
      receipt_number: row.receipt_number,
      parcel_id: row.parcel_id,
      amount: Number(row.amount),
      method: parsePaymentMethod(row.method),
      status: parsePaymentStatus(row.status),
      paid_at: row.paid_at,
      created_at: row.created_at,
      reference_number: row.reference_number,
      tracking_number: ref?.trackingNumber ?? null,
      parcel_stage: ref?.stage ?? null,
    };
  });
}

export async function listRefunds(client: Client): Promise<RefundSummary[]> {
  const { data, error } = await client.rpc("refund_request_summary", {});
  if (error) throw new Error(error.message);
  return data.map((row) => ({
    request_number: row.request_number,
    receipt_number: row.receipt_number,
    tracking_number: row.tracking_number,
    paid_amount: Number(row.paid_amount),
    refund_amount: Number(row.refund_amount),
    parcel_stage: parseParcelStatus(row.parcel_stage),
    status: parseRefundStatus(row.request_status),
    reason: row.reason,
    decision_remark: row.decision_remark,
    created_at: row.created_at,
    processed_at: row.processed_at,
  }));
}

export async function getDeliveryFee(client: Client, parcelId: number): Promise<FeeBreakdown | null> {
  const { data, error } = await client.rpc("calculate_delivery_fee", { p_parcel_id: parcelId });
  if (error) throw new Error(error.message);
  const row = data?.[0];
  if (!row) return null;
  return {
    parcelId: row.parcel_id,
    weight: Number(row.weight),
    zone: parseDeliveryZone(row.zone),
    baseCharge: Number(row.base_charge),
    extraCharge: Number(row.extra_charge),
    total: Number(row.total),
  };
}

export async function createPaymentRecord(
  client: Client,
  args: Functions["create_payment_request"]["Args"]
) {
  const { data, error } = await client.rpc("create_payment_request", args);
  if (error) throw new Error(error.message);
  const row = data?.[0];
  if (!row?.receipt_number) throw new Error("The payment request was saved but no receipt number was returned.");
  return {
    receiptNumber: row.receipt_number,
    amount: Number(row.amount),
    status: parsePaymentStatus(row.payment_status),
  };
}

export async function verifyPaymentRecord(
  client: Client,
  args: Functions["verify_payment"]["Args"]
) {
  const { data, error } = await client.rpc("verify_payment", args);
  if (error) throw new Error(error.message);
  const row = data?.[0];
  if (!row) throw new Error("The payment could not be verified.");
  return { status: parsePaymentStatus(row.payment_status), paidAt: row.paid_at };
}

export async function cancelPaymentRecord(
  client: Client,
  args: Functions["cancel_unpaid_payment"]["Args"]
) {
  const { data, error } = await client.rpc("cancel_unpaid_payment", args);
  if (error) throw new Error(error.message);
  const row = data?.[0];
  if (!row) throw new Error("The payment request could not be cancelled.");
  return { status: parsePaymentStatus(row.payment_status) };
}

export async function submitRefundRecord(
  client: Client,
  args: Functions["submit_refund_request"]["Args"]
) {
  const { data, error } = await client.rpc("submit_refund_request", args);
  if (error) throw new Error(error.message);
  const row = data?.[0];
  if (!row?.request_number) throw new Error("The refund request was saved but no request number was returned.");
  return {
    requestNumber: row.request_number,
    paidAmount: Number(row.paid_amount),
    refundAmount: Number(row.refund_amount),
    status: parseRefundStatus(row.request_status),
  };
}

export async function processRefundRecord(
  client: Client,
  args: Functions["process_refund_request"]["Args"]
) {
  const { data, error } = await client.rpc("process_refund_request", args);
  if (error) throw new Error(error.message);
  const row = data?.[0];
  if (!row) throw new Error("The refund request could not be processed.");
  return {
    requestNumber: row.request_number,
    status: parseRefundStatus(row.request_status),
    refundAmount: Number(row.refund_amount),
  };
}

export async function withdrawRefundRecord(
  client: Client,
  args: Functions["withdraw_refund_request"]["Args"]
) {
  const { data, error } = await client.rpc("withdraw_refund_request", args);
  if (error) throw new Error(error.message);
  const row = data?.[0];
  if (!row) throw new Error("The refund request could not be withdrawn.");
  return { requestNumber: row.request_number, status: parseRefundStatus(row.request_status) };
}

export async function getPayableParcels(client: Client) {
  const { data, error } = await client
    .from("parcels")
    .select("parcel_id, tracking_number, current_status, weight")
    .not("current_status", "in", "(DELIVERED,CANCELLED)")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data.map((row) => ({
    parcel_id: row.parcel_id,
    tracking_number: row.tracking_number,
    current_status: parseParcelStatus(row.current_status),
    weight: row.weight === null ? null : Number(row.weight),
  }));
}
