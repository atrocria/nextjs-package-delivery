"use client";

import { useEffect, useState, type FormEvent } from "react";
import { loadCourierSettings, saveCourierAvailability, saveCourierVehicle } from "@/server/actions/courier";

const fieldClass = "w-full rounded-xl border border-[#d7d7d2] bg-white px-4 py-2 text-sm outline-none focus:border-[#ff914d]";

export default function CourierSettings() {
  const [vehicle, setVehicle] = useState("");
  const [registration, setRegistration] = useState("");
  const [availability, setAvailability] = useState("AVAILABLE");
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    loadCourierSettings().then((result) => {
      if (!active) return;
      if (!result.ok) setError(result.error);
      else {
        setVehicle(result.data.vehicle_type ?? "");
        setRegistration(result.data.vehicle_registration ?? "");
        setAvailability(result.data.availability);
        setLoaded(true);
      }
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : "Unable to load courier settings.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function changeAvailability(value: string) {
    setSaving(true); setError(""); setMessage("");
    try {
      const result = await saveCourierAvailability(value);
      if (!result.ok) throw new Error(result.error);
      setAvailability(result.data.availability);
      setMessage("Availability updated.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to update availability."); }
    finally { setSaving(false); }
  }
  async function saveVehicle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(""); setMessage("");
    try {
      const result = await saveCourierVehicle(vehicle, registration);
      if (!result.ok) throw new Error(result.error);
      setVehicle(result.data.vehicle_type ?? "");
      setRegistration(result.data.vehicle_registration ?? "");
      setMessage("Vehicle details saved.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to save vehicle details."); }
    finally { setSaving(false); }
  }
  return <section className="mt-6 rounded-2xl border border-[#e5e5e2] bg-white p-6">
    <h2 className="text-xl font-semibold">Courier settings</h2>
    <p className="mt-1 text-sm text-[#78756f]">Manage your availability and vehicle details separately from your contact details.</p>
    {loading ? <p className="mt-4 text-sm">Loading courier settings…</p> : loaded && <>
      <label className="mt-5 block text-sm font-semibold">Availability
        <select value={availability} disabled={saving} onChange={(event) => void changeAvailability(event.target.value)} className={`${fieldClass} mt-2`}>
          <option value="AVAILABLE">Available</option><option value="UNAVAILABLE">Unavailable</option>
        </select>
      </label>
      <p className="mt-1 text-xs text-[#78756f]">Unavailable couriers cannot receive new assignments. Existing assignments are unchanged.</p>
      <form onSubmit={saveVehicle} className="mt-5 space-y-4">
        <label className="block text-sm font-semibold">Vehicle type<input className={`${fieldClass} mt-2`} value={vehicle} maxLength={80} onChange={(event) => setVehicle(event.target.value)} /></label>
        <label className="block text-sm font-semibold">Vehicle registration<input className={`${fieldClass} mt-2`} value={registration} maxLength={40} onChange={(event) => setRegistration(event.target.value)} /></label>
        <button disabled={saving} className="rounded-full bg-[#292923] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Saving…" : "Save vehicle details"}</button>
      </form>
    </>}
    {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
    {message && <p role="status" className="mt-3 text-sm text-green-700">{message}</p>}
  </section>;
}
