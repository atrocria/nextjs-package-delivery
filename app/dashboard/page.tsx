"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Clock3,
  Package,
  Truck,
  Users,
} from "lucide-react";

import { demoParcels, demoParcelsEnabled } from "@/utils/demo-parcels";
import { type AccountRole, selectDashboardParcel, statusLabels, terminalStatuses } from "@/utils/supabase/parcel-types";
import type { ProfileSummary } from "@/models/account";
import type { Courier, ParcelSummary } from "@/models/parcel";
import { assignDelivery as assignDeliveryAction, assignRole, loadDashboard } from "@/server/actions/parcels";
import CourierDashboard from "@/components/CourierDashboard";

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dashboardYear = 2026;
const fieldClass =
  "mt-1 w-full rounded-lg border border-[#d9dddf] bg-white px-3 py-2 text-sm text-[#292923] outline-none focus:border-[#ff914d]";

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value));
}

export default function DashboardPage() {
  const router = useRouter();
  const [role, setRole] = useState<AccountRole | null>(null);
  const [parcels, setParcels] = useState<ParcelSummary[]>([]);
  const [profiles, setProfiles] = useState<ProfileSummary[]>([]);
  const [couriers, setCouriers] = useState<Courier[]>([]);
  const [selectedUser, setSelectedUser] = useState("");
  const [selectedRole, setSelectedRole] = useState<"ADMIN" | "DELIVERY">("DELIVERY");
  const [staffNumber, setStaffNumber] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [trackingSearchOpen, setTrackingSearchOpen] = useState(false);
  const [activeTrackingIndex, setActiveTrackingIndex] = useState(-1);
  const [courierId, setCourierId] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDemo, setIsDemo] = useState(false);

  const loadRecords = useCallback(async () => {
    setIsLoading(true);
    try {
      const result = await loadDashboard();
      if (!result.ok) {
        if (result.code === "AUTH_REQUIRED" && demoParcelsEnabled) {
          setRole("CUSTOMER");
          setParcels(demoParcels);
          setProfiles([]);
          setCouriers([]);
          setErrorMessage("");
          setIsDemo(true);
        } else if (result.code === "AUTH_REQUIRED") {
          router.replace("/login?next=%2Fdashboard");
        } else {
          setErrorMessage(result.error);
        }
        return;
      }

      setIsDemo(false);
      setRole(result.data.role);
      setProfiles(result.data.profiles);
      setCouriers(result.data.couriers);
      setParcels(result.data.parcels);
      setErrorMessage("");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to load parcel records.");
    } finally {
      setIsLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadRecords();
  }, [loadRecords]);

  const inProgress = useMemo(
    () => parcels.filter((parcel) => !terminalStatuses.includes(parcel.current_status)).length,
    [parcels],
  );
  const delivered = useMemo(
    () => parcels.filter((parcel) => parcel.current_status === "DELIVERED").length,
    [parcels],
  );
  const monthlyTotals = useMemo(() => {
    const totals = Array.from({ length: 12 }, () => 0);

    for (const parcel of parcels) {
      const createdAt = new Date(parcel.created_at);
      if (!Number.isNaN(createdAt.getTime()) && createdAt.getFullYear() === dashboardYear) {
        totals[createdAt.getMonth()] += 1;
      }
    }

    return totals;
  }, [parcels]);
  const monthlyPeak = Math.max(...monthlyTotals, 1);
  const matchingParcels = trackingNumber.trim()
    ? parcels.filter((parcel) => parcel.tracking_number.toUpperCase().includes(trackingNumber.trim().toUpperCase()))
    : [];
  const showTrackingOptions = trackingSearchOpen && trackingNumber.trim().length > 0;
  useEffect(() => {
    if (showTrackingOptions && activeTrackingIndex >= 0) {
      document.getElementById(`tracking-option-${activeTrackingIndex}`)?.scrollIntoView({ block: "nearest" });
    }
  }, [activeTrackingIndex, showTrackingOptions]);
  const latestParcel = role === "CUSTOMER" ? selectDashboardParcel(parcels) : parcels[0];
  const title =
    role === "ADMIN"
      ? "Operations control."
      : role === "DELIVERY"
        ? "Delivery queue."
        : "Your shipping, at a glance.";
  const roleDescription =
    role === "ADMIN"
      ? "Promote registered accounts and assign parcels to courier personnel."
      : role === "DELIVERY"
        ? "View assigned parcels and follow their delivery progress."
        : "Register parcels and follow their delivery progress.";

  async function saveRole(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setErrorMessage("");
    setNotice("");

    try {
      const result = await assignRole(selectedUser, selectedRole, staffNumber);
      if (!result.ok) throw new Error(result.error);
      setNotice("Account role updated.");
      setStaffNumber("");
      await loadRecords();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to update the account role.");
    } finally {
      setIsSaving(false);
    }
  }

  async function assignDelivery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setErrorMessage("");
    setNotice("");

    try {
      const result = await assignDeliveryAction(trackingNumber, courierId);
      if (!result.ok) throw new Error(result.error);
      setNotice("Parcel assigned to courier personnel.");
      setTrackingNumber("");
      setTrackingSearchOpen(false);
      setActiveTrackingIndex(-1);
      await loadRecords();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to assign this parcel.");
    } finally {
      setIsSaving(false);
    }
  }

  if (!isLoading && role === null) return <p role="alert" className="p-8 text-red-700">{errorMessage || "Unable to load your dashboard."}</p>;
  if (!isLoading && !isDemo && role === "DELIVERY") return <CourierDashboard />;

  return (
    <div
      className="dashboard-background min-h-screen px-4 py-6 sm:px-7 sm:py-8"
      aria-busy={isLoading}
    >
      <div className="mx-auto max-w-7xl">
        <header className="mb-6 flex flex-col gap-4 px-2 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            {isLoading ? (
              <>
                <Skeleton className="h-3 w-28 rounded" />
                <Skeleton className="mt-3 h-10 w-72 max-w-full rounded-lg sm:w-96" />
                <Skeleton className="mt-3 h-4 w-80 max-w-full rounded" />
              </>
            ) : (
              <>
                <p className="text-xs font-bold tracking-[0.18em] text-[#555d61]">{role} WORKSPACE</p>
                <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#1c1c19] sm:text-4xl">
                  {title}
                </h1>
                <p className="mt-2 text-sm text-[#78756f]">{roleDescription}</p>
              </>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {isLoading ? (
              <Skeleton className="h-11 w-40 rounded-xl" />
            ) : role === "CUSTOMER" && !isDemo ? (
              <Link
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#393127] bg-[#1c1c19] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#353128]"
                href="/parcels"
              >
                <Package className="text-[#f4b77f]" size={17} aria-hidden="true" />
                View all parcels
                <ArrowUpRight className="text-[#f4b77f]" size={15} aria-hidden="true" />
              </Link>
            ) : null}
            {isDemo ? (
              <Link
                href="/login?next=%2Fdashboard"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#393127] bg-[#1c1c19] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#353128]"
              >
                Sign in to view your parcels
              </Link>
            ) : null}
          </div>
        </header>

        {isDemo && (
          <p className="mb-4 rounded-xl border border-[#e6c19a] bg-[#fff1e5] px-4 py-3 text-sm text-[#393832]" role="status">
            Example data only. Sign in to view your real parcels and make changes.
          </p>
        )}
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

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          {role !== "ADMIN" && (
            <div className="min-w-0 space-y-6">
              <section className="grid gap-4 sm:grid-cols-3" aria-label="Parcel metrics">
                <MetricCard
                  featured
                  icon={<Package size={19} />}
                  note="Visible to your account based on its role"
                  title="Total parcels"
                  value={String(parcels.length)}
                  href={isDemo ? undefined : "/parcels"}
                  loading={isLoading}
                />
                <MetricCard
                  icon={<Clock3 size={19} />}
                  note="Awaiting the next delivery milestone"
                  title="In progress"
                  value={String(inProgress)}
                  href={isDemo ? undefined : "/parcels?status=in_progress"}
                  loading={isLoading}
                />
                <MetricCard
                  icon={<Truck size={19} />}
                  note="Completed delivery records"
                  title="Delivered"
                  value={String(delivered)}
                  href={isDemo ? undefined : "/parcels?status=DELIVERED"}
                  loading={isLoading}
                />
              </section>

              <section className="rounded-[22px] border border-[#c6cbcd] bg-white p-4 shadow-[0_10px_28px_rgba(37,43,47,0.08)] sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-[#1c1c19]">Parcel activity</h2>
                    <p className="mt-1 text-sm text-[#78756f]">
                      Parcels created by month in {dashboardYear}.
                    </p>
                  </div>
                  <span className="rounded-md bg-[#edf0f1] px-3 py-2 text-xs font-medium text-[#66635b]">
                    {dashboardYear}
                  </span>
                </div>
                <div className="mt-5 h-48 rounded-xl border border-dashed border-[#aeb6ba] bg-[#e5e8e9] px-4 pt-4 sm:h-52">
                  <div
                    className="flex h-full items-end gap-2 sm:gap-3"
                    aria-label="Monthly parcel counts"
                    role="img"
                  >
                    {isLoading ? months.map((month) => (
                      <div className="flex h-full flex-1 flex-col justify-end gap-2" key={month}>
                        <Skeleton
                          className="w-full rounded-t-md"
                          style={{ height: `${35 + (months.indexOf(month) * 13) % 55}%` }}
                        />
                        <span className="text-center text-[10px] font-medium text-[#969188]">
                          {month}
                        </span>
                      </div>
                    )) : monthlyTotals.map((total, index) => {
                      const height = total === 0 ? 0 : Math.max(8, (total / monthlyPeak) * 100);
                      const tooltipId = `monthly-parcel-tooltip-${index}`;

                      return (
                        <div
                          className="group relative flex h-full flex-1 flex-col justify-end gap-2 outline-none"
                          key={months[index]}
                          tabIndex={0}
                          aria-describedby={tooltipId}
                        >
                          <span
                            className="pointer-events-none absolute left-1/2 z-10 -translate-x-1/2 scale-95 whitespace-nowrap rounded-md bg-[#1c1c19] px-2.5 py-1.5 text-[11px] font-semibold text-white opacity-0 shadow-lg transition duration-75 group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100"
                            id={tooltipId}
                            role="tooltip"
                            style={{ bottom: `calc(${height}% + 2rem)` }}
                          >
                            {months[index]}: {total} {total === 1 ? "parcel" : "parcels"}
                            <span
                              aria-hidden="true"
                              className="absolute left-1/2 top-full -translate-x-1/2 border-x-4 border-t-4 border-x-transparent border-t-[#1c1c19]"
                            />
                          </span>
                          <div
                            className="relative rounded-t-md bg-gradient-to-t from-[#1c1c19] via-[#554132] to-[#e8874c] opacity-90"
                            style={{ height: `${height}%` }}
                          >
                            {total > 0 && (
                              <span className="absolute inset-x-0 top-0 h-1.5 bg-[#f4b77f]" />
                            )}
                          </div>
                          <span className="text-center text-[10px] font-medium text-[#969188]">
                            {months[index]}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>

            </div>
          )}

          <aside
            className={role === "ADMIN"
              ? "grid min-w-0 items-start gap-6 sm:grid-cols-2 lg:col-span-2"
              : "min-w-0 space-y-6"}
          >
            {role !== "ADMIN" && (
              <>
                <section
                  className="rounded-[22px] border border-[#c6cbcd] bg-white p-4 shadow-[0_10px_28px_rgba(37,43,47,0.08)] sm:p-5"
                  id="tracking"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#78756f]">Latest parcel</p>
                      {isLoading ? (
                        <Skeleton className="mt-2 h-7 w-48 max-w-full rounded" />
                      ) : (
                        <h2 className="mt-1 break-all text-xl font-semibold text-[#1c1c19]">
                          {latestParcel?.tracking_number ?? "No parcels yet"}
                        </h2>
                      )}
                    </div>
                    {isLoading ? (
                      <Skeleton className="h-7 w-24 rounded-full" />
                    ) : latestParcel ? (
                      <span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${latestParcel.current_status === "DELIVERED" ? "delivered-badge delivered-badge--animated" : "bg-[#f5d9bb] text-[#393832] ring-1 ring-inset ring-[#e6c19a]"}`}>
                        {statusLabels[latestParcel.current_status]}
                      </span>
                    ) : null}
                  </div>
                  {isLoading ? (
                    <LatestParcelSkeleton />
                  ) : latestParcel ? (
                    <>
                      <p className="mt-4 text-xs text-[#78756f]">
                        Registered {formatDate(latestParcel.created_at)}
                      </p>
                      <p className="mt-3 text-sm font-semibold text-[#393832]">{latestParcel.recipient_name}</p>
                      <p className="mt-1 text-sm text-[#78756f]">
                        {latestParcel.pickup_address} → {latestParcel.delivery_address}
                      </p>
                      <Link
                        className="mt-5 block rounded-xl border border-[#292824] bg-[#1c1c19] py-3 text-center text-sm font-semibold text-white transition hover:bg-[#353128]"
                        href={`/parcels/${encodeURIComponent(latestParcel.tracking_number)}`}
                      >
                        {role === "CUSTOMER" && latestParcel.current_status === "DELIVERED" ? "View detail and accept" : "View tracking record"}
                      </Link>
                    </>
                  ) : (
                    <p className="mt-4 text-sm text-[#78756f]">
                      Parcels visible to your account will appear here.
                    </p>
                  )}
                </section>

                <section
                  className="overflow-hidden rounded-[22px] border border-[#c6cbcd] bg-white shadow-[0_10px_28px_rgba(37,43,47,0.08)]"
                  id="shipments"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-5 sm:px-6">
                    <div>
                      <h2 className="text-lg font-semibold text-[#1c1c19]">
                        {role === "DELIVERY" ? "Assigned deliveries" : "Recent parcels"}
                      </h2>
                      <p className="mt-1 text-sm text-[#78756f]">
                        Open a record for its stored information and tracking history.
                      </p>
                    </div>
                    {isLoading ? (
                      <Skeleton className="h-8 w-20 rounded-md" />
                    ) : (
                      <span className="rounded-md bg-[#edf0f1] px-3 py-2 text-xs font-semibold text-[#555d61]">
                        {parcels.length} records
                      </span>
                    )}
                  </div>
                  <div
                    aria-label={role === "DELIVERY" ? "Assigned deliveries" : "Recent parcels"}
                    className="max-h-80 overflow-y-auto border-t border-[#d9dddf]"
                    role="region"
                    tabIndex={parcels.length > 3 ? 0 : undefined}
                  >
                    <ul className="divide-y divide-[#e6e9ea]">
                      {isLoading ? Array.from({ length: 3 }, (_, index) => (
                        <ParcelRowSkeleton key={index} />
                      )) : parcels.map((parcel) => (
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
                          <p className="break-words text-[#78756f]">{parcel.pickup_address} → {parcel.delivery_address}</p>
                        </li>
                      ))}
                    </ul>
                    {!isLoading && parcels.length === 0 && (
                      <p className="px-5 py-8 text-center text-sm text-[#77746c]">
                        No parcel records are available for this role.
                      </p>
                    )}
                  </div>
                </section>
              </>
            )}

            {role === "ADMIN" && (
              <>
                <section className="rounded-[22px] border border-[#c6cbcd] bg-white p-4 shadow-[0_10px_28px_rgba(37,43,47,0.08)] sm:p-5">
                  <div className="flex items-center gap-2">
                    <Users size={18} className="text-[#a8531d]" aria-hidden="true" />
                    <h2 className="text-lg font-semibold text-[#1c1c19]">Account roles</h2>
                  </div>
                  <p className="mt-1 text-sm text-[#78756f]">
                    Promote registered accounts to administrator or courier personnel.
                  </p>
                  <form className="mt-5 space-y-3" onSubmit={saveRole}>
                    <label className="block text-xs font-semibold text-[#393832]">
                      Registered account
                      <select
                        className={fieldClass}
                        required
                        value={selectedUser}
                        onChange={(event) => setSelectedUser(event.target.value)}
                      >
                        <option value="">Select an account</option>
                        {profiles.map((profile) => (
                          <option value={profile.user_id} key={profile.user_id}>
                            {profile.full_name || profile.user_id} — {profile.role}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-xs font-semibold text-[#393832]">
                      Role
                      <select
                        className={fieldClass}
                        value={selectedRole}
                        onChange={(event) =>
                          setSelectedRole(event.target.value as "ADMIN" | "DELIVERY")
                        }
                      >
                        <option value="DELIVERY">Courier personnel</option>
                        <option value="ADMIN">Administrator</option>
                      </select>
                    </label>
                    {selectedRole === "DELIVERY" && (
                      <label className="block text-xs font-semibold text-[#393832]">
                        Staff number
                        <input
                          className={fieldClass}
                          required
                          value={staffNumber}
                          onChange={(event) => setStaffNumber(event.target.value)}
                          placeholder="e.g. CR-1001"
                        />
                      </label>
                    )}
                    <button
                      disabled={isSaving}
                      className="mt-2 rounded-lg bg-[#292923] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#45443c] disabled:opacity-60"
                    >
                      Save role
                    </button>
                  </form>
                </section>

                <section className="rounded-[22px] border border-[#c6cbcd] bg-white p-4 shadow-[0_10px_28px_rgba(37,43,47,0.08)] sm:p-5">
                  <div className="flex items-center gap-2">
                    <ArrowUpRight size={18} className="text-[#a8531d]" aria-hidden="true" />
                    <h2 className="text-lg font-semibold text-[#1c1c19]">Assign delivery</h2>
                  </div>
                  <p className="mt-1 text-sm text-[#78756f]">
                    Assign a parcel to courier personnel.
                  </p>
                  <form className="mt-5 space-y-3" onSubmit={assignDelivery}>
                    <div className="relative">
                      <label htmlFor="assignment-tracking-number" className="block text-xs font-semibold text-[#393832]">Tracking number</label>
                      <input
                        id="assignment-tracking-number"
                        className={fieldClass}
                        required
                        autoComplete="off"
                        role="combobox"
                        aria-autocomplete="list"
                        aria-expanded={showTrackingOptions}
                        aria-controls={showTrackingOptions ? "assignment-tracking-options" : undefined}
                        aria-activedescendant={showTrackingOptions && activeTrackingIndex >= 0 && activeTrackingIndex < matchingParcels.length ? `tracking-option-${activeTrackingIndex}` : undefined}
                        value={trackingNumber}
                        onFocus={() => setTrackingSearchOpen(true)}
                        onBlur={() => { setTrackingSearchOpen(false); setActiveTrackingIndex(-1); }}
                        onChange={(event) => {
                          setTrackingNumber(event.target.value.toUpperCase());
                          setTrackingSearchOpen(true);
                          setActiveTrackingIndex(-1);
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "Escape") {
                            setTrackingSearchOpen(false);
                          } else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && matchingParcels.length > 0) {
                            event.preventDefault();
                            setTrackingSearchOpen(true);
                            setActiveTrackingIndex((index) => event.key === "ArrowDown"
                              ? Math.min(index + 1, matchingParcels.length - 1)
                              : index <= 0 ? matchingParcels.length - 1 : index - 1);
                          } else if (event.key === "Enter" && showTrackingOptions && activeTrackingIndex >= 0 && activeTrackingIndex < matchingParcels.length) {
                            event.preventDefault();
                            setTrackingNumber(matchingParcels[activeTrackingIndex].tracking_number);
                            setTrackingSearchOpen(false);
                            setActiveTrackingIndex(-1);
                          }
                        }}
                        placeholder="PLP-YYYYMMDD-00000001"
                      />
                      {showTrackingOptions && (
                        <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border border-[#d9dddf] bg-white shadow-lg">
                          <ul id="assignment-tracking-options" role="listbox" aria-label="Matching parcels" className="max-h-[8.25rem] overflow-y-auto">
                              {matchingParcels.map((parcel, index) => (
                                <li
                                  id={`tracking-option-${index}`}
                                  key={parcel.parcel_id}
                                  role="option"
                                  aria-selected={index === activeTrackingIndex}
                                  className={`flex h-11 cursor-pointer items-center justify-between gap-2 px-3 text-sm ${index === activeTrackingIndex ? "bg-[#fff1e5]" : "hover:bg-[#f7f7f3]"}`}
                                  onMouseDown={(event) => event.preventDefault()}
                                  onClick={() => {
                                    setTrackingNumber(parcel.tracking_number);
                                    setTrackingSearchOpen(false);
                                    setActiveTrackingIndex(-1);
                                  }}
                                >
                                  <span className="truncate">{parcel.tracking_number}</span>
                                  <span className="shrink-0 text-xs text-[#78756f]">{statusLabels[parcel.current_status]}</span>
                                </li>
                              ))}
                          </ul>
                          {matchingParcels.length === 0 && <p role="status" className="px-3 py-3 text-sm text-[#78756f]">No matching parcels.</p>}
                        </div>
                      )}
                    </div>
                    <label className="block text-xs font-semibold text-[#393832]">
                      Courier personnel
                      <select
                        className={fieldClass}
                        required
                        value={courierId}
                        onChange={(event) => setCourierId(event.target.value)}
                      >
                        <option value="">Select courier</option>
                        {couriers.map((courier) => (
                          <option value={courier.user_id} key={courier.user_id} disabled={courier.availability !== "AVAILABLE"}>
                            {profiles.find((profile) => profile.user_id === courier.user_id)?.full_name || courier.full_name} — {courier.vehicle_type?.trim() || "Not registered"}{courier.availability !== "AVAILABLE" ? " (Unavailable)" : ""}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      disabled={isSaving}
                      className="mt-2 rounded-lg bg-[#292923] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#45443c] disabled:opacity-60"
                    >
                      Assign parcel
                    </button>
                  </form>
                </section>
              </>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}

function MetricCard({
  title,
  value,
  note,
  icon,
  loading = false,
  featured = false,
  href,
}: {
  title: string;
  value: string;
  note: string;
  icon: ReactNode;
  loading?: boolean;
  featured?: boolean;
  href?: string;
}) {
  const card = (
    <article
      className={`relative h-full overflow-hidden rounded-2xl border p-4 shadow-[0_8px_24px_rgba(27,31,34,0.08)] transition hover:-translate-y-0.5 hover:shadow-[0_12px_30px_rgba(27,31,34,0.12)] ${
        featured
          ? "border-[#1c1c19] bg-[#1c1c19] text-white shadow-[0_10px_26px_rgba(24,25,26,0.2)]"
          : "border-[#c6cbcd] bg-white text-[#1c1c19]"
      }`}
    >
      {featured && (
        <span
          aria-hidden="true"
          className="absolute left-1/2 top-0 h-3 w-12 -translate-x-1/2 rounded-b-sm bg-[#f4b77f]/80 shadow-sm"
        />
      )}
      <div className="relative z-10 flex items-start justify-between">
        <div>
          <p className={`text-sm font-medium ${featured ? "text-white/80" : "text-[#78756f]"}`}>
            {title}
          </p>
          {loading ? (
            <Skeleton className="mt-3 h-8 w-12 rounded-md" dark={featured} />
          ) : (
            <p className="mt-2 text-3xl font-semibold tracking-tight">{value}</p>
          )}
        </div>
        <span
          aria-hidden="true"
          className={`grid size-10 place-items-center rounded-2xl ${
            featured ? "bg-[#f4b77f] text-[#1c1c19]" : "bg-[#fce6d5] text-[#a8531d]"
          }`}
        >
          {icon}
        </span>
      </div>
      <p className={`relative z-10 mt-4 text-xs ${featured ? "text-white/80" : "text-[#78756f]"}`}>
        {note}
      </p>
    </article>
  );
  if (!href || loading) return card;
  return (
    <Link
      href={href}
      aria-label={`${title}: ${value}. View these parcels`}
      className="block rounded-2xl outline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#ff914d]"
    >
      {card}
    </Link>
  );
}

function Skeleton({
  className,
  dark = false,
  style,
}: {
  className: string;
  dark?: boolean;
  style?: React.CSSProperties;
}) {
  return (
    <div
      aria-hidden="true"
      className={`loading-glare ${dark ? "loading-glare-dark" : ""} ${className}`}
      style={style}
    />
  );
}

function LatestParcelSkeleton() {
  return (
    <div aria-hidden="true">
      <Skeleton className="mt-4 h-3 w-32 rounded" />
      <Skeleton className="mt-4 h-4 w-28 rounded" />
      <Skeleton className="mt-2 h-4 w-full rounded" />
      <Skeleton className="mt-5 h-11 w-full rounded-xl" />
    </div>
  );
}

function ParcelRowSkeleton() {
  return (
    <li className="space-y-2 px-5 py-4 sm:px-6" aria-hidden="true">
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-4 w-36 max-w-[55%] rounded" />
        <Skeleton className="h-6 w-24 rounded-md" />
      </div>
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-3 w-28 rounded" />
        <Skeleton className="h-3 w-20 rounded" />
      </div>
      <Skeleton className="h-3 w-full rounded" />
    </li>
  );
}
