"use client";

import Link from "next/link";
import { type FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  History,
  LayoutDashboard,
  Package,
  Truck,
  User,
} from "lucide-react";
import AccountControls from "@/components/AccountControls";
import type { Parcel } from "@/models/parcel";
import { loadCourierWorkspace } from "@/server/actions/courier";
import { deleteOwnCourierAccount } from "@/server/actions/staff";
import { statusLabels } from "@/utils/supabase/parcel-types";

type CourierWorkspace = {
  parcels: Parcel[];
  completed: number;
  name: string;
  availability: string;
};

function percentage(value: number, total: number) {
  return total === 0 ? 0 : Math.round((value / total) * 100);
}

export default function CourierDashboard() {
  const router = useRouter();
  const [data, setData] = useState<CourierWorkspace | null>(null);
  const [error, setError] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    loadCourierWorkspace().then((result) => {
      if (!active) return;
      if (!result.ok) setError(result.error);
      else {
        setData({
          parcels: result.data.parcels,
          completed: result.data.completed,
          name: result.data.courier.full_name,
          availability: result.data.courier.availability,
        });
      }
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : "Unable to load deliveries.");
    });
    return () => { active = false; };
  }, []);

  const pickups = data?.parcels.filter((parcel) => parcel.current_status === "REGISTERED").length ?? 0;
  const inProgress = data ? data.parcels.length - pickups : 0;
  const completed = data?.completed ?? 0;
  const total = (data?.parcels.length ?? 0) + completed;
  const completedPercentage = percentage(completed, total);
  const pickupPercentage = percentage(pickups, total);
  const inProgressPercentage = percentage(inProgress, total);

  async function handleDeleteAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsDeleting(true);
    try {
      const result = await deleteOwnCourierAccount(deletePassword, deleteConfirmation);
      if (!result.ok) throw new Error(result.error);
      router.replace("/login");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to delete your account.");
    } finally {
      setIsDeleting(false);
    }
  }

  const metrics = [
    { label: "Assigned Parcels", value: data?.parcels.length ?? "—", detail: "Currently assigned to you", icon: <Package size={23} />, className: "bg-[#fff1e5] text-[#ee842c]" },
    { label: "Pending", value: data ? pickups : "—", detail: "Awaiting pickup", icon: <Clock3 size={23} />, className: "bg-[#eaf2ff] text-[#4387e8]" },
    { label: "In Progress", value: data ? inProgress : "—", detail: "Picked up and on the way", icon: <Truck size={23} />, className: "bg-[#f3eaff] text-[#8b59d2]" },
    { label: "Completed", value: data ? completed : "—", detail: "Delivered successfully", icon: <CheckCircle2 size={23} />, className: "bg-[#e8f7ed] text-[#35a665]" },
  ];

  const progressItems = [
    { label: "Pending", count: pickups, percent: pickupPercentage, color: "#ff914d", className: "bg-[#ff914d]" },
    { label: "In progress", count: inProgress, percent: inProgressPercentage, color: "#8b59d2", className: "bg-[#8b59d2]" },
    { label: "Completed", count: completed, percent: completedPercentage, color: "#35a665", className: "bg-[#35a665]" },
  ];
  const progressBackground = total > 0
    ? `conic-gradient(#ff914d 0% ${pickupPercentage}%, #8b59d2 ${pickupPercentage}% ${pickupPercentage + inProgressPercentage}%, #35a665 ${pickupPercentage + inProgressPercentage}% 100%)`
    : "#e5e5e2";

  return (
    <div className="min-h-screen bg-[var(--background)] px-4 py-6 sm:px-7 sm:py-8">
      <div className="mx-auto grid max-w-7xl gap-5 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="flex flex-col rounded-[26px] border border-[#eee5d9] bg-white p-4 shadow-[0_12px_36px_rgba(54,41,25,0.06)] lg:sticky lg:top-6 lg:min-h-[calc(100vh-64px)]">
          <Link href="/dashboard" className="flex items-center gap-2 px-2 py-3 text-3xl font-bold tracking-tight text-[#292923]">
            plop<span className="-ml-2 text-[#ff914d]">.</span>
          </Link>
          <div className="my-4 flex flex-col items-center border-b border-[#eee5d9] px-3 pb-5 text-center">
            <span className="grid size-20 place-items-center rounded-full bg-[#fff1e5] text-[#e77e38]">
              <User size={38} aria-hidden="true" />
            </span>
            <p className="mt-3 max-w-full truncate text-base font-semibold text-[#292923]">{data?.name || "Courier"}</p>
            <span className="mt-1 rounded-full bg-[#fff1e5] px-4 py-1 text-xs font-semibold text-[#a8531d]">Courier</span>
            {data && <span className={`mt-2 rounded-full px-3 py-1 text-[11px] font-medium ${data.availability === "AVAILABLE" ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
              {data.availability === "AVAILABLE" ? "Available for assignments" : "Unavailable"}
            </span>}
          </div>
          <nav aria-label="Courier navigation" className="grid grid-cols-2 gap-2 lg:grid-cols-1">
            <Link href="/dashboard" aria-current="page" className="flex min-h-12 items-center gap-3 rounded-xl bg-[#ff914d] px-3 text-sm font-semibold text-white shadow-sm">
              <LayoutDashboard size={18} aria-hidden="true" /> Dashboard
            </Link>
            <Link href="/delivery" className="flex min-h-12 items-center gap-3 rounded-xl px-3 text-sm font-medium text-[#292923] transition hover:bg-[#fff4eb]">
              <Package size={18} aria-hidden="true" /> My Deliveries
            </Link>
            <Link href="/delivery/history" className="flex min-h-12 items-center gap-3 rounded-xl px-3 text-sm font-medium text-[#292923] transition hover:bg-[#fff4eb]">
              <History size={18} aria-hidden="true" /> Delivery History
            </Link>
            <Link href="/settings" className="flex min-h-12 items-center gap-3 rounded-xl px-3 text-sm font-medium text-[#292923] transition hover:bg-[#fff4eb]">
              <User size={18} aria-hidden="true" /> My Profile
            </Link>
          </nav>
          <div className="mt-auto flex items-center gap-3 border-t border-[#eee5d9] pt-4 lg:mt-auto">
            <AccountControls />
            <span className="text-sm font-medium text-[#68645d]">Account &amp; logout</span>
          </div>
        </aside>

        <div className="min-w-0">
          <header className="relative mb-5 overflow-hidden rounded-[26px] border border-[#eee5d9] bg-white p-6 shadow-[0_12px_36px_rgba(54,41,25,0.06)] sm:p-8">
            <div className="pointer-events-none absolute -right-10 -top-20 size-64 rounded-full bg-[#ffead8] opacity-70 blur-3xl" />
            <Package className="pointer-events-none absolute right-8 top-8 text-[#ff914d]/15" size={120} aria-hidden="true" />
            <div className="relative">
              <p className="text-xs font-bold tracking-[0.18em] text-[#a8531d]">COURIER DASHBOARD</p>
              <h1 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight text-[#20202a] sm:text-5xl">
                Welcome back,<br className="sm:hidden" />{" "}
                <span className="text-[#f18a30]">{data?.name || "Courier"}!</span>
              </h1>
              <p className="mt-3 text-base text-[#5e6272]">Here’s your delivery overview for today.</p>
              <Link href="/delivery" className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#ff914d] px-5 font-semibold text-white transition hover:bg-[#e97c39]">
                My Deliveries <ArrowUpRight size={17} aria-hidden="true" />
              </Link>
            </div>
          </header>

          <section aria-label="Delivery overview" className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {metrics.map((metric) => (
              <article key={metric.label} className="flex min-h-32 items-center gap-4 rounded-[22px] border border-[#eee5d9] bg-white p-5 shadow-[0_8px_24px_rgba(54,41,25,0.05)]">
                <span className={`grid size-14 shrink-0 place-items-center rounded-2xl ${metric.className}`} aria-hidden="true">{metric.icon}</span>
                <div className="min-w-0">
                  <p className="truncate text-sm text-[#5e6272]">{metric.label}</p>
                  <p className="mt-1 text-3xl font-semibold tracking-tight text-[#20202a]">{metric.value}</p>
                  <p className="mt-1 truncate text-xs text-[#78756f]">{metric.detail}</p>
                </div>
              </article>
            ))}
          </section>

          {error && <p role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}

          {data && (
            <div className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(300px,0.85fr)]">
              <section className="overflow-hidden rounded-[22px] border border-[#eee5d9] bg-white shadow-[0_8px_24px_rgba(54,41,25,0.05)]">
                <div className="flex flex-wrap items-center justify-between gap-3 p-5">
                  <div className="flex items-center gap-3">
                    <span className="grid size-10 place-items-center rounded-xl bg-[#fff1e5] text-[#ed842d]"><Package size={20} aria-hidden="true" /></span>
                    <h2 className="text-xl font-semibold text-[#20202a]">Recent Deliveries</h2>
                  </div>
                  <Link href="/delivery" className="inline-flex items-center gap-1 text-sm font-semibold text-[#ed842d] hover:text-[#bd5b13]">
                    View All <ArrowUpRight size={16} aria-hidden="true" />
                  </Link>
                </div>
                {data.parcels.length === 0 ? (
                  <p className="border-t border-[#eee5e9] px-5 py-10 text-center text-sm text-[#78756f]">No active deliveries assigned yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[650px] text-left text-sm">
                      <thead className="bg-[#f7f7f7] text-[#555d61]">
                        <tr>
                          <th className="px-4 py-3 font-semibold">Tracking No.</th>
                          <th className="px-4 py-3 font-semibold">Recipient</th>
                          <th className="px-4 py-3 font-semibold">Address</th>
                          <th className="px-4 py-3 font-semibold">Status</th>
                          <th className="px-4 py-3 font-semibold">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#eee5e9]">
                        {data.parcels.slice(0, 5).map((parcel) => (
                          <tr key={parcel.parcel_id}>
                            <td className="px-4 py-3 font-medium text-[#20202a]">{parcel.tracking_number}</td>
                            <td className="px-4 py-3 text-[#393832]">{parcel.recipient_name}</td>
                            <td className="max-w-48 px-4 py-3 text-[#393832]">{parcel.current_status === "REGISTERED" ? parcel.pickup_address : parcel.delivery_address}</td>
                            <td className="px-4 py-3">
                              <span className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold ${
                                parcel.current_status === "REGISTERED"
                                  ? "bg-[#fff1e5] text-[#bd5b13]"
                                  : "bg-[#eaf2ff] text-[#2761ab]"
                              }`}>
                                {statusLabels[parcel.current_status]}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <Link href={`/delivery#${encodeURIComponent(parcel.tracking_number)}`} className="inline-flex items-center rounded-lg bg-[#ff914d] px-3 py-2 text-xs font-semibold text-white hover:bg-[#e97c39]">
                                View
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <div className="space-y-5">
                <section className="rounded-[22px] border border-[#eee5e9] bg-white p-5 shadow-[0_8px_24px_rgba(54,41,25,0.05)]">
                  <div className="flex items-center gap-3">
                    <span className="grid size-10 place-items-center rounded-xl bg-[#eaf2ff] text-[#4387e8]"><Clock3 size={20} aria-hidden="true" /></span>
                    <h2 className="text-xl font-semibold text-[#20202a]">Delivery Progress</h2>
                  </div>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-5">
                    <div className="grid size-36 shrink-0 place-items-center rounded-full p-3" style={{ background: progressBackground }}>
                      <div className="grid size-full place-items-center rounded-full bg-white text-center">
                        <div>
                          <p className="text-3xl font-semibold text-[#20202a]">{completedPercentage}%</p>
                          <p className="text-xs text-[#5e6272]">Completed</p>
                        </div>
                      </div>
                    </div>
                    <ul className="space-y-3">
                      {progressItems.map((item) => (
                        <li key={item.label} className="grid grid-cols-[12px_minmax(72px,1fr)_auto] items-center gap-2 text-sm">
                          <span className={`size-3 rounded-full ${item.className}`} aria-hidden="true" />
                          <span className="text-[#393832]">{item.label}</span>
                          <span className="font-semibold text-[#20202a]">{item.count} · {item.percent}%</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <p className="mt-4 text-center text-xs text-[#78756f]">Based on your active assignments and completed deliveries.</p>
                </section>

                <section className="relative overflow-hidden rounded-[22px] bg-gradient-to-br from-[#fff0df] to-[#ffe1c1] p-6">
                  <Truck className="absolute -bottom-3 right-4 text-[#f18a30]/30" size={112} aria-hidden="true" />
                  <div className="relative max-w-[70%]">
                    <p className="text-lg font-bold leading-tight text-[#573416]">Keep up the great work!</p>
                    <p className="mt-2 text-sm leading-6 text-[#76563b]">Your completed assignments are ready to review anytime.</p>
                    <Link href="/delivery/history" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-[#a8531d]">
                      Delivery History <ArrowUpRight size={15} aria-hidden="true" />
                    </Link>
                  </div>
                </section>
              </div>
            </div>
          )}

          <section className="mt-5 rounded-[22px] border border-red-200 bg-white p-5 shadow-sm">
            <h2 className="font-semibold text-red-900">Delete your courier account</h2>
            <p className="mt-1 text-sm text-[#78756f]">This permanently removes your login. Parcel and delivery history may prevent removal.</p>
            {!deleteOpen ? (
              <button type="button" onClick={() => setDeleteOpen(true)} className="mt-4 rounded-xl border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50">
                Delete my account
              </button>
            ) : (
              <form onSubmit={handleDeleteAccount} className="mt-4 grid gap-3 sm:max-w-xl">
                <label className="block text-xs font-semibold text-[#393832]">
                  Confirm with your password
                  <input type="password" autoComplete="current-password" required value={deletePassword} onChange={(event) => setDeletePassword(event.target.value)} className="mt-1 w-full rounded-xl border border-[#d9dddf] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#ff914d]" />
                </label>
                <label className="block text-xs font-semibold text-[#393832]">
                  Type DELETE to confirm
                  <input required value={deleteConfirmation} onChange={(event) => setDeleteConfirmation(event.target.value)} className="mt-1 w-full rounded-xl border border-[#d9dddf] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#ff914d]" />
                </label>
                <div className="flex gap-2">
                  <button type="submit" disabled={isDeleting || deleteConfirmation !== "DELETE"} className="rounded-xl bg-red-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
                    {isDeleting ? "Deleting…" : "Delete permanently"}
                  </button>
                  <button type="button" onClick={() => { setDeleteOpen(false); setDeletePassword(""); setDeleteConfirmation(""); }} className="rounded-xl border border-[#d9dddf] px-4 py-2.5 text-sm font-semibold text-[#292923]">
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
