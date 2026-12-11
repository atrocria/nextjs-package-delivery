"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

import type { CurrentAccount } from "@/models/account";
import { loadCurrentAccount, updateContactDetails } from "@/server/actions/auth";
import CourierSettings from "@/components/CourierSettings";
import { parseEmailAddress, parseMobilePhone } from "@/models/validation";

export default function SettingsPage() {
  const router = useRouter();
  const [account, setAccount] = useState<CurrentAccount | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [form, setForm] = useState({ email: "", phone: "", address: "", password: "" });
  const [emailError, setEmailError] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [passwordInvalid, setPasswordInvalid] = useState(false);

  useEffect(() => {
    let active = true;
    loadCurrentAccount().then((result) => {
      if (!active) return;
      if (!result.ok) setError(result.error);
      else if (!result.data) router.replace("/login?next=%2Fsettings");
      else {
        setAccount(result.data);
        setForm({
          email: result.data.pendingEmail ?? result.data.email ?? "",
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
    setPasswordInvalid(false);
    let nextEmailError = "";
    let nextPhoneError = "";
    try {
      parseEmailAddress(form.email);
    } catch (reason) {
      nextEmailError = reason instanceof Error ? reason.message : "Enter a valid email address.";
    }
    try {
      parseMobilePhone(form.phone, "Phone number");
    } catch (reason) {
      nextPhoneError = reason instanceof Error ? reason.message : "Phone number must be exactly 11 digits and start with 01.";
    }
    setEmailError(nextEmailError);
    setPhoneError(nextPhoneError);
    if (nextEmailError || nextPhoneError) return;
    if (!form.address.trim()) {
      setError("Address is required.");
      return;
    }
    if (!form.password) {
      setError("Enter your password to confirm these changes.");
      return;
    }
    setIsSubmitting(true);

    try {
      const result = await updateContactDetails(form);
      if (!result.ok) {
        setError(result.error);
        setPasswordInvalid(result.code === "PASSWORD_CONFIRMATION_FAILED");
        return;
      }

      setAccount((current) => current ? {
        ...current,
        email: result.data.email,
        pendingEmail: result.data.pendingEmail,
        profile: {
          ...current.profile,
          phone: result.data.phone,
          address: result.data.address,
        },
      } : current);
      setForm((current) => ({ ...current, password: "" }));
      setShowPassword(false);
      setSuccess(result.data.pendingEmail
        ? "Contact details saved. Confirm the email change using the links sent to your email address(es)."
        : "Your contact details have been updated.");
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

  return (
    <div className="mx-auto max-w-3xl px-6 py-5">
      <h1 className="text-3xl font-semibold text-[#292923]">{account.profile.role === "DELIVERY" ? "My Profile" : "Settings"}</h1>
      <p className="mt-2 text-sm text-[#78756f]">{account.profile.role === "DELIVERY" ? "Manage your courier profile and contact details" : "Manage your account contact details"}</p>

      <form noValidate onSubmit={handleSubmit} className="mt-4 rounded-2xl border border-[#e5e5e2] bg-white px-6">
        <fieldset disabled={isSubmitting}>
        <dl className="divide-y divide-[#e5e5e2]">
          <div className="grid gap-1 py-2.5 sm:grid-cols-3">
            <dt className="text-sm font-semibold text-[#555d61]">Name</dt>
            <dd className="break-words text-sm text-[#292923] sm:col-span-2">{account.profile.full_name || "Not provided"}</dd>
          </div>
          <div className="grid gap-2 py-2.5 sm:grid-cols-3">
            <dt>
              <label htmlFor="email" className="text-sm font-semibold text-[#555d61]">Email</label>
            </dt>
            <dd className="sm:col-span-2">
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                maxLength={320}
                value={form.email}
                onChange={(event) => {
                  setForm((current) => ({ ...current, email: event.target.value }));
                  setEmailError("");
                  setSuccess("");
                }}
                aria-invalid={Boolean(emailError)}
                aria-describedby={emailError ? "email-error" : undefined}
                className="w-full rounded-xl border border-[#d7d7d2] bg-white px-4 py-2 text-sm text-[#292923] outline-none transition focus:border-[#ff914d] focus:ring-2 focus:ring-[#ff914d]/20"
              />
              {emailError && <p id="email-error" role="alert" className="mt-1 text-xs text-red-700">{emailError}</p>}
              {account.pendingEmail && <p className="mt-1 text-xs text-[#78756f]">Email change to {account.pendingEmail} is awaiting confirmation. Current email: {account.email}.</p>}
            </dd>
          </div>
          <div className="grid gap-1 py-2.5 sm:grid-cols-3">
            <dt className="text-sm font-semibold text-[#555d61]">Role</dt>
            <dd className="break-words text-sm text-[#292923] sm:col-span-2">{account.profile.role}</dd>
          </div>
          <div className="grid gap-2 py-2.5 sm:grid-cols-3">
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
                onChange={(event) => {
                  setForm((current) => ({ ...current, phone: event.target.value }));
                  setPhoneError("");
                  setSuccess("");
                }}
                aria-invalid={Boolean(phoneError)}
                aria-describedby={phoneError ? "phone-error" : undefined}
                className="w-full rounded-xl border border-[#d7d7d2] bg-white px-4 py-2 text-sm text-[#292923] outline-none transition focus:border-[#ff914d] focus:ring-2 focus:ring-[#ff914d]/20"
              />
              {phoneError && <p id="phone-error" role="alert" className="mt-1 text-xs text-red-700">{phoneError}</p>}
            </dd>
          </div>
          <div className="grid gap-2 py-2.5 sm:grid-cols-3">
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
                rows={2}
                value={form.address}
                onChange={(event) => {
                  setForm((current) => ({ ...current, address: event.target.value }));
                  setSuccess("");
                }}
                className="w-full resize-y rounded-xl border border-[#d7d7d2] bg-white px-4 py-2 text-sm text-[#292923] outline-none transition focus:border-[#ff914d] focus:ring-2 focus:ring-[#ff914d]/20"
              />
            </dd>
          </div>
        </dl>

        <div className="border-t border-[#e5e5e2] py-3">
          <label htmlFor="password" className="block text-sm font-semibold text-[#555d61]">
            Confirm with your password
          </label>
          <p className="mt-1 text-xs text-[#78756f]">Your changes will not be saved until your password is verified.</p>
          <div className={`relative mt-2 ${passwordInvalid ? "settings-password-shake" : ""}`}>
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              aria-invalid={passwordInvalid}
              aria-describedby={passwordInvalid ? "settings-error" : undefined}
              value={form.password}
              onChange={(event) => {
                setForm((current) => ({ ...current, password: event.target.value }));
                if (passwordInvalid) setError("");
                setPasswordInvalid(false);
                setSuccess("");
              }}
              className={`w-full rounded-xl border bg-white py-2 pl-4 pr-12 text-sm text-[#292923] outline-none transition focus:ring-2 ${passwordInvalid ? "border-red-600 focus:border-red-600 focus:ring-red-600/20" : "border-[#d7d7d2] focus:border-[#ff914d] focus:ring-[#ff914d]/20"}`}
            />
            <button
              type="button"
              aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword((visible) => !visible)}
              className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-xl text-[#555d61] hover:text-[#292923] focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#ff914d]"
            >
              {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
            </button>
          </div>

          {error && <p id="settings-error" role="alert" className="mt-2 text-sm text-red-700">{error}</p>}

          <div className="mt-3 flex items-center gap-3">
            <button
              type="submit"
              disabled={isSubmitting || !form.password}
              className="rounded-full bg-[#ff914d] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#f47b32] disabled:cursor-not-allowed disabled:bg-[#b9b9b5]"
            >
              {isSubmitting ? "Saving…" : "Save contact details"}
            </button>
            {success && (
              <span role="status" className="flex items-center gap-2 text-sm text-green-700">
                <svg className="h-8 w-8 shrink-0" viewBox="0 0 64 64" fill="none" aria-hidden="true">
                  <path className="parcel-confirmation-tick" d="M16 33 L27 44 L49 21" stroke="#5dbc5d" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span className={account.pendingEmail ? "" : "sr-only"}>{success}</span>
              </span>
            )}
          </div>
        </div>
        </fieldset>
      </form>
      {account.profile.role === "DELIVERY" && <CourierSettings />}
    </div>
  );
}
