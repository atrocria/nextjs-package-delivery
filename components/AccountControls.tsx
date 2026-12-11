"use client";

import { ArrowUpRight, ChevronDown, LayoutDashboard, LogOut, Settings, UserRound } from "lucide-react";
import { loadCurrentAccount, signOut } from "@/server/actions/auth";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

import type { CurrentAccount } from "@/models/account";
import Link from "next/link";

type Props = {
  variant?: "default" | "home" | "shipping";
  darkRegisterButton?: boolean;
  onNavigate?: () => void;
  logoutOnly?: boolean;
};

export default function AccountControls({ variant = "default", darkRegisterButton = false, onNavigate, logoutOnly = false }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const [account, setAccount] = useState<CurrentAccount | null | undefined>(undefined);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let active = true;
    loadCurrentAccount().then((result) => {
      if (!active) return;
      if (result.ok) {
        setAccount(result.data);
        setError("");
      } else {
        setError(result.error);
      }
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : "Unable to load your account.");
    });
    return () => { active = false; };
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    function handlePointer(event: PointerEvent) {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target)) setOpen(false);
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener("pointerdown", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("pointerdown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  async function handleSignOut() {
    setSigningOut(true);
    setError("");
    try {
      const result = await signOut();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setAccount(null);
      setOpen(false);
      router.replace("/login");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to sign out.");
    } finally {
      setSigningOut(false);
    }
  }

  if (error && !account) {
    return <p role="alert" className="text-sm text-red-700">Account unavailable: {error}</p>;
  }
  if (account === undefined) return null;

  if (!account) {
    if (logoutOnly) return <Link href="/login" className="text-sm font-semibold text-slate-700">Sign in</Link>;
    if (variant === "shipping") {
      return <Link href="/login?next=%2Fshipping" className="shipping-glass-pill shipping-signin">Sign in</Link>;
    }
    if (variant === "home") {
      return (
        <div className="nav-actions">
          <Link href="/login" className="nav-cta nav-sign-in">Sign in</Link>
          <Link href="/register" className="nav-cta nav-get-started">Get started <ArrowUpRight size={17} /></Link>
        </div>
      );
    }
    return (
      <div className="flex items-center gap-2">
        <Link onClick={onNavigate} className="rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 sm:px-4" href="/login">Sign in</Link>
        <Link onClick={onNavigate} className={`rounded-xl px-3 py-2 text-sm font-semibold transition sm:px-4 ${darkRegisterButton ? "bg-slate-950 text-white hover:bg-[#353128]" : "bg-gray-900 text-white hover:bg-black"}`} href="/register">Register</Link>
      </div>
    );
  }

  if (logoutOnly) {
    return (
      <button
        type="button"
        disabled={signingOut}
        onClick={() => void handleSignOut()}
        className="inline-flex min-h-11 items-center gap-3 rounded-xl px-2 text-sm font-medium text-red-700 transition hover:bg-red-50 disabled:opacity-60"
      >
        <LogOut size={18} aria-hidden="true" />
        {signingOut ? "Logging out…" : "Logout"}
      </button>
    );
  }

  return (
    <div ref={containerRef} className={`relative z-50 ${variant === "shipping" ? "justify-self-end" : ""} ${variant === "home" ? "nav-actions" : ""}`}>
      {variant === "home" && (
        <Link
          href="/dashboard"
          aria-label="Dashboard"
          className="nav-dashboard inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#1c1c19] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#353128]"
        >
          <LayoutDashboard size={18} aria-hidden="true" />
          <span className="hidden sm:inline">Dashboard</span>
        </Link>
      )}
      <button
        ref={buttonRef}
        type="button"
        aria-label="Profile menu"
        aria-expanded={open}
        aria-controls="profile-menu"
        onClick={() => setOpen((value) => !value)}
        className={variant !== "shipping"
          ? "inline-flex size-11 items-center justify-center rounded-full border border-[#d9dddf] bg-white text-[#292923] shadow-sm transition hover:bg-[#f6f8f8]"
          : "inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#d9dddf] bg-white px-3 text-sm font-semibold text-[#292923] shadow-sm transition hover:bg-[#f6f8f8]"}
      >
        <UserRound size={19} aria-hidden="true" />
        {variant === "shipping" && <><span className="hidden sm:inline">Profile</span><ChevronDown size={16} aria-hidden="true" /></>}
      </button>
      {open && (
        <div id="profile-menu" className="absolute right-0 top-full mt-2 w-64 rounded-2xl border border-[#e5e5e2] bg-white p-3 text-left shadow-xl">
          <div className="flex items-center gap-3 px-1 py-2">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#fff1e5] text-[#292923]"><UserRound size={20} aria-hidden="true" /></span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[#292923]">{account.profile.full_name || "Your profile"}</p>
              <p className="truncate text-xs text-[#78756f]">{account.email}</p>
            </div>
          </div>
          <hr className="my-3 border-[#e5e5e2]" />
          <button type="button" disabled={signingOut} onClick={() => void handleSignOut()} className="flex min-h-10 w-full items-center gap-2 rounded-xl bg-red-600 px-3 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60">
            <LogOut size={16} aria-hidden="true" /> {signingOut ? "Logging out…" : "Log out"}
          </button>
          <Link href="/settings" onClick={() => { setOpen(false); onNavigate?.(); }} className="profile-settings-link mt-2 flex min-h-10 items-center gap-2 rounded-xl bg-[#1c1c19] px-3 text-sm font-semibold text-white hover:bg-[#353128]">
            <Settings size={16} aria-hidden="true" /> Settings
          </Link>
          {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
        </div>
      )}
    </div>
  );
}
