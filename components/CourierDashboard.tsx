"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, CheckCircle2, Clock3, Package, Truck } from "lucide-react";
import type { Parcel } from "@/models/parcel";
import { loadCourierWorkspace } from "@/server/actions/courier";
import { statusLabels } from "@/utils/supabase/parcel-types";

export default function CourierDashboard() {
  const [data, setData] = useState<{ parcels: Parcel[]; completed: number; name: string; availability: string } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    loadCourierWorkspace().then((result) => {
      if (!active) return;
      if (!result.ok) setError(result.error);
      else setData({ parcels: result.data.parcels, completed: result.data.completed, name: result.data.courier.full_name, availability: result.data.courier.availability });
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : "Unable to load deliveries.");
    });
    return () => { active = false; };
  }, []);

  const pickups = data?.parcels.filter((parcel) => parcel.current_status === "REGISTERED").length ?? 0;
  const inProgress = data ? data.parcels.length - pickups : 0;
  return (
    <div className="dashboard-background min-h-screen px-4 py-8 sm:px-7">
      <div className="mx-auto max-w-7xl">
        <header className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="text-xs font-bold tracking-[0.18em] text-[#555d61]">COURIER WORKSPACE</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#1c1c19] sm:text-4xl">Ready for the road{data ? `, ${data.name}` : ""}.</h1>
            <p className="mt-2 text-sm text-[#78756f]">Your assigned pickups and deliveries, all in one place.</p>
          </div>
          <Link href="/delivery" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#1c1c19] px-5 font-semibold text-white"><Truck size={18} /> Open deliveries <ArrowUpRight size={16} /></Link>
        </header>
        {error ? <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 text-red-700">{error}</p> : !data ? <p className="mt-6">Loading your deliveries…</p> : <>
          <div className="mt-7 grid gap-4 sm:grid-cols-3">
            {[
              { label: "Awaiting pickup", value: pickups, icon: <Package size={20} />, detail: "Registered parcels assigned to you" },
              { label: "On the move", value: inProgress, icon: <Clock3 size={20} />, detail: "Active deliveries after pickup" },
              { label: "Delivered", value: data.completed, icon: <CheckCircle2 size={20} />, detail: "Completed deliveries" },
            ].map((item) => <section key={item.label} className="rounded-[22px] border border-[#c6cbcd] bg-white p-5 shadow-sm">
              <div className="flex justify-between text-[#a8531d]"><span>{item.icon}</span><span className="text-3xl font-semibold text-[#1c1c19]">{item.value}</span></div>
              <h2 className="mt-3 font-semibold">{item.label}</h2><p className="mt-1 text-sm text-[#78756f]">{item.detail}</p>
            </section>)}
          </div>
          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
            <section className="rounded-[22px] border border-[#c6cbcd] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Your delivery queue</h2><p className="text-sm text-[#78756f]">Only parcels currently assigned to you.</p></div><Link href="/delivery" className="text-sm font-semibold text-[#a8531d]">Open map →</Link></div>
              {data.parcels.length === 0 ? <p className="py-8 text-sm text-[#78756f]">No active deliveries assigned yet.</p> : <ul className="mt-5 divide-y divide-[#e5e5e2]">
                {data.parcels.map((parcel) => <li key={parcel.parcel_id} className="flex flex-wrap justify-between gap-3 py-4">
                  <div><p className="font-semibold">{parcel.tracking_number}</p><p className="mt-1 text-sm text-[#78756f]">{parcel.current_status === "REGISTERED" ? "Pickup" : "Delivery"}: {parcel.current_status === "REGISTERED" ? parcel.pickup_address : parcel.delivery_address}</p></div>
                  <span className="h-fit rounded-full bg-[#fff1e5] px-3 py-1 text-xs font-semibold">{statusLabels[parcel.current_status]}</span>
                </li>)}
              </ul>}
            </section>
            <section className="h-fit rounded-[22px] bg-[#292923] p-6 text-white">
              <p className="text-xs font-bold tracking-widest text-[#f4b77f]">YOUR STATUS</p>
              <h2 className="mt-3 text-2xl font-semibold">{data.availability === "AVAILABLE" ? "Available" : "Unavailable"}</h2>
              <p className="mt-3 text-sm text-white/70">Availability controls new assignments. Your current deliveries remain yours.</p>
              <Link href="/settings" className="mt-5 inline-block rounded-xl bg-white px-4 py-3 text-sm font-semibold text-[#292923]">Update settings</Link>
            </section>
          </div>
        </>}
      </div>
    </div>
  );
}
