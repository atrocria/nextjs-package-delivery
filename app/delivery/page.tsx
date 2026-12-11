"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, ChevronDown, Clock3, LayoutDashboard, MapPin, Package, Truck, User } from "lucide-react";
import DeliveryMap from "@/components/DeliveryMap";
import type { Parcel } from "@/models/parcel";
import { loadCourierWorkspace } from "@/server/actions/courier";
import { updateDeliveryStatus } from "@/server/actions/parcels";
import { courierNextStatus, statusLabels, type ParcelStatus } from "@/utils/supabase/parcel-types";
import { canFailDelivery, courierDestination, googleDirectionsUrl, parcelMapLocation } from "@/utils/courier";

export default function DeliveryPage() {
  const router = useRouter();
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [startedId, setStartedId] = useState<number | null>(null);
  const [location, setLocation] = useState("");
  const [remarks, setRemarks] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [detailsOpen, setDetailsOpen] = useState(true);

  const load = useCallback(async () => {
    try {
      const result = await loadCourierWorkspace();
      if (!result.ok) {
        if (result.code === "AUTH_REQUIRED") { router.replace("/login?next=%2Fdelivery"); return; }
        throw new Error(result.error);
      }
      setParcels(result.data.parcels);
      setSelectedId((id) => {
        if (result.data.parcels.some((parcel) => parcel.parcel_id === id)) return id;
        const linked = result.data.parcels.find((parcel) => encodeURIComponent(parcel.tracking_number) === window.location.hash.slice(1));
        return linked?.parcel_id ?? result.data.parcels[0]?.parcel_id ?? null;
      });
      setHasLoaded(true);
      setError("");
      return true;
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to load assigned deliveries."); return false; }
    finally { setLoading(false); }
  }, [router]);
  useEffect(() => { void load(); }, [load]);

  const selected = parcels.find((parcel) => parcel.parcel_id === selectedId);
  const started = selected?.parcel_id === startedId;
  const nextStatus = selected ? courierNextStatus[selected.current_status] : undefined;
  const canFail = selected && canFailDelivery(selected.current_status);
  const address = selected ? courierDestination(selected.current_status, selected.pickup_address, selected.delivery_address) : "";
  const mapLink = googleDirectionsUrl(address);
  const isPickup = selected?.current_status === "REGISTERED";
  const destination = selected ? parcelMapLocation(
    isPickup ? selected.pickup_latitude : selected.delivery_latitude,
    isPickup ? selected.pickup_longitude : selected.delivery_longitude,
    address,
  ) : null;

  async function update(next: ParcelStatus) {
    if (!selected || saving) return;
    if (next === "FAILED_DELIVERY") {
      if (!remarks.trim()) { setError("Enter a reason before marking the delivery as failed."); return; }
      if (!window.confirm("Mark this delivery as failed? This will complete the assignment.")) return;
    }
    setSaving(true); setError(""); setNotice("");
    try {
      const result = await updateDeliveryStatus(selected.tracking_number, next, location, remarks);
      if (!result.ok) throw new Error(result.error);
      setLocation(""); setRemarks("");
      if (next === "DELIVERED" || next === "FAILED_DELIVERY") setStartedId(null);
      if (await load()) setNotice(`Delivery marked ${statusLabels[next].toLowerCase()}.`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to update delivery."); }
    finally { setSaving(false); }
  }

  function selectParcel(id: number) {
    setSelectedId(id); setStartedId(null); setLocation(""); setRemarks(""); setNotice(""); setError("");
    const parcel = parcels.find((item) => item.parcel_id === id);
    if (parcel) window.history.replaceState(window.history.state, "", `#${encodeURIComponent(parcel.tracking_number)}`);
  }

  return <div className={`flex ${detailsOpen ? "min-h-[100dvh]" : "h-[100dvh] min-h-[100dvh]"} flex-col bg-[#f7f7f3] lg:h-screen lg:min-h-0 lg:flex-row`}>
    <aside className="order-2 z-10 flex w-full shrink-0 flex-col border-r border-[#deded8] bg-white lg:order-1 lg:w-[390px] lg:overflow-y-auto">
      <div className="border-b border-[#e5e5e2] p-5">
        <p className="text-xs font-bold tracking-[0.16em] text-[#c46428]">PLOP COURIER</p>
        <div className="mt-1 flex items-center justify-between gap-3">
          <h1 className="text-xl font-semibold sm:text-2xl">Delivery workspace</h1>
          <button type="button" aria-expanded={detailsOpen} aria-controls="delivery-details" onClick={() => setDetailsOpen((open) => !open)} className="flex shrink-0 items-center gap-1 rounded-lg border border-[#d7d7d2] px-3 py-2 text-xs font-semibold lg:hidden">
            {detailsOpen ? "Hide details" : "Show details"} <ChevronDown size={16} aria-hidden="true" className={detailsOpen ? "rotate-180" : ""} />
          </button>
        </div>
        <p className="mt-1 text-sm text-[#78756f]">Assigned pickups and deliveries</p>
        {!detailsOpen && error && <p role="alert" className="mt-3 text-sm text-red-700 lg:hidden">{error}</p>}
        {!detailsOpen && notice && <p role="status" className="mt-3 text-sm text-green-700 lg:hidden">{notice}</p>}
      </div>
      <nav aria-label="Courier navigation" className="grid grid-cols-2 gap-2 border-b border-[#e5e5e2] p-4">
        <Link href="/dashboard" className="flex min-h-10 items-center gap-2 rounded-xl px-3 text-xs font-semibold text-[#68645d] transition hover:bg-[#fff4eb] hover:text-[#292923]">
          <LayoutDashboard size={16} aria-hidden="true" /> Dashboard
        </Link>
        <Link href="/delivery" aria-current="page" className="flex min-h-10 items-center gap-2 rounded-xl bg-[#fff1e5] px-3 text-xs font-semibold text-[#a8531d]">
          <Truck size={16} aria-hidden="true" /> My Deliveries
        </Link>
        <Link href="/delivery/history" className="flex min-h-10 items-center gap-2 rounded-xl px-3 text-xs font-semibold text-[#68645d] transition hover:bg-[#fff4eb] hover:text-[#292923]">
          <Clock3 size={16} aria-hidden="true" /> Delivery History
        </Link>
        <Link href="/settings" className="flex min-h-10 items-center gap-2 rounded-xl px-3 text-xs font-semibold text-[#68645d] transition hover:bg-[#fff4eb] hover:text-[#292923]">
          <User size={16} aria-hidden="true" /> My Profile
        </Link>
      </nav>
      <div id="delivery-details" className={`${detailsOpen ? "" : "hidden lg:block"} space-y-5 p-5`}>
        {!loading && <button type="button" disabled={saving} onClick={() => void load()} className="text-sm font-semibold text-[#a8531d] disabled:opacity-50">Refresh assignments</button>}
        {loading ? <p className="text-sm">Loading assigned deliveries…</p> : error && !selected ? <p role="alert" className="text-sm text-red-700">{error}</p> : parcels.length === 0 ? <p className="rounded-xl bg-[#f7f7f3] p-4 text-sm text-[#78756f]">No active deliveries assigned to you.</p> : <>
          <label className="block text-sm font-semibold">Assigned parcel
            <select className="mt-2 w-full rounded-xl border border-[#d7d7d2] p-3 text-sm" value={selectedId ?? ""} disabled={saving} onChange={(event) => selectParcel(Number(event.target.value))}>
              {parcels.map((parcel) => <option key={parcel.parcel_id} value={parcel.parcel_id}>{parcel.tracking_number} · {statusLabels[parcel.current_status]}</option>)}
            </select>
          </label>
          {selected && <>
            <div className="rounded-2xl bg-[#fff4e9] p-4"><div className="flex items-center justify-between gap-2"><p className="font-semibold">{selected.tracking_number}</p><span className="rounded-full bg-white px-3 py-1 text-xs font-semibold">{statusLabels[selected.current_status]}</span></div><p className="mt-2 text-sm text-[#716d64]">{selected.recipient_name} · {selected.recipient_phone}</p></div>
            <div className="space-y-3 text-sm">
              <div><p className="flex items-center gap-2 font-semibold"><Package size={16} /> Pickup</p><p className="mt-1 text-[#716d64]">{selected.pickup_address}</p></div>
              <div><p className="flex items-center gap-2 font-semibold"><MapPin size={16} /> Delivery</p><p className="mt-1 text-[#716d64]">{selected.delivery_address}</p></div>
              {selected.description && <p><span className="font-semibold">Parcel:</span> {selected.description}</p>}
            </div>
            {!started && <button type="button" onClick={() => setStartedId(selected.parcel_id)} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#292923] p-3 text-sm font-semibold text-white"><Truck size={17} /> Start delivery</button>}
            {started && <p role="status" className="text-sm text-[#716d64]">Head to {selected.current_status === "REGISTERED" ? "pickup" : "the delivery address"}. Starting navigation does not change the parcel status.</p>}
            {mapLink && <a href={mapLink} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 rounded-xl border border-[#292923] p-3 text-sm font-semibold">Open {selected.current_status === "REGISTERED" ? "pickup" : "delivery"} in Google Maps <ArrowUpRight size={16} /></a>}
            <p className="text-xs text-[#78756f]">Google receives the selected address when you open this link. Map tiles may reveal the viewed area to OpenStreetMap.</p>
            <details className="border-t border-[#e5e5e2] pt-4">
              <summary className="cursor-pointer font-semibold">Update delivery</summary>
              <label className="mt-3 block text-xs font-semibold">Location (optional)<input className="mt-1 w-full rounded-xl border border-[#d7d7d2] p-3 text-sm" maxLength={200} value={location} onChange={(event) => setLocation(event.target.value)} /></label>
              <label className="mt-3 block text-xs font-semibold">Remarks / failure reason<input className="mt-1 w-full rounded-xl border border-[#d7d7d2] p-3 text-sm" maxLength={500} value={remarks} onChange={(event) => setRemarks(event.target.value)} /></label>
              {canFail && <button type="button" disabled={saving} onClick={() => void update("FAILED_DELIVERY")} className="mt-4 w-full rounded-xl border border-red-300 p-3 text-sm font-semibold text-red-700 disabled:opacity-50">Mark delivery failed</button>}
            </details>
            {nextStatus && (nextStatus !== "PICKED_UP" || started) && <button type="button" disabled={saving} onClick={() => void update(nextStatus)} className="w-full rounded-xl bg-[#ff914d] p-3 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Saving…" : `Mark ${statusLabels[nextStatus].toLowerCase()}`}</button>}
          </>}
        </>}
        {selected && error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        {notice && <p role="status" className="text-sm text-green-700">{notice}</p>}
        <p className="text-xs text-[#78756f]">Use your location to see a straight-line guide to the pin. This is not a road route. Place a pin manually if the parcel has no saved coordinates.</p>
      </div>
    </aside>
    <div className={`relative order-1 flex ${detailsOpen ? "h-[60dvh] min-h-[320px] flex-auto" : "min-h-[200px] flex-1"} flex-col lg:order-2 lg:h-full lg:min-h-0 lg:flex-1`}>
      <Link href="/dashboard" className="absolute right-4 top-4 z-[600] rounded-xl bg-[#292923] px-4 py-3 text-sm font-semibold text-white shadow-lg">← Dashboard</Link>
      {(hasLoaded || Boolean(error)) && <DeliveryMap key={selected?.parcel_id ?? "none"} destinationKey={selected ? `${selected.parcel_id}:${isPickup ? "pickup" : "delivery"}` : null} latitude={destination?.latitude ?? null} longitude={destination?.longitude ?? null} targetLabel={isPickup ? "Pickup" : "Delivery"} />}
    </div>
  </div>;
}
