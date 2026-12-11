"use client";

import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { type FormEvent, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import {
  CalendarClock,
  CheckCircle2,
  Download,
  MapPin,
  Package,
  QrCode,
  Radio,
  Search,
  Truck,
  UserPlus,
} from "lucide-react";

import type { Courier, Parcel, TrackingEvent } from "@/models/parcel";
import { type AccountRole, type ParcelStatus, parcelStatuses, statusLabels } from "@/utils/supabase/parcel-types";
import { assignDelivery, loadDashboard, loadParcel, loadPublicParcel, updateDeliveryStatus } from "@/server/actions/parcels";

type ParcelDetail = Pick<
  Parcel,
  | "tracking_number"
  | "recipient_name"
  | "current_status"
  | "created_at"
  | "preferred_delivery_date"
  | "preferred_delivery_time"
> & Partial<Pick<Parcel, "recipient_phone" | "pickup_address" | "delivery_address" | "description" | "weight">>;
type ParcelData = { role: AccountRole | null; isPublic?: boolean; parcel: ParcelDetail | null; events: TrackingEvent[] };

const REFRESH_MS = 10_000;
const failureStatuses: ParcelStatus[] = ["FAILED_DELIVERY", "CANCELLED"];
const terminalStatuses: ParcelStatus[] = ["RECEIVED", "FAILED_DELIVERY", "CANCELLED"];
const progressSteps = parcelStatuses.filter((status) => !failureStatuses.includes(status));

const fieldClass =
  "mt-1 w-full rounded-lg border border-[#d9dddf] bg-white px-3 py-2 text-sm text-[#292923] outline-none focus:border-[#ff914d]";
const cardClass =
  "rounded-[22px] border border-[#c6cbcd] bg-white p-4 shadow-[0_10px_28px_rgba(37,43,47,0.08)] sm:p-5";
const darkButton =
  "rounded-lg bg-[#292923] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#45443c] disabled:opacity-60";

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export default function TrackingPage() {
  return (
    <Suspense fallback={null}>
      <TrackingContent />
    </Suspense>
  );
}

function TrackingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialNumber = (searchParams.get("tn") ?? "").toUpperCase();

  const [input, setInput] = useState(initialNumber);
  const [activeNumber, setActiveNumber] = useState(initialNumber);
  const [data, setData] = useState<ParcelData | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");

  // courier update form
  const [nextStatus, setNextStatus] = useState<ParcelStatus>(parcelStatuses[0]);
  const [location, setLocation] = useState("");
  const [remarks, setRemarks] = useState("");

  // admin courier assignment
  const [couriers, setCouriers] = useState<Courier[]>([]);
  const [courierId, setCourierId] = useState("");

  const qrRef = useRef<HTMLDivElement>(null);

  const fetchParcel = useCallback(
    async (number: string, silent = false) => {
      if (!silent) setIsLoading(true);
      try {
        const result = await loadParcel(number);
        if (!result.ok) {
          if (result.code === "AUTH_REQUIRED") {
            const publicResult = await loadPublicParcel(number);
            if (!publicResult.ok) {
              if (!silent) setErrorMessage(publicResult.error);
              return;
            }
            const pub = publicResult.data;
            setData({
              role: null,
              isPublic: true,
              parcel: pub.parcel,
              events: pub.events,
            });
            setLastUpdated(new Date());
            if (!silent) setErrorMessage(pub.parcel ? "" : "No parcel was found for this tracking number.");
          } else if (!silent) {
            setErrorMessage(result.error);
          }
          return;
        }
        const next: ParcelData = result.data;
        setData(next);
        setLastUpdated(new Date());
        if (!silent) setErrorMessage(next.parcel ? "" : "No parcel was found for this tracking number.");
      } catch (error) {
        if (!silent) setErrorMessage(error instanceof Error ? error.message : "Unable to load tracking details.");
      } finally {
        if (!silent) setIsLoading(false);
      }
    },
    [],
  );

  // load when a tracking number is chosen
  useEffect(() => {
    if (activeNumber) void fetchParcel(activeNumber);
  }, [activeNumber, fetchParcel]);

  // real-time refresh (polling) until the parcel reaches a final status
  const currentStatus = data?.parcel?.current_status;
  useEffect(() => {
    if (!activeNumber || !currentStatus || terminalStatuses.includes(currentStatus)) return;
    const timer = setInterval(() => void fetchParcel(activeNumber, true), REFRESH_MS);
    return () => clearInterval(timer);
  }, [activeNumber, currentStatus, fetchParcel]);

  // default the courier's next status to the step after the current one
  useEffect(() => {
    if (!currentStatus) return;
    const index = progressSteps.indexOf(currentStatus);
    setNextStatus(progressSteps[index + 1] ?? currentStatus);
  }, [currentStatus]);

  // administrators need the courier list for the assignment form
  const isAdmin = data?.role === "ADMIN";
  useEffect(() => {
    if (!isAdmin) return;
    void loadDashboard().then((result) => {
      if (result.ok) setCouriers(result.data.couriers as Courier[]);
    });
  }, [isAdmin]);

  async function onAssignCourier(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data?.parcel) return;
    setIsSaving(true);
    setErrorMessage("");
    setNotice("");
    try {
      const result = await assignDelivery(data.parcel.tracking_number, courierId);
      if (!result.ok) throw new Error(result.error);
      setNotice("Parcel assigned to courier personnel.");
      setCourierId("");
      await fetchParcel(data.parcel.tracking_number, true);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to assign this parcel.");
    } finally {
      setIsSaving(false);
    }
  }

  function onSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const number = input.trim().toUpperCase();
    setErrorMessage("");
    setNotice("");
    setData(null);
    if (!number) return setErrorMessage("Enter a tracking number.");
    setActiveNumber(number);
    router.replace(`/Tracking?tn=${encodeURIComponent(number)}`);
  }

  async function onUpdateStatus(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data?.parcel) return;
    setIsSaving(true);
    setErrorMessage("");
    setNotice("");
    try {
      const result = await updateDeliveryStatus(data.parcel.tracking_number, nextStatus, location, remarks);
      if (!result.ok) throw new Error(result.error);
      setNotice("Delivery status updated.");
      setLocation("");
      setRemarks("");
      await fetchParcel(data.parcel.tracking_number, true);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to update the delivery status.");
    } finally {
      setIsSaving(false);
    }
  }

  function downloadQr() {
    const canvas = qrRef.current?.querySelector("canvas");
    if (!canvas || !data?.parcel) return;
    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = `${data.parcel.tracking_number}-qr.png`;
    link.click();
  }

  const parcel = data?.parcel ?? null;
  const events = data?.events ?? [];
  const role = data?.role;
  const isFailure = parcel ? failureStatuses.includes(parcel.current_status) : false;
  const isLive = parcel ? !terminalStatuses.includes(parcel.current_status) : false;
  const lastGoodStatus = isFailure
    ? ([...events].reverse().find((e) => progressSteps.includes(e.status))?.status ?? progressSteps[0])
    : parcel?.current_status;
  const stepIndex = lastGoodStatus ? Math.max(progressSteps.indexOf(lastGoodStatus), 0) : 0;
  const progressPercent = progressSteps.length > 1 ? (stepIndex / (progressSteps.length - 1)) * 100 : 0;
