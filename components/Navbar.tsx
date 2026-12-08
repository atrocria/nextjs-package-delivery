"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import AccountControls from "@/components/AccountControls";

export default function Navbar() {
  const pathname = usePathname();
  const isDashboard = pathname === "/dashboard";
  const isPayments = pathname === "/payments";
  const activeTab =
    pathname === "/dashboard"
      ? 0
      : pathname === "/shipping" || pathname.startsWith("/shipping/") || pathname === "/parcels/new"
        ? 1
        : pathname === "/"
          ? 2
          : -1;
  if (pathname === "/") {
    return null;
  }

  return (
    <header
      className={`px-4 pt-3 sm:px-7 sm:pt-4 ${
        isDashboard ? "dashboard-background" : "bg-[var(--background)]"
      }`}
    >
      <nav
        aria-label="Main navigation"
        className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-y-3 px-2 py-2 sm:px-6 md:grid md:grid-cols-[1fr_auto_1fr]"
      >
        <Link
          className="brand-logo flex items-center text-[37px] font-bold leading-none tracking-[-2px] text-[#292923]"
          href="/?home=1"
        >
          plop<span className="text-[#ff914d]">.</span>
        </Link>

        <div className="relative order-last grid w-full grid-cols-3 rounded-2xl bg-[#d5d9db] p-1 text-sm font-medium text-[#41484c] md:order-none md:w-auto">
          {activeTab >= 0 && (
            <span
              aria-hidden="true"
              className="absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-xl bg-[#090b14] transition-transform duration-300 ease-in-out motion-reduce:transition-none"
              style={{ transform: `translateX(${activeTab * 100}%)` }}
            />
          )}
          <Link
            aria-current={activeTab === 0 ? "page" : undefined}
            className={`relative z-10 rounded-xl px-4 py-2 text-center transition-colors ${
              activeTab === 0 ? "text-white" : "hover:text-slate-950"
            }`}
            href="/dashboard"
          >
            Dashboard
          </Link>

          <Link
            aria-current={activeTab === 1 ? "page" : undefined}
            className={`relative z-10 rounded-xl px-4 py-2 text-center transition-colors ${
              activeTab === 1 ? "text-white" : "hover:text-slate-950"
            }`}
            href="/shipping"
          >
            Shipping
          </Link>

          <Link
            aria-current={activeTab === 2 ? "page" : undefined}
            className={`relative z-10 rounded-xl px-4 py-2 text-center transition-colors ${
              activeTab === 2 ? "text-white" : "hover:text-slate-950"
            }`}
            href="/Tracking"
          >
            Tracking
          </Link>
        </div>

        <div className="flex items-center gap-2 md:justify-self-end">
          <Link
            aria-current={isPayments ? "page" : undefined}
            className={`inline-flex rounded-full px-4 py-2 text-sm font-medium transition-colors ${
              isPayments
                ? "bg-[#090b14] text-white"
                : "bg-[#d5d9db] text-[#41484c] hover:text-slate-950"
            }`}
            href="/payments"
          >
            Payments
          </Link>
          <AccountControls isDashboard={isDashboard} />
        </div>
      </nav>
    </header>
  );
}
