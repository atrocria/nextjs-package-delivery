"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import type { CurrentAccount } from "@/models/account";
import { loadCurrentAccount } from "@/server/actions/auth";

export default function SettingsPage() {
  const router = useRouter();
  const [account, setAccount] = useState<CurrentAccount | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    loadCurrentAccount().then((result) => {
      if (!active) return;
      if (!result.ok) setError(result.error);
      else if (!result.data) router.replace("/login?next=%2Fsettings");
      else setAccount(result.data);
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : "Unable to load account details.");
    });
    return () => { active = false; };
  }, [router]);

  if (error) return <p role="alert" className="mx-auto max-w-3xl p-8 text-red-700">{error}</p>;
  if (!account) return <p className="mx-auto max-w-3xl p-8 text-sm text-[#78756f]">Loading account details…</p>;

  const fields = [
    ["Name", account.profile.full_name || "Not provided"],
    ["Email", account.email || "Not provided"],
    ["Role", account.profile.role],
    ["Phone", account.profile.phone || "Not provided"],
    ["Address", account.profile.address || "Not provided"],
  ];

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <h1 className="text-3xl font-semibold text-[#292923]">Settings</h1>
      <p className="mt-2 text-sm text-[#78756f]">Your account details</p>
      <dl className="mt-6 divide-y divide-[#e5e5e2] rounded-2xl border border-[#e5e5e2] bg-white px-6">
        {fields.map(([label, value]) => (
          <div key={label} className="grid gap-1 py-4 sm:grid-cols-3">
            <dt className="text-sm font-semibold text-[#555d61]">{label}</dt>
            <dd className="break-words text-sm text-[#292923] sm:col-span-2">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-sm text-[#78756f]">Account details are read-only for now.</p>
    </div>
  );
}
