"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { ArrowLeft, ArrowRight, Package } from "lucide-react";

import { registerParcel } from "@/server/actions/parcels";

type ParcelForm = {
  description: string;
  weight: string;
  recipientName: string;
  recipientPhone: string;
  pickupAddress: string;
  deliveryAddress: string;
};

const initialForm: ParcelForm = {
  description: "",
  weight: "",
  recipientName: "",
  recipientPhone: "",
  pickupAddress: "",
  deliveryAddress: "",
};

const fieldClass =
  "mt-2 w-full rounded-xl border border-[#ded8ce] bg-white px-4 py-3 text-sm text-[#292923] outline-none transition focus:border-[#ff914d] focus:ring-4 focus:ring-[#ff914d]/10";
const labelClass = "block text-sm font-semibold text-[#393832]";

export default function ParcelRegistrationForm() {
  const router = useRouter();
  const [form, setForm] = useState(initialForm);
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  function updateField(field: keyof ParcelForm, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setIsSubmitting(true);
    try {
      const result = await registerParcel(form);
      if (!result.ok) {
        if (result.code === "AUTH_REQUIRED") router.push("/login?next=%2Fparcels%2Fnew");
        else setErrorMessage(result.error);
        return;
      }
      router.push(`/parcels/${encodeURIComponent(result.data)}`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to register this parcel.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-[calc(100vh-76px)] bg-[#fff9ef] px-4 py-8 sm:px-7 sm:py-12">
      <div className="mx-auto max-w-3xl">
        <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm font-semibold text-[#716d64] transition hover:text-[#292923]">
          <ArrowLeft size={16} aria-hidden="true" /> Back to dashboard
        </Link>
        <section className="mt-6 rounded-[28px] border border-[#e7dfd3] bg-white p-5 shadow-[0_16px_48px_rgba(41,41,35,0.08)] sm:p-9">
          <div className="mb-8 flex items-start gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#fff0e3] text-[#c46428]"><Package size={22} aria-hidden="true" /></span>
            <div>
              <p className="text-xs font-bold tracking-[0.16em] text-[#c46428]">CUSTOMER WORKSPACE</p>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#292923]">Register a parcel</h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-[#77746c]">Parcel information is stored in Supabase. The database generates the tracking number after registration.</p>
            </div>
          </div>
          <form className="space-y-7" onSubmit={handleSubmit}>
            <fieldset className="grid gap-5 sm:grid-cols-2">
              <legend className="mb-4 text-base font-semibold text-[#292923]">Parcel details</legend>
              <label className={`${labelClass} sm:col-span-2`}>Description (optional)<input className={fieldClass} maxLength={255} value={form.description} onChange={(event) => updateField("description", event.target.value)} placeholder="e.g. Documents, clothing" /></label>
              <label className={labelClass}>Weight (kg)<input className={fieldClass} type="number" min="0.01" max="999999.99" step="0.01" required value={form.weight} onChange={(event) => updateField("weight", event.target.value)} placeholder="1.25" /></label>
            </fieldset>
            <fieldset className="grid gap-5 sm:grid-cols-2">
              <legend className="mb-4 text-base font-semibold text-[#292923]">Recipient</legend>
              <label className={labelClass}>Full name<input className={fieldClass} autoComplete="name" maxLength={100} required value={form.recipientName} onChange={(event) => updateField("recipientName", event.target.value)} /></label>
              <label className={labelClass}>Phone<input className={fieldClass} type="tel" autoComplete="tel" maxLength={20} required value={form.recipientPhone} onChange={(event) => updateField("recipientPhone", event.target.value)} /></label>
            </fieldset>
            <fieldset className="grid gap-5 sm:grid-cols-2">
              <legend className="mb-4 text-base font-semibold text-[#292923]">Collection and delivery</legend>
              <label className={labelClass}>Pickup address<textarea className={fieldClass} autoComplete="street-address" rows={3} required value={form.pickupAddress} onChange={(event) => updateField("pickupAddress", event.target.value)} /></label>
              <label className={labelClass}>Delivery address<textarea className={fieldClass} autoComplete="street-address" rows={3} required value={form.deliveryAddress} onChange={(event) => updateField("deliveryAddress", event.target.value)} /></label>
            </fieldset>
            {errorMessage && <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">{errorMessage}</p>}
            <button type="submit" disabled={isSubmitting} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#292923] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#45443c] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto">
              {isSubmitting ? "Registering parcel…" : "Register parcel"}{!isSubmitting && <ArrowRight size={17} aria-hidden="true" />}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
