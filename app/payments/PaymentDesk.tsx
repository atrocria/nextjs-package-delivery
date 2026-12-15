"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BadgeCheck,
  Banknote,
  CheckCircle2,
  Clock3,
  CreditCard,
  Receipt,
  RotateCcw,
  Wallet,
  XCircle,
} from "lucide-react";

import {
  canRequestRefund,
  formatMoney,
  paymentMethodLabels,
  paymentStatusLabels,
  previewRefundAmount,
  refundStatusLabels,
  deliveryZoneLabels,
  type FeeBreakdown,
  type PaymentMethod,
  type PaymentSummary,
  type RefundSummary,
} from "@/models/payment";
import type { AccountRole, ParcelStatus } from "@/utils/supabase/parcel-types";
import { statusLabels } from "@/utils/supabase/parcel-types";
import {
  abandonPayment,
  confirmPayment,
  decideRefund,
  fileRefund,
  loadPaymentDesk,
  previewDeliveryFee,
  requestPayment,
  withdrawRefund,
} from "@/server/actions/payment";

const fieldClass =
  "mt-1 w-full rounded-lg border border-[#e2d9ce] bg-white px-3 py-2 text-sm text-[#292923] outline-none focus:border-[#c46428]";
const cardClass = "rounded-[24px] border border-[#e7dfd3] bg-white p-6 shadow-sm sm:p-7";
const primaryButton =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#292923] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#45443c] disabled:opacity-60";
const ghostButton =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[#d9cfc0] bg-white px-3 py-2 text-sm font-semibold text-[#393832] transition hover:bg-[#f7f2e9] disabled:opacity-60";

const methodIcons: Record<PaymentMethod, typeof CreditCard> = {
  CARD: CreditCard,
  ONLINE_BANKING: Banknote,
  EWALLET: Wallet,
  CASH: Receipt,
};

function formatDateTime(value: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(value),
  );
}

function statusTone(status: string) {
  switch (status) {
    case "PAID":
    case "APPROVED":
      return "bg-emerald-50 text-emerald-800 ring-emerald-200";
    case "PENDING":
    case "PENDING_REVIEW":
      return "bg-[#fff1e5] text-[#8a4a17] ring-[#e6c19a]";
    case "CANCELLED":
    case "WITHDRAWN":
      return "bg-[#f2efe9] text-[#6b675e] ring-[#ddd5c8]";
    default:
      return "bg-rose-50 text-rose-700 ring-rose-200";
  }
}

type PayableParcel = {
  parcel_id: number;
  tracking_number: string;
  current_status: ParcelStatus;
  weight: number | null;
};

