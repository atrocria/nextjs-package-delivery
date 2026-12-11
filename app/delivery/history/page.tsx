"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowUpRight, Clock3, MapPin } from "lucide-react";
import type { CourierHistoryRecord } from "@/models/parcel";
import { loadCourierDeliveryHistory } from "@/server/actions/courier";
import { statusLabels } from "@/utils/supabase/parcel-types";

function formatAssignedDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value));
}

function isDelivered(parcel: CourierHistoryRecord) {
  return parcel.current_status === "DELIVERED" || parcel.current_status === "RECEIVED";
}

function formatAssignmentStatus(value: string) {
  const labels: Record<string, string> = {
    ASSIGNED: "Assigned",
    ACCEPTED: "Accepted",
    COMPLETED: "Completed",
    CANCELLED: "Cancelled",
    REASSIGNED: "Reassigned",
  };
  return labels[value] ?? value;
}

export default function CourierDeliveryHistoryPage() {
  const router = useRouter();
  const [records, setRecords] = useState<CourierHistoryRecord[] | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<"ALL" | "DELIVERED" | "NOT_DELIVERED">("ALL");

  useEffect(() => {
    let active = true;
    loadCourierDeliveryHistory().then((result) => {
      if (!active) return;
      if (!result.ok) {
        setError(result.error);
        if (result.code === "AUTH_REQUIRED") router.replace("/login?next=%2Fdelivery%2Fhistory");
      } else {
        setRecords(result.data);
      }
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : "Unable to load delivery history.");
    });
    return () => { active = false; };
  }, [router]);

  const deliveredRecords = records?.filter(isDelivered) ?? [];
  const notDeliveredRecords = records?.filter((parcel) => !isDelivered(parcel)) ?? [];
  const visibleRecords = filter === "DELIVERED"
    ? deliveredRecords
    : filter === "NOT_DELIVERED"
      ? notDeliveredRecords
      : records ?? [];

  return (
    <div className="dashboard-background min-h-screen px-4 py-8 sm:px-7">
      <div className="mx-auto max-w-7xl">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-4 rounded-[26px] border border-[#eee5d9] bg-white p-5 shadow-sm sm:p-7">
          <div>
            <p className="text-xs font-bold tracking-[0.18em] text-[#a8531d]">COURIER WORKSPACE</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#1c1c19] sm:text-4xl">Delivery History</h1>
            <p className="mt-2 text-sm text-[#78756f]">See delivered packages and packages that are still in progress or were unsuccessful.</p>
          </div>
          <Link href="/delivery" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#1c1c19] px-4 font-semibold text-white">
            My Deliveries <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </header>

        <section className="rounded-[22px] border border-[#eee5d9] bg-white p-5 shadow-sm sm:p-6" aria-busy={records === null && !error}>
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-[#1c1c19]">Package assignments</h2>
              <p className="mt-1 text-sm text-[#78756f]">{records ? `${records.length} total packages` : "Your delivery records"}</p>
            </div>
            <Clock3 size={20} className="text-[#a8531d]" aria-hidden="true" />
          </div>

          {error ? (
            <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>
          ) : records === null ? (
            <p className="py-10 text-center text-sm text-[#78756f]">Loading delivery history…</p>
          ) : records.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#78756f]">No package assignments yet.</p>
          ) : (
            <>
              <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filter package assignments">
                {([
                  ["ALL", "All", records.length],
                  ["DELIVERED", "Delivered", deliveredRecords.length],
                  ["NOT_DELIVERED", "Not delivered", notDeliveredRecords.length],
                ] as const).map(([value, label, count]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={filter === value}
                    onClick={() => setFilter(value)}
                    className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                      filter === value
                        ? "bg-[#292923] text-white"
                        : "border border-[#d9dddf] bg-white text-[#555d61] hover:bg-[#fff9ef]"
                    }`}
                  >
                    {label} ({count})
                  </button>
                ))}
              </div>
              {visibleRecords.length === 0 ? (
                <p className="py-10 text-center text-sm text-[#78756f]">
                  {filter === "DELIVERED" ? "No delivered packages yet." : "No undelivered packages."}
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-[#e5e5e2]">
                  {visibleRecords.map((parcel) => {
                    const delivered = isDelivered(parcel);
                    return (
                <li key={`${parcel.parcel_id}-${parcel.assigned_at}`} className="flex flex-wrap items-start justify-between gap-4 py-5">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#1c1c19]">{parcel.tracking_number}</p>
                    <p className="mt-1 text-sm text-[#78756f]">{parcel.recipient_name}</p>
                    <p className="mt-2 inline-flex items-start gap-1.5 text-sm text-[#68645d]">
                      <MapPin size={15} className="mt-0.5 shrink-0 text-[#a8531d]" aria-hidden="true" />
                      <span>{parcel.delivery_address}</span>
                    </p>
                    <p className="mt-2 text-xs text-[#9a958b]">
                      Assigned {formatAssignedDate(parcel.assigned_at)} · Assignment {formatAssignmentStatus(parcel.assignment_status)}
                    </p>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    delivered
                      ? "bg-emerald-50 text-emerald-800"
                      : parcel.current_status === "FAILED_DELIVERY" || parcel.current_status === "CANCELLED"
                      ? "bg-red-50 text-red-800"
                      : "bg-amber-50 text-amber-800"
                  }`}>
                    {statusLabels[parcel.current_status]}
                  </span>
                </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
