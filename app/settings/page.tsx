"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";

import type { CurrentAccount } from "@/models/account";
import { loadCurrentAccount, updateContactDetails } from "@/server/actions/auth";

export default function SettingsPage() {
  const router = useRouter();
  const [account, setAccount] = useState<CurrentAccount | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [form, setForm] = useState({ phone: "", address: "", password: "" });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    loadCurrentAccount().then((result) => {
      if (!active) return;
      if (!result.ok) setError(result.error);
      else if (!result.data) router.replace("/login?next=%2Fsettings");
      else {
        setAccount(result.data);
        setForm({
          phone: result.data.profile.phone ?? "",
          address: result.data.profile.address ?? "",
          password: "",
        });
      }
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : "Unable to load account details.");
    });
    return () => { active = false; };
  }, [router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setIsSubmitting(true);

    try {
      const result = await updateContactDetails(form);
      if (!result.ok) {
        setError(result.error);
        return;
      }

      setAccount((current) => current ? {
        ...current,
        profile: {
          ...current.profile,
          phone: result.data.phone,
          address: result.data.address,
        },
      } : current);
      setForm((current) => ({ ...current, password: "" }));
      setSuccess("Your contact details have been updated.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to update your contact details.");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (!account) {
    if (error) return <p role="alert" className="mx-auto max-w-3xl p-8 text-red-700">{error}</p>;
    return <p className="mx-auto max-w-3xl p-8 text-sm text-[#78756f]">Loading account details…</p>;
  }

  const fields = [
    ["Name", account.profile.full_name || "Not provided"],
    ["Email", account.email || "Not provided"],
    ["Role", account.profile.role],
  ];

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <h1 className="text-3xl font-semibold text-[#292923]">Settings</h1>
      <p className="mt-2 text-sm text-[#78756f]">Manage your account contact details</p>

      <form onSubmit={handleSubmit} className="mt-6 rounded-2xl border border-[#e5e5e2] bg-white px-6">
        <dl className="divide-y divide-[#e5e5e2]">
          {fields.map(([label, value]) => (
            <div key={label} className="grid gap-1 py-4 sm:grid-cols-3">
              <dt className="text-sm font-semibold text-[#555d61]">{label}</dt>
              <dd className="break-words text-sm text-[#292923] sm:col-span-2">{value}</dd>
            </div>
          ))}
          <div className="grid gap-2 py-4 sm:grid-cols-3">
            <dt>
              <label htmlFor="phone" className="text-sm font-semibold text-[#555d61]">Phone</label>
            </dt>
            <dd className="sm:col-span-2">
              <input
                id="phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                required
                maxLength={20}
                value={form.phone}
                onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
                className="w-full rounded-xl border border-[#d7d7d2] bg-white px-4 py-2.5 text-sm text-[#292923] outline-none transition focus:border-[#ff914d] focus:ring-2 focus:ring-[#ff914d]/20"
              />
            </dd>
          </div>
          <div className="grid gap-2 py-4 sm:grid-cols-3">
            <dt>
              <label htmlFor="address" className="text-sm font-semibold text-[#555d61]">Address</label>
            </dt>
            <dd className="sm:col-span-2">
              <textarea
                id="address"
                name="address"
                autoComplete="street-address"
                required
                maxLength={500}
                rows={3}
                value={form.address}
                onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))}
                className="w-full resize-y rounded-xl border border-[#d7d7d2] bg-white px-4 py-2.5 text-sm text-[#292923] outline-none transition focus:border-[#ff914d] focus:ring-2 focus:ring-[#ff914d]/20"
              />
            </dd>
          </div>
        </dl>

        <div className="border-t border-[#e5e5e2] py-5">
          <label htmlFor="password" className="block text-sm font-semibold text-[#555d61]">
            Confirm with your password
          </label>
          <p className="mt-1 text-xs text-[#78756f]">Your changes will not be saved until your password is verified.</p>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={form.password}
            onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
            className="mt-3 w-full rounded-xl border border-[#d7d7d2] bg-white px-4 py-2.5 text-sm text-[#292923] outline-none transition focus:border-[#ff914d] focus:ring-2 focus:ring-[#ff914d]/20"
          />

          {success && <p role="status" className="mt-4 text-sm text-green-700">{success}</p>}
          {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-5 rounded-full bg-[#ff914d] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#f47b32] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Saving…" : "Save contact details"}
          </button>
        </div>
      </form>
    </div>
  );
}
