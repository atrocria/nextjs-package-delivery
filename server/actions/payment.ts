"use server";

import { actionResult } from "@/server/actions/result";
import { getRole } from "@/server/data/parcels";
import {
  cancelPaymentRecord,
  createPaymentRecord,
  getDeliveryFee,
  getPayableParcels,
  listPayments,
  listRefunds,
  processRefundRecord,
  submitRefundRecord,
  verifyPaymentRecord,
  withdrawRefundRecord,
} from "@/server/data/payments";
import { requireSession } from "@/server/data/session";
import { optionalText, requiredText } from "@/models/validation";
import {
  parsePaymentMethod,
  type PaymentRequestInput,
  type RefundDecision,
  type RefundRequestInput,
} from "@/models/payment";

function validReceipt(value: string) {
  if (typeof value !== "string" || !/^RCPT-[0-9A-F]{12}$/i.test(value.trim())) {
    throw new Error("Invalid payment receipt number.");
  }
  return value.trim().toUpperCase();
}

function validRequestNumber(value: string) {
  if (typeof value !== "string" || !/^RFD-[0-9A-F]{12}$/i.test(value.trim())) {
    throw new Error("Invalid refund request number.");
  }
  return value.trim().toUpperCase();
}

function validParcelId(value: string) {
  if (typeof value !== "string" || !/^\d{1,18}$/.test(value.trim())) {
    throw new Error("Select a valid parcel.");
  }
  return Number(value.trim());
}

function validDecision(value: string): RefundDecision {
  if (value !== "APPROVED" && value !== "REJECTED") throw new Error("Choose approve or reject.");
  return value;
}

/** FR-7.1 / 7.3 / 8.3 : everything the payment desk needs in one call. */
export async function loadPaymentDesk() {
  return actionResult(async () => {
    const { client, user } = await requireSession();
    const role = await getRole(client, user.id);
    const [payments, refunds, payableParcels] = await Promise.all([
      listPayments(client),
      listRefunds(client),
      role === "CUSTOMER" ? getPayableParcels(client) : Promise.resolve([]),
    ]);
    return { role, payments, refunds, payableParcels };
  });
}

/** FR-7.2 Calculate Delivery Fee (Unique Feature) */
export async function previewDeliveryFee(parcelId: string) {
  return actionResult(async () => {
    const id = validParcelId(parcelId);
    const { client } = await requireSession();
    return getDeliveryFee(client, id);
  });
}

/** FR-7.1 Receive Payment Request (Create) */
export async function requestPayment(input: PaymentRequestInput) {
  return actionResult(async () => {
    const parcelId = validParcelId(input.parcelId);
    const method = parsePaymentMethod(String(input.method));
    const reference = optionalText(input.referenceNumber, "Payment reference", 60);
    const { client, user } = await requireSession();
    if (await getRole(client, user.id) !== "CUSTOMER") {
      throw new Error("Only customers can create a payment request.");
    }
    return createPaymentRecord(client, {
      p_parcel_id: parcelId,
      p_method: method,
      p_reference_number: reference,
    });
  });
}

/** FR-7.3 Process Payment Details (Update, admin verifies the transfer) */
export async function confirmPayment(receiptNumber: string) {
  return actionResult(async () => {
    const receipt = validReceipt(receiptNumber);
    const { client, user } = await requireSession();
    if (await getRole(client, user.id) !== "ADMIN") {
      throw new Error("Only an administrator can confirm a payment.");
    }
    return verifyPaymentRecord(client, { p_receipt_number: receipt });
  });
}

/** FR-8.5 Delete replacement: withdraw an unpaid request (no physical delete) */
export async function abandonPayment(receiptNumber: string) {
  return actionResult(async () => {
    const receipt = validReceipt(receiptNumber);
    const { client, user } = await requireSession();
    if (await getRole(client, user.id) !== "CUSTOMER") {
      throw new Error("Only customers can cancel their own payment request.");
    }
    return cancelPaymentRecord(client, { p_receipt_number: receipt });
  });
}

/** FR-8.1 Submit Cancellation and Refund Request (Create) */
export async function fileRefund(input: RefundRequestInput) {
  return actionResult(async () => {
    const receipt = validReceipt(input.receiptNumber);
    const reason = requiredText(input.reason, "Reason", 500);
    if (reason.length < 10) throw new Error("Please describe the reason in at least 10 characters.");
    const { client, user } = await requireSession();
    if (await getRole(client, user.id) !== "CUSTOMER") {
      throw new Error("Only customers can submit a refund request.");
    }
    return submitRefundRecord(client, { p_receipt_number: receipt, p_reason: reason });
  });
}

/** FR-8.4 Process Cancellation and Refund Request (Update, admin side) */
export async function decideRefund(requestNumber: string, decision: string, remark: string) {
  return actionResult(async () => {
    const request = validRequestNumber(requestNumber);
    const chosen = validDecision(decision);
    const note = optionalText(remark, "Decision note", 300);
    const { client, user } = await requireSession();
    if (await getRole(client, user.id) !== "ADMIN") {
      throw new Error("Only an administrator can process a refund request.");
    }
    return processRefundRecord(client, {
      p_request_number: request,
      p_decision: chosen,
      p_remark: note,
    });
  });
}

/** FR-8.5 Delete replacement: withdraw a pending refund request */
export async function withdrawRefund(requestNumber: string) {
  return actionResult(async () => {
    const request = validRequestNumber(requestNumber);
    const { client, user } = await requireSession();
    if (await getRole(client, user.id) !== "CUSTOMER") {
      throw new Error("Only customers can withdraw their own request.");
    }
    return withdrawRefundRecord(client, { p_request_number: request });
  });
}
