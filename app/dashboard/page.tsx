"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Clock3,
  Package,
  Plus,
  Truck,
  Users,
} from "lucide-react";

import { demoParcels, demoParcelsEnabled } from "@/utils/demo-parcels";
import { type AccountRole, type ParcelStatus, statusLabels } from "@/utils/supabase/parcel-types";
import type { ProfileSummary } from "@/models/account";
import type { Courier, ParcelSummary } from "@/models/parcel";
import { assignDelivery as assignDeliveryAction, assignRole, loadDashboard } from "@/server/actions/parcels";

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const terminalStatuses: ParcelStatus[] = ["DELIVERED", "FAILED_DELIVERY", "CANCELLED"];
const fieldClass =
  "mt-1 w-full rounded-lg border border-[#d9dddf] bg-white px-3 py-2 text-sm text-[#292923] outline-none focus:border-[#ff914d]";

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value));
}

export default function DashboardPage() {
  const router = useRouter();
  const [role, setRole] = useState<AccountRole>("CUSTOMER");
  const [parcels, setParcels] = useState<ParcelSummary[]>([]);
  const [profiles, setProfiles] = useState<ProfileSummary[]>([]);
  const [couriers, setCouriers] = useState<Courier[]>([]);
  const [selectedUser, setSelectedUser] = useState("");
  const [selectedRole, setSelectedRole] = useState<"ADMIN" | "DELIVERY">("DELIVERY");
  const [staffNumber, setStaffNumber] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [courierId, setCourierId] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDemo, setIsDemo] = useState(false);

  const loadRecords = useCallback(async () => {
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
    const year = new Date().getFullYear();

    for (const parcel of parcels) {
      const createdAt = new Date(parcel.created_at);
      if (!Number.isNaN(createdAt.getTime()) && createdAt.getFullYear() === year) {
        totals[createdAt.getMonth()] += 1;
      }
    }

    return totals;
  }, [parcels]);
  const monthlyPeak = Math.max(...monthlyTotals, 1);
  const latestParcel = parcels[0];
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
      await loadRecords();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to assign this parcel.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="dashboard-background min-h-screen px-4 py-4 sm:px-7 sm:py-6">
      <div className="mx-auto max-w-7xl">
        <header className="mb-4 flex flex-col gap-4 px-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold tracking-[0.18em] text-[#555d61]">{role} WORKSPACE</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#1c1c19] sm:text-4xl">
              {title}
            </h1>
            <p className="mt-2 text-sm text-[#78756f]">{roleDescription}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {role === "CUSTOMER" && !isDemo && (
              <Link
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#393127] bg-[#1c1c19] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#353128]"
                href="/parcels/new"
              >
                <Plus className="text-[#f4b77f]" size={17} aria-hidden="true" />
                Register parcel
                <ArrowUpRight className="text-[#f4b77f]" size={15} aria-hidden="true" />
              </Link>
            )}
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

        <div className="grid gap-4 lg:grid-cols-[minmax(0,2.05fr)_minmax(300px,0.95fr)]">
          <div className="min-w-0 space-y-4">
            <section className="grid gap-4 sm:grid-cols-3" aria-label="Parcel metrics">
              <MetricCard
                featured
                icon={<Package size={19} />}
                note="Visible to your account based on its role"
                title="Total parcels"
                value={isLoading ? "—" : String(parcels.length)}
              />
              <MetricCard
                icon={<Clock3 size={19} />}
                note="Awaiting the next delivery milestone"
                title="In progress"
                value={isLoading ? "—" : String(inProgress)}
              />
              <MetricCard
                icon={<Truck size={19} />}
                note="Completed delivery records"
                title="Delivered"
                value={isLoading ? "—" : String(delivered)}
              />
            </section>

            <section className="rounded-[22px] border border-[#c6cbcd] bg-white p-4 shadow-[0_10px_28px_rgba(37,43,47,0.08)] sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-[#1c1c19]">Parcel activity</h2>
                  <p className="mt-1 text-sm text-[#78756f]">
                    Parcels created by month in {new Date().getFullYear()}.
                  </p>
                </div>
                <span className="rounded-md bg-[#edf0f1] px-3 py-2 text-xs font-medium text-[#66635b]">
                  Current year
                </span>
              </div>
              <div className="mt-5 h-48 rounded-xl border border-dashed border-[#aeb6ba] bg-[#e5e8e9] px-4 pt-4 sm:h-52">
                <div
                  className="flex h-full items-end gap-2 sm:gap-3"
                  aria-label="Monthly parcel counts"
                  role="img"
                >
                  {monthlyTotals.map((total, index) => {
                    const height = total === 0 ? 0 : Math.max(8, (total / monthlyPeak) * 100);
                    return (
                      <div className="flex h-full flex-1 flex-col justify-end gap-2" key={months[index]}>
                        <div
                          className="relative rounded-t-md bg-gradient-to-t from-[#1c1c19] via-[#554132] to-[#e8874c] opacity-90"
                          style={{ height: `${height}%` }}
                          title={`${months[index]}: ${total} parcels`}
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
                <span className="rounded-md bg-[#edf0f1] px-3 py-2 text-xs font-semibold text-[#555d61]">
                  {isLoading ? "Loading" : `${parcels.length} records`}
                </span>
              </div>
              <div className="overflow-x-auto border-t border-[#d9dddf]">
                <table className="w-full min-w-[650px] text-left text-sm">
                  <thead className="bg-[#f1f3f4] text-xs font-semibold text-[#555d61]">
                    <tr>
                      <th className="px-5 py-3 sm:px-6">Tracking ID</th>
                      <th className="px-5 py-3">Recipient</th>
                      <th className="px-5 py-3">Route</th>
                      <th className="px-5 py-3">Date</th>
                      <th className="px-5 py-3 sm:px-6">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e6e9ea] text-[#5f5f5b]">
                    {parcels.map((parcel) => (
                      <tr className="transition-colors hover:bg-[#f6f8f8]" key={parcel.parcel_id}>
                        <td className="px-5 py-4 font-semibold text-[#1c1c19] sm:px-6">
                          <Link
                            className="underline decoration-[#e8874c]/50 underline-offset-4"
                            href={`/parcels/${encodeURIComponent(parcel.tracking_number)}`}
                          >
                            {parcel.tracking_number}
                          </Link>
                        </td>
                        <td className="px-5 py-4">{parcel.recipient_name}</td>
                        <td className="max-w-xs truncate px-5 py-4 text-[#78756f]">
                          {parcel.pickup_address} → {parcel.delivery_address}
                        </td>
                        <td className="px-5 py-4 text-[#78756f]">{formatDate(parcel.created_at)}</td>
                        <td className="px-5 py-4 sm:px-6">
                          <span className="rounded-md bg-[#fff1e5] px-2.5 py-1 text-xs font-semibold text-[#393832] ring-1 ring-inset ring-[#f2d1b6]">
                            {statusLabels[parcel.current_status]}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {!isLoading && parcels.length === 0 && (
                      <tr>
                        <td className="px-5 py-8 text-center text-sm text-[#77746c]" colSpan={5}>
                          No parcel records are available for this role.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <aside className="min-w-0 space-y-4">
            <section
              className="rounded-[22px] border border-[#c6cbcd] bg-white p-4 shadow-[0_10px_28px_rgba(37,43,47,0.08)] sm:p-5"
              id="tracking"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-[#78756f]">Latest parcel</p>
                  <h2 className="mt-1 text-xl font-semibold text-[#1c1c19]">
                    {latestParcel?.tracking_number ?? "No parcels yet"}
                  </h2>
                </div>
                {latestParcel && (
                  <span className="rounded-full bg-[#f5d9bb] px-3 py-1.5 text-xs font-semibold text-[#393832] ring-1 ring-inset ring-[#e6c19a]">
                    {statusLabels[latestParcel.current_status]}
                  </span>
                )}
              </div>
              {latestParcel ? (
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
                    View tracking record
                  </Link>
                </>
              ) : (
                <p className="mt-4 text-sm text-[#78756f]">
                  {isLoading ? "Loading parcel records…" : "Parcels visible to your account will appear here."}
                </p>
              )}
            </section>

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
                    <label className="block text-xs font-semibold text-[#393832]">
                      Tracking number
                      <input
                        className={fieldClass}
                        required
                        value={trackingNumber}
                        onChange={(event) => setTrackingNumber(event.target.value.toUpperCase())}
                        placeholder="PLP-YYYYMMDD-00000001"
                      />
                    </label>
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
                          <option value={courier.user_id} key={courier.user_id}>
                            {courier.full_name} — {courier.staff_number}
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
  featured = false,
}: {
  title: string;
  value: string;
  note: string;
  icon: ReactNode;
  featured?: boolean;
}) {
  return (
    <article
      className={`relative overflow-hidden rounded-2xl border p-4 shadow-[0_8px_24px_rgba(27,31,34,0.08)] transition hover:-translate-y-0.5 hover:shadow-[0_12px_30px_rgba(27,31,34,0.12)] ${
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
          <p className="mt-2 text-3xl font-semibold tracking-tight">{value}</p>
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
}
