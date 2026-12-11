"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import AccountControls from "@/components/AccountControls";
import { LayoutDashboard, MapPin, Package, Search, ShieldCheck, Truck, UserPlus, Users } from "lucide-react";
import type { CourierRecord, CustomerRecord, StaffDirectory, CourierUpdate } from "@/models/staff";
import { statusLabels } from "@/utils/supabase/parcel-types";
import {
  addStaffAccount,
  deleteManagedAccount,
  loadStaffDirectory,
  updateAdministrator,
  updateCourier,
} from "@/server/actions/staff";

type Section = "administrators" | "couriers";
type RecordItem = CourierRecord | CustomerRecord;
type EditValues = CourierUpdate;

const fieldClass =
  "mt-1 w-full rounded-xl border border-[#d9dddf] bg-white px-3 py-2.5 text-sm text-[#292923] outline-none focus:border-[#ff914d] focus:ring-2 focus:ring-[#ff914d]/15";

function TextField({
  label,
  value,
  onChange,
  type = "text",
  required = true,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="block text-xs font-semibold text-[#393832]">
      {label}
      <input
        className={fieldClass}
        type={type}
        value={value}
        required={required}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

export default function StaffManagement({ section }: { section: Section }) {
  const router = useRouter();
  const isCourierPage = section === "couriers";
  const [directory, setDirectory] = useState<StaffDirectory | null>(null);
  const [query, setQuery] = useState("");
  const [showAddCourier, setShowAddCourier] = useState(false);
  const [candidateQuery, setCandidateQuery] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState("");
  const [newStaffNumber, setNewStaffNumber] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValues, setEditValues] = useState<EditValues | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    try {
      const result = await loadStaffDirectory();
      if (!result.ok) {
        if (result.code === "AUTH_REQUIRED") {
          router.replace(`/login?next=%2F${section === "administrators" ? "admin" : "couriers%2Fmanage"}`);
          return;
        }
        setErrorMessage(result.error);
        return;
      }
      setDirectory(result.data);
      setErrorMessage("");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to load staff accounts.");
    } finally {
      setLoading(false);
    }
  }, [router, section]);

  useEffect(() => {
    void loadDirectory();
  }, [loadDirectory]);

  const filteredRecords = useMemo(() => {
    const records = isCourierPage
      ? directory?.couriers ?? []
      : directory?.customers ?? [];
    const search = query.trim().toLowerCase();
    if (!search) return records;
    return records.filter((record) => {
      const searchable = [
      record.full_name ?? "",
        record.email ?? "",
        record.phone ?? "",
        record.address ?? "",
        record.user_id,
        record.role === "DELIVERY" ? record.staff_number : "",
      ];
      return searchable.some((value) => value.toLowerCase().includes(search));
    });
  }, [directory, isCourierPage, query]);
  const courierCandidates = useMemo(() => {
    const search = candidateQuery.trim().toLowerCase();
    return (directory?.customers ?? []).filter((customer) => {
      if (customer.account_status !== "ACTIVE") return false;
      return !search || [customer.full_name ?? "", customer.email ?? "", customer.phone ?? "", customer.user_id]
        .some((value) => value.toLowerCase().includes(search));
    });
  }, [candidateQuery, directory]);
  function startEditing(record: RecordItem) {
    const courier = record.role === "DELIVERY";
    setEditingId(record.user_id);
    setEditValues({
      userId: record.user_id,
      email: record.email ?? "",
      fullName: record.full_name ?? "",
      phone: record.phone ?? "",
      address: record.address ?? "",
      staffNumber: courier ? record.staff_number : "",
      vehicleType: courier ? record.vehicle_type ?? "" : "",
      vehicleRegistration: courier ? record.vehicle_registration ?? "" : "",
      availability: courier && record.availability === "UNAVAILABLE" ? "UNAVAILABLE" : "AVAILABLE",
    });
    setErrorMessage("");
    setNotice("");
  }

  async function promoteCustomer(userId: string) {
    setSaving(true);
    setErrorMessage("");
    setNotice("");
    try {
      const result = await addStaffAccount(userId, "ADMIN", "");
      if (!result.ok) throw new Error(result.error);
      setNotice("Customer account promoted to administrator.");
      await loadDirectory();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to promote this customer account.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddCourier(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedCustomer) return;
    setSaving(true);
    setErrorMessage("");
    setNotice("");
    try {
      const result = await addStaffAccount(selectedCustomer, "DELIVERY", newStaffNumber);
      if (!result.ok) throw new Error(result.error);
      setShowAddCourier(false);
      setCandidateQuery("");
      setSelectedCustomer("");
      setNewStaffNumber("");
      setNotice("Courier account added.");
      await loadDirectory();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to add this courier.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editValues) return;
    setSaving(true);
    setErrorMessage("");
    setNotice("");
    try {
      const result = isCourierPage
        ? await updateCourier(editValues)
        : await updateAdministrator(editValues);
      if (!result.ok) throw new Error(result.error);
      setEditingId(null);
      setEditValues(null);
      setNotice(isCourierPage ? "Courier details updated." : "Administrator details updated.");
      await loadDirectory();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to update staff details.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(userId: string, confirmation: string, password = "") {
    setSaving(true);
    setErrorMessage("");
    setNotice("");
    try {
      const result = await deleteManagedAccount(userId, confirmation, password);
      if (!result.ok) throw new Error(result.error);
      setDeletingId(null);
      setDeletePassword("");
      setDeleteConfirmation("");
      if (result.data.deletedSelf) {
        router.replace("/login");
        router.refresh();
        return;
      }
      setNotice("Account permanently deleted.");
      await loadDirectory();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to delete this account.");
    } finally {
      setSaving(false);
    }
  }

  const heading = isCourierPage ? "Courier accounts" : "Administrator accounts";
  const Icon = isCourierPage ? Truck : ShieldCheck;
  const metrics = [
    {
      label: "Total customers",
      value: directory ? directory.customers.length : "—",
      detail: "Registered customer accounts",
      icon: <Users size={19} />,
      iconClass: "bg-[#fff1e5] text-[#c56a30]",
    },
    {
      label: "Active customers",
      value: directory ? directory.customers.filter((customer) => customer.account_status === "ACTIVE").length : "—",
      detail: "Ready for account updates",
      icon: <ShieldCheck size={19} />,
      iconClass: "bg-[#eaf4e9] text-[#56804f]",
    },
    {
      label: "Courier team",
      value: directory ? directory.couriers.length : "—",
      detail: "Registered couriers",
      icon: <Truck size={19} />,
      iconClass: "bg-[#edf4fb] text-[#4c78a8]",
    },
    {
      label: "Available couriers",
      value: directory
        ? directory.couriers.filter((courier) =>
            courier.account_status === "ACTIVE" &&
            courier.employment_status === "ACTIVE" &&
            courier.availability === "AVAILABLE",
          ).length
        : "—",
      detail: "Ready for new assignments",
      icon: <Package size={19} />,
      iconClass: "bg-[#f4ecfa] text-[#8c58ad]",
    },
  ];

  return (
    <main className={`${isCourierPage ? "dashboard-background" : "bg-[var(--background)]"} min-h-screen px-4 py-6 sm:px-7 sm:py-8`}>
      <div className={isCourierPage ? "mx-auto max-w-7xl" : "mx-auto grid max-w-7xl gap-5 lg:grid-cols-[220px_minmax(0,1fr)]"}>
        {!isCourierPage && (
          <aside className="flex flex-col rounded-[26px] border border-[#eee5d9] bg-white p-4 shadow-[0_12px_36px_rgba(54,41,25,0.06)] lg:sticky lg:top-6 lg:min-h-[calc(100vh-150px)]">
            <Link href="/admin" className="flex items-center gap-2 px-2 py-3 text-2xl font-bold tracking-tight text-[#292923]">
              <span className="grid size-9 place-items-center rounded-xl bg-[#fff1e5] text-[#e77e38]"><Package size={19} /></span>
              plop<span className="-ml-2 text-[#ff914d]">.</span>
            </Link>
            <p className="px-2 pt-5 text-[10px] font-bold tracking-[0.18em] text-[#9a958b]">WORKSPACE</p>
            <nav aria-label="Administrator navigation" className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-1">
              <Link href="/admin" aria-current="page" className="flex min-h-11 items-center gap-3 rounded-xl bg-[#ff914d] px-3 text-sm font-semibold text-white shadow-sm">
                <LayoutDashboard size={17} aria-hidden="true" /> Dashboard
              </Link>
              <a href="#customer-directory" className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-[#68645d] transition hover:bg-[#fff4eb] hover:text-[#292923]">
                <Users size={17} aria-hidden="true" /> Customers
              </a>
              <Link href="/couriers" className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-[#68645d] transition hover:bg-[#fff4eb] hover:text-[#292923]">
                <Truck size={17} aria-hidden="true" /> Assign Courier
              </Link>
              <Link href="/Tracking" className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-[#68645d] transition hover:bg-[#fff4eb] hover:text-[#292923]">
                <MapPin size={17} aria-hidden="true" /> Track parcel
              </Link>
            </nav>
            <div className="mt-auto border-t border-[#eee5d9] pt-4">
              <AccountControls logoutOnly />
              <div className="mt-4 hidden rounded-2xl bg-[#fff9ef] p-4 lg:block">
                <p className="text-[10px] font-bold tracking-[0.16em] text-[#a8531d]">STAFF PORTAL</p>
                <p className="mt-2 text-sm font-semibold text-[#292923]">Package operations</p>
                <p className="mt-1 text-xs leading-5 text-[#78756f]">Manage customer accounts and courier availability.</p>
              </div>
            </div>
          </aside>
        )}

        <div className={isCourierPage ? "" : "min-w-0"}>
        <header className={`mb-6 flex flex-wrap items-end justify-between gap-4 ${isCourierPage ? "px-2" : "rounded-[26px] border border-[#eee5d9] bg-white p-5 shadow-[0_12px_36px_rgba(54,41,25,0.06)] sm:p-7"}`}>
          <div>
            <p className="text-xs font-bold tracking-[0.18em] text-[#a8531d]">{isCourierPage ? "COURIER MANAGEMENT" : "ADMINISTRATOR DASHBOARD"}</p>
            <h1 className="mt-2 flex items-center gap-3 text-3xl font-semibold tracking-tight text-[#1c1c19] sm:text-4xl">
              {isCourierPage && <Icon className="text-[#a8531d]" size={30} aria-hidden="true" />}
              {isCourierPage ? heading : "Welcome back, administrator."}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[#78756f]">
              {isCourierPage
                ? "View and update courier details and availability."
                : "Manage customer accounts, staff access, and delivery operations from one place."}
            </p>
          </div>
          <Link href={isCourierPage ? "/dashboard" : "/couriers/manage"} className="rounded-xl bg-[#171717] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#343434]">
            {isCourierPage ? "Back to dashboard" : "Manage couriers"}
          </Link>
        </header>

        {!isCourierPage && (
          <section className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Operations overview">
            {metrics.map((metric) => (
              <article key={metric.label} className="flex min-h-28 items-center gap-3 rounded-[22px] border border-[#eee5d9] bg-white p-4 shadow-[0_8px_24px_rgba(54,41,25,0.05)]">
                <span className={`grid size-11 shrink-0 place-items-center rounded-2xl ${metric.iconClass}`} aria-hidden="true">{metric.icon}</span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-[#78756f]">{metric.label}</p>
                  <p className="mt-1 text-2xl font-semibold tracking-tight text-[#292923]">{metric.value}</p>
                  <p className="mt-0.5 truncate text-[11px] text-[#9a958b]">{metric.detail}</p>
                </div>
              </article>
            ))}
          </section>
        )}

        {errorMessage && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{errorMessage}</p>}
        {notice && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}

        {isCourierPage && (
          <section className="mb-6 rounded-[22px] border border-[#c6cbcd] bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-[#1c1c19]">Add a courier</h2>
                <p className="mt-1 text-sm text-[#78756f]">Assign the courier role to an active customer account.</p>
              </div>
              <button
                type="button"
                aria-expanded={showAddCourier}
                onClick={() => setShowAddCourier((open) => !open)}
                className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#292923] px-4 text-sm font-semibold text-white transition hover:bg-[#45443c]"
              >
                <UserPlus size={16} aria-hidden="true" />
                {showAddCourier ? "Cancel" : "Add courier"}
              </button>
            </div>
            {showAddCourier && (
              <form onSubmit={handleAddCourier} className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.8fr)_auto] sm:items-end">
                <label className="block text-xs font-semibold text-[#393832]">
                  Find a registered customer
                  <input
                    className={fieldClass}
                    value={candidateQuery}
                    onChange={(event) => setCandidateQuery(event.target.value)}
                    placeholder="Search name or email"
                  />
                </label>
                <label className="block text-xs font-semibold text-[#393832]">
                  Registered account
                  <select
                    className={fieldClass}
                    required
                    disabled={loading || !directory}
                    value={selectedCustomer}
                    onChange={(event) => setSelectedCustomer(event.target.value)}
                  >
                    <option value="">Select an account</option>
                    {courierCandidates.map((customer) => (
                      <option value={customer.user_id} key={customer.user_id}>
                        {customer.full_name || "Unnamed account"} — {customer.email || customer.user_id}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs font-semibold text-[#393832]">
                  Staff number
                  <input
                    className={fieldClass}
                    required
                    maxLength={30}
                    value={newStaffNumber}
                    onChange={(event) => setNewStaffNumber(event.target.value)}
                  />
                </label>
                <button
                  type="submit"
                  disabled={saving || loading || !selectedCustomer}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#ff914d] px-5 text-sm font-semibold text-white transition hover:bg-[#e97c39] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? "Adding…" : "Add courier"}
                </button>
                {directory && courierCandidates.length === 0 && !loading && (
                  <p className="text-xs text-[#78756f] sm:col-span-4">No active customer accounts match. The person must register first.</p>
                )}
              </form>
            )}
          </section>
        )}

        <section id={!isCourierPage ? "customer-directory" : undefined} className={`rounded-[22px] border bg-white p-5 shadow-sm sm:p-6 ${isCourierPage ? "border-[#c6cbcd]" : "border-[#eee5d9] shadow-[0_8px_24px_rgba(54,41,25,0.05)]"}`} aria-busy={loading}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-[#1c1c19]">
                {isCourierPage ? "Courier directory" : "Customer account directory"}
              </h2>
              <p className="mt-1 text-sm text-[#78756f]">
                {directory ? `${filteredRecords.length} account${filteredRecords.length === 1 ? "" : "s"}` : loading ? "Loading accounts…" : "Directory unavailable"}
              </p>
            </div>
            <label className="relative block w-full sm:max-w-sm">
              <span className="sr-only">
                Search {isCourierPage ? "couriers" : "customer accounts"}
              </span>
              <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#78756f]" aria-hidden="true" />
              <input className={`${fieldClass} pl-9`} value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search ${isCourierPage ? "couriers" : "customers"} by name, email or phone`} />
            </label>
          </div>
          {loading && !directory ? <p className="py-10 text-center text-sm text-[#78756f]">Loading staff accounts…</p> : !directory ? (
            <p className="py-10 text-center text-sm text-[#78756f]">Staff accounts could not be loaded.</p>
          ) : filteredRecords.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#78756f]">No matching accounts.</p>
          ) : (
            <ul className="mt-4 divide-y divide-[#e5e5e2]">
              {filteredRecords.map((record) => {
                const isCourier = record.role === "DELIVERY";
                const isCustomer = record.role === "CUSTOMER";
                const isCurrentUser = record.user_id === directory?.currentUserId;
                return (
                  <li key={record.user_id} className="py-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-semibold text-[#1c1c19]">{record.full_name || "Unnamed account"}</h3>
                        <p className="mt-1 break-all text-sm text-[#78756f]">{record.email || "Email unavailable"} · {record.phone || "Phone unavailable"}</p>
                        <p className="mt-1 break-words text-xs text-[#78756f]">{record.address || "No address on file"}</p>
                        {isCourier && (
                          <>
                            <div className="mt-2 flex flex-wrap gap-2 text-xs">
                              <span className="rounded-full bg-[#f3f4f4] px-2.5 py-1">Staff {record.staff_number}</span>
                              <span className={`rounded-full px-2.5 py-1 ${record.availability === "AVAILABLE" ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
                                {record.availability === "AVAILABLE" ? "Available" : "Unavailable"}
                              </span>
                              <span className="rounded-full bg-[#f3f4f4] px-2.5 py-1">{record.employment_status}</span>
                            </div>
                            <div className="mt-3">
                              <p className="text-xs font-semibold text-[#393832]">Current package assignments</p>
                              {record.assignments.length > 0 ? (
                                <ul className="mt-2 flex flex-wrap gap-2">
                                  {record.assignments.map((assignment) => (
                                    <li key={assignment.delivery_id} className="flex items-center gap-2 rounded-lg bg-[#fff9ef] px-3 py-2 text-xs">
                                      <Link href={`/Tracking?tn=${encodeURIComponent(assignment.tracking_number)}`} className="font-semibold text-[#a8531d] underline-offset-2 hover:underline">
                                        {assignment.tracking_number}
                                      </Link>
                                      <span className="text-[#68645d]">{statusLabels[assignment.current_status]}</span>
                                    </li>
                                  ))}
                                </ul>
                              ) : (
                                <p className="mt-1 text-xs text-[#78756f]">No active packages assigned.</p>
                              )}
                            </div>
                          </>
                        )}
                        {!isCourier && <p className="mt-2 text-xs text-[#78756f]">{isCustomer ? "Customer" : "Administrator"} · Account status: {record.account_status}</p>}
                      </div>
                      <div className="flex gap-2">
                        {!isCustomer && <button type="button" onClick={() => startEditing(record)} className="rounded-lg border border-[#d9dddf] px-3 py-2 text-sm font-semibold text-[#292923] hover:bg-[#fff4eb]">Edit</button>}
                        {isCustomer && record.account_status === "ACTIVE" && (
                          <button type="button" disabled={saving} onClick={() => void promoteCustomer(record.user_id)} className="rounded-lg bg-[#292923] px-3 py-2 text-sm font-semibold text-white hover:bg-[#45443c] disabled:opacity-50">
                            Add as administrator
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => { setDeletingId(deletingId === record.user_id ? null : record.user_id); setDeletePassword(""); setDeleteConfirmation(""); }}
                          className="rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
                        >
                          Delete
                        </button>
                      </div>
                    </div>

                    {editingId === record.user_id && editValues && (
                      <form className="mt-5 grid gap-3 rounded-2xl bg-[#fff9ef] p-4 sm:grid-cols-2" onSubmit={handleSave}>
                        <TextField label="Full name" value={editValues.fullName} onChange={(value) => setEditValues({ ...editValues, fullName: value })} />
                        <TextField label="Login email" type="email" value={editValues.email} onChange={(value) => setEditValues({ ...editValues, email: value })} />
                        <TextField label="Phone (11 digits starting with 01)" value={editValues.phone} onChange={(value) => setEditValues({ ...editValues, phone: value })} />
                        <TextField label="Address" value={editValues.address} onChange={(value) => setEditValues({ ...editValues, address: value })} />
                        {isCourier && (
                          <>
                            <TextField label="Staff number" value={editValues.staffNumber} onChange={(value) => setEditValues({ ...editValues, staffNumber: value })} />
                            <TextField label="Vehicle type" required={false} value={editValues.vehicleType} onChange={(value) => setEditValues({ ...editValues, vehicleType: value })} />
                            <TextField label="Vehicle registration" required={false} value={editValues.vehicleRegistration} onChange={(value) => setEditValues({ ...editValues, vehicleRegistration: value })} />
                            <label className="block text-xs font-semibold text-[#393832]">
                              Availability
                              <select className={fieldClass} value={editValues.availability} onChange={(event) => setEditValues({ ...editValues, availability: event.target.value as "AVAILABLE" | "UNAVAILABLE" })}>
                                <option value="AVAILABLE">Available</option>
                                <option value="UNAVAILABLE">Unavailable</option>
                              </select>
                            </label>
                          </>
                        )}
                        <div className="flex gap-2 sm:col-span-2">
                          <button type="submit" disabled={saving} className="rounded-xl bg-[#ff914d] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#e97c39] disabled:opacity-50">{saving ? "Saving…" : "Save details"}</button>
                          <button type="button" onClick={() => { setEditingId(null); setEditValues(null); }} className="rounded-xl border border-[#d9dddf] bg-white px-4 py-2.5 text-sm font-semibold text-[#292923]">Cancel</button>
                        </div>
                      </form>
                    )}

                    {deletingId === record.user_id && (
                      <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-4">
                        <p className="text-sm font-semibold text-red-900">Permanently delete this account and its Supabase Auth login?</p>
                        <p className="mt-1 text-xs text-red-800">Linked parcel or delivery history may prevent deletion. Type DELETE to continue.</p>
                        {isCurrentUser && (
                          <label className="mt-3 block max-w-sm text-xs font-semibold text-red-900">
                            Confirm with your password
                            <input type="password" autoComplete="current-password" value={deletePassword} onChange={(event) => setDeletePassword(event.target.value)} className="mt-1 w-full rounded-lg border border-red-200 bg-white px-3 py-2 text-sm text-[#292923]" />
                          </label>
                        )}
                        <div className="mt-3 flex flex-wrap gap-2">
                          <input className="rounded-lg border border-red-200 bg-white px-3 py-2 text-sm" aria-label="Type DELETE to confirm" value={deleteConfirmation} onChange={(event) => setDeleteConfirmation(event.target.value)} />
                          <button type="button" disabled={saving || deleteConfirmation !== "DELETE" || (isCurrentUser && !deletePassword)} onClick={() => void handleDelete(record.user_id, deleteConfirmation, deletePassword)} className="rounded-lg bg-red-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">Delete permanently</button>
                          <button type="button" onClick={() => { setDeletingId(null); setDeletePassword(""); }} className="rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-semibold text-red-800">Cancel</button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        </div>
      </div>
    </main>
  );
}