export default function PaymentDesk() {
  const router = useRouter();

  const [role, setRole] = useState<AccountRole>("CUSTOMER");
  const [payments, setPayments] = useState<PaymentSummary[]>([]);
  const [refunds, setRefunds] = useState<RefundSummary[]>([]);
  const [payable, setPayable] = useState<PayableParcel[]>([]);

  const [selectedParcelId, setSelectedParcelId] = useState("");
  const [fee, setFee] = useState<FeeBreakdown | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("CARD");
  const [reference, setReference] = useState("");
  const [receiptPin, setReceiptPin] = useState("");

  const [refunding, setRefunding] = useState<string>("");
  const [refundReason, setRefundReason] = useState("");
  const [decisionNotes, setDecisionNotes] = useState<Record<string, string>>({});
  const [pendingCancel, setPendingCancel] = useState("");

  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const loadDesk = useCallback(async () => {
    setIsLoading(true);
    try {
      const result = await loadPaymentDesk();
      if (!result.ok) {
        if (result.code === "AUTH_REQUIRED") {
          router.replace("/login?next=%2Fpayments");
          return;
        }
        setErrorMessage(result.error);
        return;
      }
      setRole(result.data.role);
      setPayments(result.data.payments);
      setRefunds(result.data.refunds);
      setPayable(result.data.payableParcels as PayableParcel[]);
      setErrorMessage("");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to load the payment desk.");
    } finally {
      setIsLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadDesk();
  }, [loadDesk]);

  async function chooseParcel(parcelId: string) {
    setSelectedParcelId(parcelId);
    setFee(null);
    setReceiptPin("");
    if (!parcelId) return;
    const result = await previewDeliveryFee(parcelId);
    if (!result.ok) {
      setErrorMessage(result.error);
      return;
    }
    setErrorMessage("");
    setFee(result.data);
  }

  async function submitPayment() {
    if (!selectedParcelId) {
      setErrorMessage("Select a parcel before creating a payment request.");
      return;
    }
    setIsSaving(true);
    setErrorMessage("");
    setNotice("");
    try {
      const result = await requestPayment({
        parcelId: selectedParcelId,
        method,
        referenceNumber: reference,
      });
      if (!result.ok) throw new Error(result.error);
      setReceiptPin(result.data.receiptNumber);
      setNotice(
        `Payment request created. Receipt ${result.data.receiptNumber} for ${formatMoney(result.data.amount)} — pay at the counter or by transfer, then an administrator confirms it.`,
      );
      setSelectedParcelId("");
      setFee(null);
      setReference("");
      await loadDesk();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to create the payment request.");
    } finally {
      setIsSaving(false);
    }
  }

  async function cancelPayment(receiptNumber: string) {
    setIsSaving(true);
    setErrorMessage("");
    setNotice("");
    try {
      const result = await abandonPayment(receiptNumber);
      if (!result.ok) throw new Error(result.error);
      setNotice(`Payment request ${receiptNumber} was cancelled. The record is kept for audit.`);
      setPendingCancel("");
      await loadDesk();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to cancel this payment request.");
    } finally {
      setIsSaving(false);
    }
  }

  async function submitRefund(receiptNumber: string) {
    setIsSaving(true);
    setErrorMessage("");
    setNotice("");
    try {
      const result = await fileRefund({ receiptNumber, reason: refundReason });
      if (!result.ok) throw new Error(result.error);
      setNotice(
        `Refund request ${result.data.requestNumber} submitted. Proposed refund ${formatMoney(result.data.refundAmount)} of ${formatMoney(result.data.paidAmount)}.`,
      );
      setRefunding("");
      setRefundReason("");
      await loadDesk();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to submit the refund request.");
    } finally {
      setIsSaving(false);
    }
  }

  async function withdraw(requestNumber: string) {
    setIsSaving(true);
    setErrorMessage("");
    setNotice("");
    try {
      const result = await withdrawRefund(requestNumber);
      if (!result.ok) throw new Error(result.error);
      setNotice(`Refund request ${requestNumber} was withdrawn. The payment stays unchanged.`);
      await loadDesk();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to withdraw this request.");
    } finally {
      setIsSaving(false);
    }
  }

  async function verify(receiptNumber: string) {
    setIsSaving(true);
    setErrorMessage("");
    setNotice("");
    try {
      const result = await confirmPayment(receiptNumber);
      if (!result.ok) throw new Error(result.error);
      setNotice(`Payment ${receiptNumber} is now marked as paid.`);
      await loadDesk();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to confirm this payment.");
    } finally {
      setIsSaving(false);
    }
  }

  async function decide(requestNumber: string, decision: "APPROVED" | "REJECTED") {
    setIsSaving(true);
    setErrorMessage("");
    setNotice("");
    try {
      const result = await decideRefund(requestNumber, decision, decisionNotes[requestNumber] ?? "");
      if (!result.ok) throw new Error(result.error);
      setNotice(
        `Refund request ${requestNumber} is ${result.data.status.toLowerCase()}. Refunded ${formatMoney(result.data.refundAmount)}.`,
      );
      setDecisionNotes((current) => ({ ...current, [requestNumber]: "" }));
      await loadDesk();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to process this request.");
    } finally {
      setIsSaving(false);
    }
  }

  const pendingPayments = useMemo(
    () => payments.filter((payment) => payment.status === "PENDING"),
    [payments],
  );
  const paidPayments = useMemo(
    () => payments.filter((payment) => payment.status === "PAID"),
    [payments],
  );
  const openRefunds = useMemo(
    () => refunds.filter((refund) => refund.status === "PENDING_REVIEW"),
    [refunds],
  );

  return (
    <div className="min-h-[calc(100vh-76px)] bg-[#fff9ef] px-4 py-8 sm:px-7 sm:py-12">
      <div className="mx-auto max-w-6xl">
        <Link className="text-sm font-semibold text-[#716d64] hover:text-[#292923]" href="/dashboard">
          ← Back to dashboard
        </Link>

        <header className="mt-5 rounded-[24px] bg-[#292923] p-6 text-white sm:p-8">
          <p className="text-xs font-bold tracking-[0.16em] text-[#f4b77f]">MODULE 7 &amp; 8</p>
          <h1 className="mt-2 text-2xl font-semibold sm:text-3xl">Payment and refund desk</h1>
          <p className="mt-2 max-w-2xl text-sm text-white/70">
            {role === "ADMIN"
              ? "Confirm bank transfers, then approve or reject cancellation and refund requests."
              : "Create a payment request for a parcel, follow its status, and claim a refund when a delivery is cancelled."}
          </p>
        </header>

        {isLoading && (
          <p className="mt-5 rounded-xl border border-[#e7dfd3] bg-white px-4 py-3 text-sm text-[#77746c]">
            Loading payment records…
          </p>
        )}
        {errorMessage && (
          <p className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
            {errorMessage}
          </p>
        )}
        {notice && (
          <p className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">
            {notice}
          </p>
        )}
        {receiptPin && (
          <p className="mt-5 rounded-xl border border-[#e6c19a] bg-[#fff1e5] px-4 py-3 text-sm font-semibold text-[#393832]">
            Your receipt number: <span className="tracking-[0.08em]">{receiptPin}</span>
          </p>
        )}

        {!isLoading && role === "DELIVERY" && (
          <section className={`${cardClass} mt-6`}>
            <h2 className="text-lg font-semibold text-[#292923]">Not available for courier accounts</h2>
            <p className="mt-2 text-sm text-[#77746c]">
              Payment and refund handling belongs to customers and administrators only.
            </p>
          </section>
        )}

        {!isLoading && role === "CUSTOMER" && (
          <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
            <section className={cardClass}>
              <div className="flex items-center gap-3">
                <CreditCard className="text-[#c46428]" size={19} aria-hidden="true" />
                <h2 className="text-lg font-semibold text-[#292923]">Create a payment request</h2>
              </div>
              <p className="mt-2 text-sm text-[#77746c]">
                Pick one of your parcels. The delivery fee is calculated from its weight and delivery zone.
              </p>

              <div className="mt-5 space-y-4">
                <label className="block text-xs font-semibold text-[#393832]">
                  Parcel awaiting payment
                  <select
                    className={fieldClass}
                    value={selectedParcelId}
                    onChange={(event) => void chooseParcel(event.target.value)}
                  >
                    <option value="">Select a parcel</option>
                    {payable.map((parcel) => (
                      <option key={parcel.parcel_id} value={String(parcel.parcel_id)}>
                        {parcel.tracking_number} — {statusLabels[parcel.current_status]}
                        {parcel.weight === null ? "" : ` · ${parcel.weight} kg`}
                      </option>
                    ))}
                  </select>
                </label>

                {payable.length === 0 && (
                  <p className="rounded-xl bg-[#f7f5f0] px-4 py-3 text-sm text-[#77746c]">
                    No parcel is waiting for a payment. Register a parcel first.
                  </p>
                )}

                {fee && (
                  <div className="rounded-2xl border border-[#e7dfd3] bg-[#fffaf2] p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#8a867e]">
                      Delivery fee breakdown
                    </p>
                    <dl className="mt-3 space-y-2 text-sm text-[#393832]">
                      <div className="flex justify-between gap-3">
                        <dt>First kilogram</dt>
                        <dd>{formatMoney(fee.baseCharge)}</dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt>Additional {Math.max(fee.weight - 1, 0)} kg</dt>
                        <dd>{formatMoney(fee.extraCharge)}</dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt>Delivery zone</dt>
                        <dd>{deliveryZoneLabels[fee.zone]}</dd>
                      </div>
                      <div className="flex justify-between gap-3 border-t border-[#e7dfd3] pt-2 font-semibold">
                        <dt>Total payable</dt>
                        <dd>{formatMoney(fee.total)}</dd>
                      </div>
                    </dl>
                  </div>
                )}

                <fieldset disabled={!selectedParcelId} className="space-y-3">
                  <legend className="text-xs font-semibold text-[#393832]">Payment method</legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(Object.keys(paymentMethodLabels) as PaymentMethod[]).map((key) => {
                      const Icon = methodIcons[key];
                      const active = method === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setMethod(key)}
                          className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition ${
                            active
                              ? "border-[#292923] bg-[#292923] text-white"
                              : "border-[#e2d9ce] bg-white text-[#393832] hover:bg-[#f7f2e9]"
                          }`}
                        >
                          <Icon size={16} aria-hidden="true" />
                          {paymentMethodLabels[key]}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                <label className="block text-xs font-semibold text-[#393832]">
                  Payment reference (optional)
                  <input
                    className={fieldClass}
                    maxLength={60}
                    placeholder="Bank transfer reference or card approval code"
                    value={reference}
                    onChange={(event) => setReference(event.target.value)}
                  />
                </label>

                <button
                  type="button"
                  className={primaryButton}
                  disabled={isSaving || !selectedParcelId}
                  onClick={() => void submitPayment()}
                >
                  {isSaving ? "Saving…" : "Create payment request"}
                </button>
              </div>
            </section>

            <div className="space-y-6">
              <section className={cardClass}>
                <div className="flex items-center gap-3">
                  <Clock3 className="text-[#c46428]" size={19} aria-hidden="true" />
                  <h2 className="text-lg font-semibold text-[#292923]">Awaiting confirmation</h2>
                </div>
                <ul className="mt-4 space-y-3">
                  {pendingPayments.map((payment) => (
                    <li key={payment.payment_id} className="rounded-2xl border border-[#e7dfd3] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold tracking-[0.04em] text-[#292923]">
                          {payment.receipt_number}
                        </span>
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${statusTone(payment.status)}`}>
                          {paymentStatusLabels[payment.status]}
                        </span>
                      </div>
                      <p className="mt-2 text-sm text-[#77746c]">
                        {payment.tracking_number ?? "Parcel removed"} · {formatMoney(payment.amount)} ·{" "}
                        {paymentMethodLabels[payment.method]}
                      </p>
                      <p className="mt-1 text-xs text-[#8a867e]">Raised {formatDateTime(payment.created_at)}</p>
                      {pendingCancel === payment.receipt_number ? (
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            className={primaryButton}
                            disabled={isSaving}
                            onClick={() => void cancelPayment(payment.receipt_number)}
                          >
                            Confirm cancellation
                          </button>
                          <button type="button" className={ghostButton} onClick={() => setPendingCancel("")}>
                            Keep request
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className={`${ghostButton} mt-3`}
                          onClick={() => setPendingCancel(payment.receipt_number)}
                        >
                          <XCircle size={15} aria-hidden="true" /> Cancel this request
                        </button>
                      )}
                    </li>
                  ))}
                  {pendingPayments.length === 0 && (
                    <li className="rounded-xl bg-[#f7f5f0] px-4 py-3 text-sm text-[#77746c]">
                      Nothing is awaiting confirmation.
                    </li>
                  )}
                </ul>
              </section>

              <section className={cardClass}>
                <div className="flex items-center gap-3">
                  <BadgeCheck className="text-[#c46428]" size={19} aria-hidden="true" />
                  <h2 className="text-lg font-semibold text-[#292923]">Paid records</h2>
                </div>
                <ul className="mt-4 space-y-3">
                  {paidPayments.map((payment) => {
                    const eligible =
                      payment.parcel_stage !== null &&
                      canRequestRefund(payment.status, payment.parcel_stage);
                    const preview =
                      eligible && payment.parcel_stage !== null
                        ? previewRefundAmount(payment.amount, payment.parcel_stage)
                        : 0;
                    return (
                      <li key={payment.payment_id} className="rounded-2xl border border-[#e7dfd3] p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold tracking-[0.04em] text-[#292923]">
                            {payment.receipt_number}
                          </span>
                          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${statusTone(payment.status)}`}>
                            {paymentStatusLabels[payment.status]}
                          </span>
                        </div>
                        <p className="mt-2 text-sm text-[#77746c]">
                          {payment.tracking_number ?? "Parcel removed"} · {formatMoney(payment.amount)} ·{" "}
                          {payment.parcel_stage ? statusLabels[payment.parcel_stage] : "Stage unknown"}
                        </p>
                        {eligible ? (
                          <p className="mt-1 text-xs text-[#8a867e]">
                            Refund if approved: {formatMoney(preview)}
                          </p>
                        ) : (
                          <p className="mt-1 text-xs text-[#8a867e]">
                            This parcel stage no longer allows a refund.
                          </p>
                        )}
                        {refunding === payment.receipt_number ? (
                          <div className="mt-3 space-y-2">
                            <label className="block text-xs font-semibold text-[#393832]">
                              Reason for the cancellation and refund
                              <textarea
                                className={fieldClass}
                                rows={3}
                                maxLength={500}
                                value={refundReason}
                                onChange={(event) => setRefundReason(event.target.value)}
                                placeholder="At least 10 characters, for example: parcel no longer needed after the order was cancelled."
                              />
                            </label>
                            <p className="text-xs text-[#8a867e]">{refundReason.trim().length} / 500 characters</p>
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                className={primaryButton}
                                disabled={isSaving || refundReason.trim().length < 10}
                                onClick={() => void submitRefund(payment.receipt_number)}
                              >
                                Submit refund request
                              </button>
                              <button
                                type="button"
                                className={ghostButton}
                                onClick={() => {
                                  setRefunding("");
                                  setRefundReason("");
                                }}
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className={`${ghostButton} mt-3`}
                            disabled={!eligible}
                            onClick={() => {
                              setRefunding(payment.receipt_number);
                              setRefundReason("");
                            }}
                          >
                            <RotateCcw size={15} aria-hidden="true" /> Request refund
                          </button>
                        )}
                      </li>
                    );
                  })}
                  {paidPayments.length === 0 && (
                    <li className="rounded-xl bg-[#f7f5f0] px-4 py-3 text-sm text-[#77746c]">
                      No paid record yet.
                    </li>
                  )}
                </ul>
              </section>
            </div>
          </div>
        )}

        {!isLoading && role === "ADMIN" && (
          <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
            <section className={cardClass}>
              <div className="flex items-center gap-3">
                <CheckCircle2 className="text-[#c46428]" size={19} aria-hidden="true" />
                <h2 className="text-lg font-semibold text-[#292923]">Confirm pending payments</h2>
              </div>
              <p className="mt-2 text-sm text-[#77746c]">
                Confirm only after the transfer or counter payment is received.
              </p>
              <ul className="mt-4 space-y-3">
                {pendingPayments.map((payment) => (
                  <li key={payment.payment_id} className="rounded-2xl border border-[#e7dfd3] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold tracking-[0.04em] text-[#292923]">
                        {payment.receipt_number}
                      </span>
                      <span className="text-sm font-semibold text-[#393832]">{formatMoney(payment.amount)}</span>
                    </div>
                    <p className="mt-2 text-sm text-[#77746c]">
                      {payment.tracking_number ?? "Parcel removed"} · {paymentMethodLabels[payment.method]}
                    </p>
                    <p className="mt-1 text-xs text-[#8a867e]">
                      Raised {formatDateTime(payment.created_at)}
                      {payment.reference_number ? ` · Ref ${payment.reference_number}` : ""}
                    </p>
                    <button
                      type="button"
                      className={`${primaryButton} mt-3`}
                      disabled={isSaving}
                      onClick={() => void verify(payment.receipt_number)}
                    >
                      Mark as paid
                    </button>
                  </li>
                ))}
                {pendingPayments.length === 0 && (
                  <li className="rounded-xl bg-[#f7f5f0] px-4 py-3 text-sm text-[#77746c]">
                    No payment is waiting for confirmation.
                  </li>
                )}
              </ul>
            </section>

            <section className={cardClass}>
              <div className="flex items-center gap-3">
                <AlertTriangle className="text-[#c46428]" size={19} aria-hidden="true" />
                <h2 className="text-lg font-semibold text-[#292923]">Review refund requests</h2>
              </div>
              <p className="mt-2 text-sm text-[#77746c]">
                Approving cancels the parcel and refunds the calculated amount in one step.
              </p>
              <ul className="mt-4 space-y-3">
                {openRefunds.map((refund) => (
                  <li key={refund.request_number} className="rounded-2xl border border-[#e7dfd3] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold tracking-[0.04em] text-[#292923]">
                        {refund.request_number}
                      </span>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${statusTone(refund.status)}`}>
                        {refundStatusLabels[refund.status]}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-[#77746c]">
                      {refund.tracking_number} · paid {formatMoney(refund.paid_amount)} · stage{" "}
                      {statusLabels[refund.parcel_stage]}
                    </p>
                    <p className="mt-2 text-sm text-[#393832]">{refund.reason}</p>
                    <p className="mt-2 text-sm font-semibold text-[#292923]">
                      Proposed refund {formatMoney(refund.refund_amount)}
                    </p>
                    <label className="mt-3 block text-xs font-semibold text-[#393832]">
                      Decision note (optional)
                      <input
                        className={fieldClass}
                        maxLength={300}
                        value={decisionNotes[refund.request_number] ?? ""}
                        onChange={(event) =>
                          setDecisionNotes((current) => ({
                            ...current,
                            [refund.request_number]: event.target.value,
                          }))
                        }
                        placeholder="Reason shown to the customer"
                      />
                    </label>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        className={primaryButton}
                        disabled={isSaving}
                        onClick={() => void decide(refund.request_number, "APPROVED")}
                      >
                        Approve refund
                      </button>
                      <button
                        type="button"
                        className={ghostButton}
                        disabled={isSaving}
                        onClick={() => void decide(refund.request_number, "REJECTED")}
                      >
                        Reject
                      </button>
                    </div>
                  </li>
                ))}
                {openRefunds.length === 0 && (
                  <li className="rounded-xl bg-[#f7f5f0] px-4 py-3 text-sm text-[#77746c]">
                    No refund request is waiting for review.
                  </li>
                )}
              </ul>
            </section>
          </div>
        )}

        {!isLoading && role === "CUSTOMER" && (
          <section className={`${cardClass} mt-6`}>
            <h2 className="text-lg font-semibold text-[#292923]">My refund requests</h2>
            <p className="mt-2 text-sm text-[#77746c]">
              A request can be withdrawn while it is still pending review.
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#e7dfd3] text-xs uppercase tracking-wide text-[#8a867e]">
                    <th className="py-2 pr-3 font-semibold">Request</th>
                    <th className="py-2 pr-3 font-semibold">Parcel</th>
                    <th className="py-2 pr-3 font-semibold">Paid</th>
                    <th className="py-2 pr-3 font-semibold">Refund</th>
                    <th className="py-2 pr-3 font-semibold">Status</th>
                    <th className="py-2 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {refunds.map((refund) => (
                    <tr key={refund.request_number} className="border-b border-[#f0eae0] align-top">
                      <td className="py-3 pr-3 font-semibold text-[#292923]">{refund.request_number}</td>
                      <td className="py-3 pr-3 text-[#77746c]">
                        {refund.tracking_number}
                        <span className="mt-1 block text-xs">{statusLabels[refund.parcel_stage]}</span>
                      </td>
                      <td className="py-3 pr-3 text-[#393832]">{formatMoney(refund.paid_amount)}</td>
                      <td className="py-3 pr-3 text-[#393832]">{formatMoney(refund.refund_amount)}</td>
                      <td className="py-3 pr-3">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${statusTone(refund.status)}`}>
                          {refundStatusLabels[refund.status]}
                        </span>
                        {refund.decision_remark && (
                          <span className="mt-1 block text-xs text-[#8a867e]">{refund.decision_remark}</span>
                        )}
                      </td>
                      <td className="py-3">
                        {refund.status === "PENDING_REVIEW" ? (
                          <button
                            type="button"
                            className={ghostButton}
                            disabled={isSaving}
                            onClick={() => void withdraw(refund.request_number)}
                          >
                            Withdraw
                          </button>
                        ) : (
                          <span className="text-xs text-[#8a867e]">
                            {refund.processed_at ? `Processed ${formatDateTime(refund.processed_at)}` : "—"}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {refunds.length === 0 && (
                    <tr>
                      <td className="py-4 text-sm text-[#77746c]" colSpan={6}>
                        You have not submitted any refund request.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {!isLoading && role === "ADMIN" && (
          <section className={`${cardClass} mt-6`}>
            <h2 className="text-lg font-semibold text-[#292923]">All payment records</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#e7dfd3] text-xs uppercase tracking-wide text-[#8a867e]">
                    <th className="py-2 pr-3 font-semibold">Receipt</th>
                    <th className="py-2 pr-3 font-semibold">Parcel</th>
                    <th className="py-2 pr-3 font-semibold">Amount</th>
                    <th className="py-2 pr-3 font-semibold">Method</th>
                    <th className="py-2 pr-3 font-semibold">Status</th>
                    <th className="py-2 font-semibold">Paid at</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((payment) => (
                    <tr key={payment.payment_id} className="border-b border-[#f0eae0]">
                      <td className="py-3 pr-3 font-semibold text-[#292923]">{payment.receipt_number}</td>
                      <td className="py-3 pr-3 text-[#77746c]">{payment.tracking_number ?? "—"}</td>
                      <td className="py-3 pr-3 text-[#393832]">{formatMoney(payment.amount)}</td>
                      <td className="py-3 pr-3 text-[#77746c]">{paymentMethodLabels[payment.method]}</td>
                      <td className="py-3 pr-3">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${statusTone(payment.status)}`}>
                          {paymentStatusLabels[payment.status]}
                        </span>
                      </td>
                      <td className="py-3 text-[#77746c]">{formatDateTime(payment.paid_at)}</td>
                    </tr>
                  ))}
                  {payments.length === 0 && (
                    <tr>
                      <td className="py-4 text-sm text-[#77746c]" colSpan={6}>
                        No payment record exists yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
