"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { ChevronDown, Filter, Search } from "lucide-react";

import ParcelConfirmation from "@/components/ParcelConfirmation";
import type { ParcelSummary } from "@/models/parcel";
import { cancelCustomerParcel, loadParcelList } from "@/server/actions/parcels";
import { type AccountRole, parcelStatuses, statusLabels, terminalStatuses } from "@/utils/supabase/parcel-types";

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value));
}

const IN_PROGRESS = "in_progress";

function initialFilter(value: string | null) {
  return value === IN_PROGRESS || parcelStatuses.some((status) => status === value) ? value! : "";
}

export default function AllParcelsPage() {
  return (
    <Suspense>
      <AllParcels />
    </Suspense>
  );
}

function AllParcels() {
  const router = useRouter();
  const [role, setRole] = useState<AccountRole>("CUSTOMER");
  const [parcels, setParcels] = useState<ParcelSummary[]>([]);
  const [query, setQuery] = useState("");
  const searchParams = useSearchParams();
  const [statusFilter, setStatusFilter] = useState(() => initialFilter(searchParams.get("status")));
  const [errorMessage, setErrorMessage] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [cancelTarget, setCancelTarget] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [cancelledTracking, setCancelledTracking] = useState("");

  useEffect(() => {
    let active = true;
    loadParcelList()
      .then((result) => {
        if (!active) return;
        if (!result.ok) {
          if (result.code === "AUTH_REQUIRED") router.replace("/login?next=%2Fparcels");
          else setErrorMessage(result.error);
          return;
        }
        setRole(result.data.role);
        setParcels(result.data.parcels);
      })
      .catch((error) => {
        if (active) setErrorMessage(error instanceof Error ? error.message : "Unable to load your parcels.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [router]);

  const visibleParcels = useMemo(() => {
    const term = query.trim().toLowerCase();
    return parcels.filter((parcel) => {
      if (statusFilter === IN_PROGRESS && terminalStatuses.includes(parcel.current_status)) return false;
      if (statusFilter && statusFilter !== IN_PROGRESS && parcel.current_status !== statusFilter) return false;
      return !term || [parcel.tracking_number, parcel.recipient_name, parcel.pickup_address, parcel.delivery_address, statusLabels[parcel.current_status]]
        .some((value) => value.toLowerCase().includes(term));
    });
  }, [parcels, query, statusFilter]);

  async function cancelParcel(trackingNumber: string) {
    setErrorMessage("");
    setCancelling(true);
    try {
      const result = await cancelCustomerParcel(trackingNumber);
      if (!result.ok && result.code === "AUTH_REQUIRED") {
        router.replace("/login?next=%2Fparcels");
        return;
      }
      if (!result.ok) throw new Error(result.error);
      setParcels((current) => current.map((parcel) =>
        parcel.tracking_number === trackingNumber ? { ...parcel, current_status: "CANCELLED" } : parcel,
      ));
      setCancelledTracking(trackingNumber);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to cancel the parcel.");
    } finally {
      setCancelling(false);
    }
  }

  if (cancelledTracking) {
    return <ParcelConfirmation kind="cancelled" trackingNumber={cancelledTracking} onReturnToParcels={() => { setCancelledTracking(""); setCancelTarget(""); }} />;
  }

  return (
    <div className="dashboard-background min-h-screen px-4 py-6 sm:px-7 sm:py-8" aria-busy={isLoading}>
      <div className="mx-auto max-w-7xl">
        <header className="mb-6 flex flex-col gap-4 px-2 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-bold tracking-[0.18em] text-[#555d61]">{role} WORKSPACE</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#1c1c19] sm:text-4xl">All parcels.</h1>
            <p className="mt-2 text-sm text-[#78756f]">Every parcel linked to your account, newest first.</p>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <label className="relative block w-full sm:w-48">
              <span className="sr-only">Filter by parcel status</span>
              <Filter className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#78756f]" size={16} aria-hidden="true" />
              <select
                className="w-full cursor-pointer appearance-none rounded-xl border border-[#c6cbcd] bg-white py-2.5 pl-9 pr-9 text-sm text-[#292923] outline-none focus:border-[#ff914d]"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                <option value="">All statuses</option>
                <option value={IN_PROGRESS}>In progress</option>
                {parcelStatuses.map((status) => (
                  <option key={status} value={status}>{statusLabels[status]}</option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#78756f]" size={16} aria-hidden="true" />
            </label>
            <label className="relative block w-full sm:w-72">
              <span className="sr-only">Search parcels</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#78756f]" size={16} aria-hidden="true" />
              <input
                className="w-full rounded-xl border border-[#c6cbcd] bg-white py-2.5 pl-9 pr-3 text-sm text-[#292923] outline-none focus:border-[#ff914d]"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search tracking, recipient, address"
              />
            </label>
          </div>
        </header>

        {errorMessage && (
          <p className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
            {errorMessage}
          </p>
        )}

        <section className="overflow-hidden rounded-[22px] border border-[#c6cbcd] bg-white shadow-[0_10px_28px_rgba(37,43,47,0.08)]">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-5 sm:px-6">
            <div>
              <h2 className="text-lg font-semibold text-[#1c1c19]">Your parcels</h2>
              <p className="mt-1 text-sm text-[#78756f]">Open a record for its stored information and tracking history.</p>
            </div>
            <span className="rounded-md bg-[#edf0f1] px-3 py-2 text-xs font-semibold text-[#555d61]">
              {isLoading ? "Loading…" : `${visibleParcels.length} ${visibleParcels.length === 1 ? "record" : "records"}`}
            </span>
          </div>
          <ul className="divide-y divide-[#e6e9ea] border-t border-[#d9dddf]">
            {visibleParcels.map((parcel) => (
              <li className="space-y-2 px-5 py-4 text-sm sm:px-6" key={parcel.parcel_id}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link
                    className="break-all font-semibold text-[#1c1c19] underline decoration-[#e8874c]/50 underline-offset-4"
                    href={`/parcels/${encodeURIComponent(parcel.tracking_number)}`}
                  >
                    {parcel.tracking_number}
                  </Link>
                  <span className={`rounded-md px-2 py-1 text-xs font-semibold ${parcel.current_status === "DELIVERED" ? "delivered-badge" : "bg-[#fff1e5] text-[#393832] ring-1 ring-inset ring-[#f2d1b6]"}`}>
                    {statusLabels[parcel.current_status]}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <span className="font-medium text-[#393832]">{parcel.recipient_name}</span>
                  <span className="text-xs text-[#78756f]">{formatDate(parcel.created_at)}</span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="break-words text-[#78756f]">{parcel.pickup_address} → {parcel.delivery_address}</p>
                  {role === "CUSTOMER" && parcel.current_status === "REGISTERED" && (
                    cancelTarget === parcel.tracking_number ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs text-[#77746c]">Cancel this parcel?</span>
                        <button type="button" className="rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60" disabled={cancelling} onClick={() => void cancelParcel(parcel.tracking_number)}>
                          {cancelling ? "Cancelling…" : "Confirm cancellation"}
                        </button>
                        <button type="button" className="rounded-lg border border-[#c6cbcd] px-3 py-1.5 text-xs font-semibold text-[#393832] disabled:opacity-60" disabled={cancelling} onClick={() => setCancelTarget("")}>Keep parcel</button>
                      </div>
                    ) : (
                      <button type="button" className="text-xs font-semibold text-red-700 underline underline-offset-4 disabled:opacity-60" disabled={cancelling} aria-label={`Cancel parcel ${parcel.tracking_number}`} onClick={() => { setErrorMessage(""); setCancelTarget(parcel.tracking_number); }}>
                        Cancel
                      </button>
                    )
                  )}
                </div>
              </li>
            ))}
          </ul>
          {!isLoading && visibleParcels.length === 0 && (
            <p className="border-t border-[#d9dddf] px-5 py-8 text-center text-sm text-[#77746c]">
              {parcels.length === 0 ? "You have no parcels yet." : "No parcels match your filter or search."}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