const trackingUrl =
  parcel && typeof window !== "undefined"
    ? `${window.location.origin}/Tracking?tn=${encodeURIComponent(parcel.tracking_number)}`
    : "";
  const estimate = parcel ? estimateDelivery(parcel, events) : null;

  return (
    <div className="dashboard-background min-h-screen px-4 py-4 sm:px-7 sm:py-6">
      <div className="mx-auto max-w-7xl">
        <header className="mb-4 flex flex-wrap items-end justify-between gap-4 px-2">
          <div>
            <p className="text-xs font-bold tracking-[0.18em] text-[#555d61]">PARCEL TRACKING</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#1c1c19] sm:text-4xl">
              Where&apos;s my parcel?
            </h1>
            <p className="mt-2 text-sm text-[#78756f]">
              Follow your delivery in real time and review every status update.
            </p>
          </div>
          <Link href="/dashboard" className="rounded-xl bg-[#171717] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#343434]">
            Back to dashboard
          </Link>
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
            {/* Search */}
            <section className={cardClass}>
              <form className="flex flex-col gap-3 sm:flex-row sm:items-end" onSubmit={onSearch}>
                <label className="block flex-1 text-xs font-semibold text-[#393832]">
                  Tracking number
                  <input
                    className={fieldClass}
                    value={input}
                    onChange={(e) => setInput(e.target.value.toUpperCase())}
                    placeholder="PLP-YYYYMMDD-00000001"
                  />
                </label>
                <button className={`${darkButton} inline-flex items-center justify-center gap-2`} disabled={isLoading}>
                  <Search size={16} aria-hidden="true" />
                  {isLoading ? "Searching…" : "Track parcel"}
                </button>
              </form>
            </section>

            {parcel ? (
              <>
                {/* Current status + progress */}
                <section className={cardClass}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-[#78756f]">Tracking number</p>
                      <h2 className="mt-1 text-2xl font-semibold text-[#1c1c19]">
                        <Link className="underline underline-offset-4 hover:text-[#a8531d]" href={`/parcels/${encodeURIComponent(parcel.tracking_number)}`}>
                          {parcel.tracking_number}
                        </Link>
                      </h2>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <span
                        className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                          parcel.current_status === "DELIVERED"
                            ? "delivered-badge"
                            : `ring-1 ring-inset ${isFailure
                              ? "bg-red-50 text-red-800 ring-red-200"
                              : parcel.current_status === "RECEIVED"
                                ? "bg-emerald-50 text-emerald-800 ring-emerald-200"
                                : "bg-[#f5d9bb] text-[#393832] ring-[#e6c19a]"}`
                        }`}
                      >
                        {statusLabels[parcel.current_status]}
                      </span>
                      {isLive && (
                        <span className="inline-flex items-center gap-1.5 text-xs text-[#78756f]">
                          <Radio size={13} className="animate-pulse text-[#e8874c]" aria-hidden="true" />
                          Live
                          {lastUpdated ? ` · updated ${lastUpdated.toLocaleTimeString()}` : ""}
                        </span>
                      )}
                    </div>
                  </div>

                  {isFailure && (
                    <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
                      This delivery ended as “{statusLabels[parcel.current_status]}”.
                    </p>
                  )}

                  {estimate && (
                    <div className="mt-4 flex items-center gap-3 rounded-xl bg-[#fff1e5] px-4 py-3 ring-1 ring-inset ring-[#f2d1b6]">
                      <CalendarClock size={20} className="shrink-0 text-[#a8531d]" aria-hidden="true" />
                      <div>
                        <p className="text-xs font-semibold text-[#78756f]">{estimate.label}</p>
                        <p className="text-sm font-semibold text-[#1c1c19]">
                          {estimate.date}
                          {estimate.overdue && (
                            <span className="ml-2 rounded-md bg-red-50 px-2 py-0.5 text-xs text-red-800">Delayed</span>
                          )}
                        </p>
                        {estimate.note && <p className="mt-0.5 text-xs text-[#78756f]">{estimate.note}</p>}
                      </div>
                    </div>
                  )}

                  {/* progress stepper */}
                  <div className="mt-6 overflow-x-auto pb-2">
                    <div className="relative min-w-[520px] px-3">
                      <div className="absolute left-6 right-6 top-3 h-1 rounded bg-[#e5e8e9]" aria-hidden="true" />
                      <div
                        className="absolute left-6 top-3 h-1 rounded bg-gradient-to-r from-[#554132] to-[#e8874c] transition-all"
                        style={{ width: `calc((100% - 3rem) * ${progressPercent / 100})` }}
                        aria-hidden="true"
                      />
                      <ol className="relative flex justify-between">
                        {progressSteps.map((step, index) => {
                          const done = index <= stepIndex;
                          return (
                            <li key={step} className="flex w-20 flex-col items-center text-center">
                              <span
                                className={`grid size-7 place-items-center rounded-full border-2 text-[10px] font-bold ${
                                  done
                                    ? "border-[#e8874c] bg-[#e8874c] text-white"
                                    : "border-[#c6cbcd] bg-white text-[#969188]"
                                }`}
                              >
                                {done ? <CheckCircle2 size={14} aria-hidden="true" /> : index + 1}
                              </span>
                              <span
                                className={`mt-2 text-[11px] font-medium ${done ? "text-[#1c1c19]" : "text-[#969188]"}`}
                              >
                                {statusLabels[step]}
                              </span>
                            </li>
                          );
                        })}
                      </ol>
                    </div>
                  </div>
                </section>

                {/* Parcel info */}
                <section className={cardClass}>
                  <div className="flex items-center gap-2">
                    <Package size={18} className="text-[#a8531d]" aria-hidden="true" />
                    <h2 className="text-lg font-semibold text-[#1c1c19]">Parcel details</h2>
                  </div>
                  <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
                    <Info label="Recipient" value={parcel.recipient_name} />
                    {!data?.isPublic && <Info label="Phone" value={parcel.recipient_phone ?? "Not provided"} />}
                    <Info label="Pickup address" value={data?.isPublic ? "Sign in to view" : parcel.pickup_address ?? "Not provided"} />
                    <Info label="Delivery address" value={data?.isPublic ? "Sign in to view" : parcel.delivery_address ?? "Not provided"} />
                    <Info label="Weight" value={data?.isPublic ? "Sign in to view" : parcel.weight == null ? "Not provided" : `${parcel.weight} kg`} />
                    <Info label="Registered" value={formatDateTime(parcel.created_at)} />
                    {parcel.description && <Info label="Description" value={parcel.description} />}
                  </dl>
                </section>

                {/* History log */}
                <section className={cardClass}>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Truck size={18} className="text-[#a8531d]" aria-hidden="true" />
                      <h2 className="text-lg font-semibold text-[#1c1c19]">Delivery history</h2>
                    </div>
                    <span className="rounded-md bg-[#edf0f1] px-3 py-2 text-xs font-semibold text-[#555d61]">
                      {events.length} updates
                    </span>
                  </div>
                  {events.length === 0 ? (
                    <p className="mt-4 text-sm text-[#78756f]">No status updates have been recorded yet.</p>
                  ) : (
                    <ol className="mt-5 space-y-5 border-l border-[#e6c19a] pl-5">
                      {[...events].reverse().map((event, index) => (
                        <li key={event.tracking_id} className="relative">
                          <span
                            aria-hidden="true"
                            className={`absolute -left-[26px] top-1 size-3 rounded-full border-2 border-white ${
                              index === 0 ? "bg-[#e8874c]" : "bg-[#c6cbcd]"
                            }`}
                          />
                          <p className="text-sm font-semibold text-[#1c1c19]">{statusLabels[event.status]}</p>
                          <p className="mt-0.5 text-xs text-[#78756f]">{formatDateTime(event.created_at)}</p>
                          {event.location && (
                            <p className="mt-1 inline-flex items-center gap-1 text-sm text-[#5f5f5b]">
                              <MapPin size={13} aria-hidden="true" />
                              {event.location}
                            </p>
                          )}
                          {event.remarks && <p className="mt-1 text-sm text-[#78756f]">{event.remarks}</p>}
                        </li>
                      ))}
                    </ol>
                  )}
                </section>
              </>
            ) : (
              <section className={cardClass}>
                <p className="text-sm font-medium text-[#78756f]">Tracking details</p>
                <h2 className="mt-1 text-xl font-semibold text-[#1c1c19]">
                  {isLoading ? "Looking up your parcel…" : "No parcel selected"}
                </h2>
                <p className="mt-3 text-sm text-[#78756f]">
                  Enter a tracking number above, or scan a parcel QR code, to see its progress.
                </p>
              </section>
            )}
          </div>

          <aside className="min-w-0 space-y-4">
            {/* QR code */}
            <section className={cardClass}>
              <div className="flex items-center gap-2">
                <QrCode size={18} className="text-[#a8531d]" aria-hidden="true" />
                <h2 className="text-lg font-semibold text-[#1c1c19]">Parcel QR code</h2>
              </div>
              {parcel && trackingUrl ? (
                <>
                  <p className="mt-1 text-sm text-[#78756f]">Scan to open this parcel&apos;s tracking page.</p>
                  <div ref={qrRef} className="mt-4 grid place-items-center rounded-xl border border-dashed border-[#aeb6ba] bg-[#f6f8f8] p-4">
                    <QRCodeCanvas value={trackingUrl} size={180} marginSize={2} />
                    <p className="mt-3 text-xs font-semibold text-[#393832]">{parcel.tracking_number}</p>
                  </div>
                  <button
                    type="button"
                    onClick={downloadQr}
                    className={`${darkButton} mt-3 inline-flex w-full items-center justify-center gap-2`}
                  >
                    <Download size={16} aria-hidden="true" />
                    Download QR code
                  </button>
                </>
              ) : (
                <p className="mt-3 text-sm text-[#78756f]">Track a parcel to generate its QR code.</p>
              )}
            </section>

            {/* Admin: assign courier */}
            {parcel && role === "ADMIN" && (
              <section className={cardClass}>
                <div className="flex items-center gap-2">
                  <UserPlus size={18} className="text-[#a8531d]" aria-hidden="true" />
                  <h2 className="text-lg font-semibold text-[#1c1c19]">Assign courier</h2>
                </div>
                <p className="mt-1 text-sm text-[#78756f]">Assign {parcel.tracking_number} to courier personnel.</p>
                <form className="mt-5 space-y-3" onSubmit={onAssignCourier}>
                  <label className="block text-xs font-semibold text-[#393832]">
                    Courier personnel
                    <select
                      className={fieldClass}
                      required
                      value={courierId}
                      onChange={(e) => setCourierId(e.target.value)}
                    >
                      <option value="">Select courier</option>
                      {couriers.map((courier) => (
                        <option key={courier.user_id} value={courier.user_id}>
                          {courier.full_name} — {courier.staff_number}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button disabled={isSaving} className={darkButton}>
                    {isSaving ? "Assigning…" : "Assign parcel"}
                  </button>
                </form>
              </section>
            )}

            {/* Courier status update */}
            {parcel && role === "DELIVERY" && (
              <section className={cardClass}>
                <div className="flex items-center gap-2">
                  <Truck size={18} className="text-[#a8531d]" aria-hidden="true" />
                  <h2 className="text-lg font-semibold text-[#1c1c19]">Update delivery status</h2>
                </div>
                <form className="mt-5 space-y-3" onSubmit={onUpdateStatus}>
                  <label className="block text-xs font-semibold text-[#393832]">
                    New status
                    <select
                      className={fieldClass}
                      value={nextStatus}
                      onChange={(e) => setNextStatus(e.target.value as ParcelStatus)}
                    >
                      {parcelStatuses.filter((status) => status !== "RECEIVED").map((status) => (
                        <option key={status} value={status}>
                          {statusLabels[status]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-xs font-semibold text-[#393832]">
                    Location
                    <input
                      className={fieldClass}
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="e.g. Kajang sorting hub"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#393832]">
                    Remarks
                    <textarea
                      className={`${fieldClass} min-h-20 resize-y`}
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                    />
                  </label>
                  <button disabled={isSaving} className={darkButton}>
                    {isSaving ? "Saving…" : "Save update"}
                  </button>
                </form>
              </section>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}

const DEFAULT_LEAD_DAYS = 3;

// Estimated delivery: the customer's preferred date if one was chosen, otherwise registration date + 3 days.
function estimateDelivery(parcel: ParcelDetail, events: TrackingEvent[]) {
  const format = (date: Date) => new Intl.DateTimeFormat(undefined, { dateStyle: "full" }).format(date);

  if (parcel.current_status === "DELIVERED" || parcel.current_status === "RECEIVED") {
    const last = [...events].reverse().find((event) => event.status === "DELIVERED");
    return {
      label: "Delivered on",
      date: formatDateTime(last?.created_at ?? parcel.created_at),
      overdue: false,
      note: "",
    };
  }
  if (failureStatuses.includes(parcel.current_status)) {
    return { label: "Estimated delivery", date: "Not available", overdue: false, note: "This delivery has ended." };
  }

  const preferred = parcel.preferred_delivery_date ? new Date(parcel.preferred_delivery_date) : null;
  const hasPreferred = preferred !== null && !Number.isNaN(preferred.getTime());
  const target = hasPreferred
    ? (preferred as Date)
    : new Date(new Date(parcel.created_at).getTime() + DEFAULT_LEAD_DAYS * 24 * 60 * 60 * 1000);

  const endOfTarget = new Date(target);
  endOfTarget.setHours(23, 59, 59, 999);

  return {
    label: "Estimated delivery",
    date: format(target) + (hasPreferred && parcel.preferred_delivery_time ? ` · ${parcel.preferred_delivery_time}` : ""),
    overdue: Date.now() > endOfTarget.getTime(),
    note: hasPreferred
      ? "Based on the delivery date chosen when the parcel was registered."
      : `Estimated ${DEFAULT_LEAD_DAYS} days after registration.`,
  };
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-[#78756f]">{label}</dt>
      <dd className="mt-1 text-[#1c1c19]">{value}</dd>
    </div>
  );
}