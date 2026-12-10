"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, MapPin, Package, RefreshCw, Truck } from "lucide-react";
import { demoParcels, demoParcelsEnabled, demoTrackingHistory } from "@/utils/demo-parcels";
import { AccountRole, courierNextStatus, ParcelStatus, statusLabels } from "@/utils/supabase/parcel-types";
import type { Parcel, TrackingEvent } from "@/models/parcel";
import { confirmParcelReceived, loadParcel as loadParcelAction, updateDeliveryStatus } from "@/server/actions/parcels";

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export default function ParcelRecord({ trackingNumber }: { trackingNumber: string }) {
  const router = useRouter();
  const [parcel, setParcel] = useState<Parcel | null>(null);
  const [events, setEvents] = useState<TrackingEvent[]>([]);
  const [role, setRole] = useState<AccountRole>("CUSTOMER");
  const [location, setLocation] = useState("");
  const [remarks, setRemarks] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isDemo, setIsDemo] = useState(false);

  const loadParcel = useCallback(async () => {
    try {
      const result = await loadParcelAction(trackingNumber);
      if (!result.ok) {
        if (result.code === "AUTH_REQUIRED" && demoParcelsEnabled) {
          const demoParcel = demoParcels.find((item) => item.tracking_number === trackingNumber.toUpperCase());
          if (!demoParcel) {
            router.replace(`/login?next=${encodeURIComponent(`/parcels/${trackingNumber}`)}`);
            return;
          }
          setParcel(demoParcel);
          setEvents(demoTrackingHistory[demoParcel.tracking_number] ?? []);
          setRole("CUSTOMER");
          setErrorMessage("");
          setIsDemo(true);
        } else if (result.code === "AUTH_REQUIRED") {
          router.replace(`/login?next=${encodeURIComponent(`/parcels/${trackingNumber}`)}`);
        } else {
          setErrorMessage(result.error);
        }
        return;
      }
      if (result.data.role === "DELIVERY") {
        router.replace(`/delivery#${encodeURIComponent(trackingNumber)}`);
        return;
      }
      setIsDemo(false);
      setParcel(result.data.parcel);
      setRole(result.data.role);
      setEvents(result.data.events);
      setErrorMessage("");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to load this parcel.");
    } finally { setIsLoading(false); }
  }, [router, trackingNumber]);

  useEffect(() => { void loadParcel(); }, [loadParcel]);

  async function updateStatus(nextStatus: ParcelStatus) {
    if (!parcel) return;
    setIsUpdating(true);
    setErrorMessage("");
    try {
      const result = await updateDeliveryStatus(parcel.tracking_number, nextStatus, location, remarks);
      if (!result.ok) throw new Error(result.error);
      setLocation("");
      setRemarks("");
      await loadParcel();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to update tracking.");
    } finally { setIsUpdating(false); }
  }

  async function confirmReceipt() {
    if (!parcel || isDemo) return;
    setIsUpdating(true);
    setErrorMessage("");
    try {
      const result = await confirmParcelReceived(parcel.tracking_number);
      if (!result.ok) throw new Error(result.error);
      await loadParcel();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to confirm receipt.");
    } finally { setIsUpdating(false); }
  }

  const nextStatus = parcel ? courierNextStatus[parcel.current_status] : undefined;
  return <div className="min-h-[calc(100vh-76px)] bg-[#fff9ef] px-4 py-8 sm:px-7 sm:py-12"><div className="mx-auto max-w-5xl">
    <Link href={isDemo ? "/dashboard" : "/parcels"} className="inline-flex items-center gap-2 text-sm font-semibold text-[#716d64] hover:text-[#292923]"><ArrowLeft size={16} /> {isDemo ? "Back to dashboard" : "Back to all parcels"}</Link>
    {isDemo && <p className="mt-5 rounded-xl border border-[#e6c19a] bg-[#fff1e5] px-4 py-3 text-sm text-[#393832]" role="status">Example data only. <Link className="font-semibold underline" href={`/login?next=${encodeURIComponent(parcel ? "/dashboard" : `/parcels/${trackingNumber}`)}`}>Sign in</Link> to view your real parcels.</p>}
    {isLoading ? <p className="mt-8 rounded-2xl border border-[#e7dfd3] bg-white p-6 text-sm text-[#77746c]">Loading parcel record…</p> : !parcel ? <section className="mt-6 rounded-[24px] border border-[#e7dfd3] bg-white p-6 shadow-sm"><h1 className="text-2xl font-semibold text-[#292923]">Parcel not available</h1><p className="mt-2 text-sm text-[#77746c]">This tracking number does not exist or your role cannot access it.</p>{errorMessage && <p className="mt-4 text-sm text-red-700" role="alert">{errorMessage}</p>}</section> : <>
      <header className="mt-6 flex flex-col justify-between gap-5 rounded-[24px] bg-[#292923] p-6 text-white sm:flex-row sm:items-center sm:p-8"><div><p className="text-xs font-bold tracking-[0.16em] text-[#f4b77f]">PARCEL RECORD</p><h1 className="mt-2 text-2xl font-semibold sm:text-3xl">{parcel.tracking_number}</h1><p className="mt-2 text-sm text-white/70">Registered {formatDate(parcel.created_at)}</p></div><span className={`rounded-full px-4 py-2 text-sm font-semibold ${parcel.current_status === "DELIVERED" ? "delivered-badge" : "bg-white/10"}`}>{statusLabels[parcel.current_status]}</span></header>
      {parcel.preferred_delivery_date && <section className="mt-5 rounded-[24px] border border-[#e7dfd3] bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-[#292923]">Shipment preferences</h2>
        <p className="mt-2 text-sm text-[#393832]">Preferred delivery: {parcel.preferred_delivery_date} · {parcel.preferred_delivery_time}</p>
        <p className="mt-1 text-sm text-[#77746c]">Payment preference: {parcel.payment_preference === "card" ? "Credit or debit card" : "Cash on pickup"}. No payment has been collected.</p>
      </section>}
      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.7fr)]"><section className="rounded-[24px] border border-[#e7dfd3] bg-white p-6 shadow-sm sm:p-8"><div className="flex items-center gap-3"><Package size={19} className="text-[#c46428]" /><h2 className="text-lg font-semibold text-[#292923]">Parcel information</h2></div><dl className="mt-6 grid gap-x-8 gap-y-5 sm:grid-cols-2"><div><dt className="text-xs font-semibold uppercase text-[#8a867e]">Description</dt><dd className="mt-1 text-sm text-[#393832]">{parcel.description || "Not provided"}</dd></div><div><dt className="text-xs font-semibold uppercase text-[#8a867e]">Weight</dt><dd className="mt-1 text-sm text-[#393832]">{parcel.weight ?? "—"} kg</dd></div><div><dt className="text-xs font-semibold uppercase text-[#8a867e]">Recipient</dt><dd className="mt-1 text-sm text-[#393832]">{parcel.recipient_name}</dd><dd className="mt-1 text-xs text-[#77746c]">{parcel.recipient_phone}</dd></div><div className="space-y-4"><div><dt className="flex items-center gap-1 text-xs font-semibold uppercase text-[#8a867e]"><MapPin size={13} /> Pickup</dt><dd className="mt-1 text-sm text-[#393832]">{parcel.pickup_address}</dd></div><div><dt className="flex items-center gap-1 text-xs font-semibold uppercase text-[#8a867e]"><MapPin size={13} /> Delivery</dt><dd className="mt-1 text-sm text-[#393832]">{parcel.delivery_address}</dd></div></div></dl></section>
        <section className="rounded-[24px] border border-[#e7dfd3] bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-center gap-3"><Truck size={19} className="text-[#c46428]" /><h2 className="text-lg font-semibold text-[#292923]">Delivery progress</h2></div>
          {parcel.current_status === "DELIVERED" && role !== "DELIVERY" ? (
            <div className="mt-5 rounded-2xl bg-[#fff6ed] p-4">
              <p className="text-sm font-semibold text-[#393832]">Your parcel {parcel.tracking_number} plopped! Did you receive it?</p>
              <div className="mt-4 flex gap-3">
                <button type="button" disabled={isUpdating || isDemo} onClick={() => void confirmReceipt()} className="min-h-10 flex-1 rounded-lg bg-[#292923] px-3 py-2 text-sm font-semibold text-white disabled:opacity-60">{isUpdating ? "Saving…" : "Yes"}</button>
                <Link href="/feedback_Complaint" className="flex min-h-10 flex-1 items-center justify-center rounded-lg border border-[#292923] px-3 py-2 text-sm font-semibold text-[#292923]">No</Link>
              </div>
              <p className="mt-3 text-xs text-[#77746c]">Select No to contact support.</p>
              {isDemo && <p className="mt-3 text-xs text-[#77746c]">Example parcels cannot be confirmed. <Link className="font-semibold underline" href={`/login?next=${encodeURIComponent(`/parcels/${trackingNumber}`)}`}>Sign in</Link> to confirm your own parcel.</p>}
            </div>
          ) : parcel.current_status === "RECEIVED" ? (
            <p className="mt-5 rounded-xl bg-[#f7f5f0] p-4 text-sm text-[#77746c]">Receipt confirmed.</p>
          ) : role === "DELIVERY" && nextStatus ? <div className="mt-5 rounded-2xl bg-[#fff6ed] p-4"><p className="text-sm font-semibold">Courier update</p><label className="mt-4 block text-xs font-semibold">Location (optional)<input className="mt-1.5 w-full rounded-lg border border-[#e2d9ce] bg-white px-3 py-2 text-sm" value={location} onChange={(event) => setLocation(event.target.value)} maxLength={200} /></label><label className="mt-3 block text-xs font-semibold">Remarks (optional)<input className="mt-1.5 w-full rounded-lg border border-[#e2d9ce] bg-white px-3 py-2 text-sm" value={remarks} onChange={(event) => setRemarks(event.target.value)} maxLength={500} /></label><button type="button" disabled={isUpdating} onClick={() => void updateStatus(nextStatus)} className="mt-4 flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#292923] px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"><RefreshCw size={15} /> {isUpdating ? "Saving…" : `Mark ${statusLabels[nextStatus].toLowerCase()}`}</button></div> : <p className="mt-5 rounded-xl bg-[#f7f5f0] p-4 text-sm text-[#77746c]">{role === "DELIVERY" ? "No further courier update is available for this parcel." : "Only the assigned courier can add delivery updates."}</p>}
        </section>
        <section className="rounded-[24px] border border-[#e7dfd3] bg-white p-6 shadow-sm sm:p-8 lg:col-span-2"><h2 className="text-lg font-semibold text-[#292923]">Tracking history</h2><ol className="mt-6 space-y-5">{events.map((event) => <li className="border-l-2 border-[#f4b77f] pl-4" key={event.tracking_id}><div className="flex flex-wrap justify-between gap-2"><p className="font-semibold text-[#393832]">{statusLabels[event.status]}</p><time className="text-xs text-[#8a867e]">{formatDate(event.created_at)}</time></div><p className="mt-1 text-sm text-[#77746c]">{event.remarks || "Tracking status updated."}</p>{event.location && <p className="mt-1 text-xs text-[#8a867e]">{event.location}</p>}</li>)}{events.length === 0 && <li className="text-sm text-[#77746c]">No tracking updates have been recorded.</li>}</ol></section></div>
      {errorMessage && <p className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">{errorMessage}</p>}</>}
  </div></div>;
}
