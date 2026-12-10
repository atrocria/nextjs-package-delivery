"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Package } from "lucide-react";

import { signUp } from "@/server/actions/auth";
import type { CustomerRegistration } from "@/models/account";
import { parseCustomerRegistration } from "@/models/validation";

const initialForm: CustomerRegistration = {
  fullName: "",
  email: "",
  password: "",
  confirmPassword: "",
  phone: "",
  address: "",
};

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState<CustomerRegistration>(initialForm);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  function updateField(field: keyof CustomerRegistration, value: string) {
    setForm((currentForm) => ({ ...currentForm, [field]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    setIsSubmitting(true);

    try {
      parseCustomerRegistration(form);
      const result = await signUp(form);
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }
      if (result.data.signedIn) {
        router.push("/dashboard");
        router.refresh();
        return;
      }
      setSuccessMessage(
        "Your account has been created, but Supabase still requires email confirmation. Turn off Confirm email in Supabase Auth settings."
      );
      setForm(initialForm);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to create your account.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <style>{`
        @import url("https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&family=Fredoka:wght@400;500;600;700&display=swap");
        :root {
          --cream: #fff9ef;
          --orange: #ff914d;
          --dark: #292923;
          --muted: #77746c;
        }
        .auth-page {
          min-height: 100vh;
          background: var(--cream);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px;
          font-family: "DM Sans", sans-serif;
        }
        .auth-card {
          width: 100%;
          max-width: 480px;
          padding: 8px 0;
        }
        .auth-heading {
          font-family: "Fredoka", sans-serif;
          font-size: 36px;
          font-weight: 600;
          letter-spacing: -1.5px;
          color: var(--dark);
          margin: 0 0 8px;
          line-height: 1.1;
        }
        .auth-heading span { color: var(--orange); }
        .auth-subtext {
          color: var(--muted);
          font-size: 14px;
          margin: 0 0 36px;
          line-height: 1.6;
        }
        .auth-form {
          display: flex;
          flex-direction: column;
          gap: 20px;
        }
        .auth-field label {
          display: block;
          font-size: 12px;
          font-weight: 700;
          letter-spacing: 0.5px;
          color: #55524b;
          margin-bottom: 8px;
          text-transform: uppercase;
        }
        .auth-field input,
        .auth-field textarea {
          width: 100%;
          border: 1.5px solid #e4dfd5;
          border-radius: 14px;
          padding: 14px 16px;
          font-size: 14px;
          color: var(--dark);
          background: white;
          outline: none;
          transition: border-color 0.2s, box-shadow 0.2s;
          box-sizing: border-box;
          font-family: inherit;
          resize: vertical;
        }
        .auth-field input:focus,
        .auth-field textarea:focus {
          border-color: var(--orange);
          box-shadow: 0 0 0 3px rgba(255,145,77,0.12);
        }
        .auth-field small {
          display: block;
          margin-top: 5px;
          font-size: 11px;
          color: var(--muted);
        }
        .auth-submit {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          padding: 16px 24px;
          border-radius: 50px;
          background: var(--orange);
          color: white;
          font-size: 14px;
          font-weight: 700;
          border: none;
          cursor: pointer;
          transition: transform 0.18s, box-shadow 0.18s;
          box-shadow: 0 8px 22px rgba(255,145,77,0.3);
          margin-top: 4px;
        }
        .auth-submit:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 12px 28px rgba(255,145,77,0.38);
        }
        .auth-submit:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
        .auth-error {
          background: #fff0ee;
          border: 1px solid #fcc;
          border-radius: 12px;
          padding: 12px 16px;
          font-size: 13px;
          color: #c0392b;
        }
        .auth-success {
          background: #edf9ec;
          border: 1px solid #b3e8b0;
          border-radius: 12px;
          padding: 12px 16px;
          font-size: 13px;
          color: #2e7d32;
        }
        .auth-link-row {
          text-align: center;
          font-size: 13px;
          color: var(--muted);
          margin-top: 24px;
        }
        .auth-link {
          color: var(--orange);
          font-weight: 700;
          text-decoration: none;
        }
        .auth-link:hover { text-decoration: underline; }
        .auth-icon-banner {
          display: flex;
          align-items: center;
          gap: 10px;
          background: #fff4eb;
          border: 1px solid #ffdfc7;
          border-radius: 14px;
          padding: 12px 16px;
          font-size: 13px;
          color: #9b5522;
          margin-bottom: 28px;
        }
        .auth-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 16px;
        }
        @media (max-width: 480px) {
          .auth-row { grid-template-columns: 1fr; }
        }
      `}</style>

      <div className="auth-page">
        <div className="auth-card">
          <div className="auth-icon-banner">
            <Package size={18} />
            Create a free account to send &amp; track parcels
          </div>

          <h1 className="auth-heading">
            Join the <span>plop.</span>
          </h1>
          <p className="auth-subtext">One profile for all your parcel adventures.</p>

          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="auth-row">
              <div className="auth-field">
                <label htmlFor="fullName">Full name</label>
                <input
                  id="fullName"
                  type="text"
                  autoComplete="name"
                  required
                  value={form.fullName}
                  onChange={(e) => updateField("fullName", e.target.value)}
                  placeholder="Your name"
                />
              </div>
              <div className="auth-field">
                <label htmlFor="phone">Phone</label>
                <input
                  id="phone"
                  type="tel"
                  autoComplete="tel"
                  inputMode="numeric"
                  pattern="01[0-9]{9}"
                  maxLength={11}
                  title="Enter 11 digits starting with 01."
                  required
                  value={form.phone}
                  onChange={(e) => updateField("phone", e.target.value)}
                  placeholder="01234567890"
                />
                <small>11 digits starting with 01.</small>
              </div>
            </div>

            <div className="auth-field">
              <label htmlFor="email">Email address</label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={form.email}
                onChange={(e) => updateField("email", e.target.value)}
                placeholder="you@example.com"
              />
            </div>

            <div className="auth-field">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={form.password}
                onChange={(e) => updateField("password", e.target.value)}
                placeholder="At least 8 characters"
              />
              <small>At least 8 characters, including an uppercase letter, a lowercase letter, and a digit.</small>
            </div>

            <div className="auth-field">
              <label htmlFor="confirmPassword">Confirm password</label>
              <input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                required
                value={form.confirmPassword}
                onChange={(e) => updateField("confirmPassword", e.target.value)}
                placeholder="Re-enter your password"
              />
            </div>

            <div className="auth-field">
              <label htmlFor="address">Delivery address</label>
              <textarea
                id="address"
                autoComplete="street-address"
                maxLength={255}
                required
                value={form.address}
                onChange={(e) => updateField("address", e.target.value)}
                placeholder="Your default delivery address"
                rows={3}
              />
              <small>Maximum 255 characters.</small>
            </div>

            {errorMessage && (
              <p className="auth-error" role="alert">{errorMessage}</p>
            )}
            {successMessage && (
              <p className="auth-success" role="status">{successMessage}</p>
            )}

            <button type="submit" className="auth-submit" disabled={isSubmitting}>
              {isSubmitting ? "Creating account…" : <>Create account <ArrowRight size={17} /></>}
            </button>
          </form>

          <p className="auth-link-row">
            Already have an account?{" "}
            <Link href="/login" className="auth-link">Sign in</Link>
          </p>
        </div>
      </div>
    </>
  );
}
