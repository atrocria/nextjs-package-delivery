"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, RefreshCw, Truck } from "lucide-react";
import type { Courier, ParcelSummary } from "@/models/parcel";
import { assignDelivery, loadDashboard } from "@/server/actions/parcels";
import { statusLabels } from "@/utils/supabase/parcel-types";

const fieldClass =
  "mt-1 w-full rounded-xl border border-[#d9dddf] bg-white px-3 py-2.5 text-sm text-[#292923] outline-none focus:border-[#ff914d] focus:ring-2 focus:ring-[#ff914d]/15";

export default function AdminDeliveryAssignment() {
  const router = useRouter();
  const [parcels, setParcels] = useState<ParcelSummary[]>([]);
  const [couriers, setCouriers] = useState<Courier[]>([]);
  const [trackingNumber, setTrackingNumber] = useState("");
  const [courierId, setCourierId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadOptions = useCallback(async () => {
    setLoading(true);
    try {
      const result = await loadDashboard();
      if (!result.ok) {
        if (result.code === "AUTH_REQUIRED") {
          router.replace("/login?next=%2Fcouriers");
          return;
        }
        setError(result.error);
        return;
      }
      if (result.data.role !== "ADMIN") {
        router.replace("/dashboard");
        return;
      }
      setParcels(result.data.parcels);
      setCouriers(result.data.couriers);
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load assignment options.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadOptions();
  }, [loadOptions]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await assignDelivery(trackingNumber, courierId);
      if (!result.ok) throw new Error(result.error);
      setTrackingNumber("");
      setCourierId("");
      setNotice("Driver assigned to the parcel.");
      await loadOptions();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to assign this driver.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section id="assign-driver" className="mb-6 rounded-[22px] border border-[#eee5d9] bg-white p-5 shadow-[0_8px_24px_rgba(54,41,25,0.05)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Truck size={19} className="text-[#a8531d]" aria-hidden="true" />
            <h2 className="text-lg font-semibold text-[#1c1c19]">Assign driver</h2>
          </div>
          <p className="mt-1 text-sm text-[#78756f]">Choose a parcel and an available courier.</p>
        </div>
        <button type="button" onClick={() => void loadOptions()} disabled={loading || saving} className="inline-flex items-center gap-2 rounded-lg border border-[#e5e5e2] px-3 py-2 text-xs font-semibold text-[#555d61] hover:bg-[#fff9ef] disabled:opacity-50">
          <RefreshCw size={14} aria-hidden="true" /> Refresh
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 grid gap-3 sm:grid-cols-2 sm:items-end">
        <label className="block text-xs font-semibold text-[#393832]">
          Tracking number
          <select className={fieldClass} required value={trackingNumber} onChange={(event) => setTrackingNumber(event.target.value)} disabled={loading || saving}>
            <option value="">Select a parcel</option>
            {parcels.map((parcel) => (
              <option value={parcel.tracking_number} key={parcel.parcel_id}>
                {parcel.tracking_number} — {statusLabels[parcel.current_status]}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs font-semibold text-[#393832]">
          Available driver
          <select className={fieldClass} required value={courierId} onChange={(event) => setCourierId(event.target.value)} disabled={loading || saving}>
            <option value="">Select a driver</option>
            {couriers.filter((courier) => courier.availability === "AVAILABLE").map((courier) => (
              <option value={courier.user_id} key={courier.user_id}>
                {courier.full_name} — {courier.vehicle_type?.trim() || "Vehicle not registered"}
              </option>
            ))}
          </select>
        </label>
        <div className="sm:col-span-2">
          <button type="submit" disabled={loading || saving || !trackingNumber || !courierId} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#292923] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#45443c] disabled:cursor-not-allowed disabled:opacity-50">
            <ArrowUpRight size={16} aria-hidden="true" /> {saving ? "Assigning…" : "Assign driver"}
          </button>
        </div>
      </form>

      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="mt-3 text-sm text-emerald-700">{notice}</p>}
      {!loading && couriers.every((courier) => courier.availability !== "AVAILABLE") && (
        <p className="mt-3 text-xs text-[#78756f]">There are no available drivers to assign right now.</p>
      )}
    </section>
  );
}
