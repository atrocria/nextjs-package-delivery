"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import AccountControls from "@/components/AccountControls";
import { loadCurrentAccount } from "@/server/actions/auth";
import type { AccountRole } from "@/utils/supabase/parcel-types";

export default function Navbar() {
  const pathname = usePathname();
  const [role, setRole] = useState<AccountRole | null | undefined>(undefined);
  const [roleError, setRoleError] = useState("");
  useEffect(() => {
    let active = true;
    loadCurrentAccount().then((result) => {
      if (!active) return;
      if (result.ok) { setRole(result.data?.profile.role ?? null); setRoleError(""); }
      else { setRoleError(result.error); setRole(null); }
    }).catch((error: unknown) => {
      if (active) { setRoleError(error instanceof Error ? error.message : "Unable to load navigation."); setRole(null); }
    });
    return () => { active = false; };
  }, [pathname]);
  const isDashboard = pathname === "/dashboard" || pathname === "/parcels";
  const isCourier = role === "DELIVERY";
  const hideAdminDashboardNavigation = role === "ADMIN" && pathname === "/dashboard";
  const activeTab =
    pathname === "/dashboard" || pathname === "/parcels"
      ? 0
      : pathname === "/shipping" || pathname.startsWith("/shipping/") || pathname === "/parcels/new"
        ? 1
        : pathname === "/Tracking" || pathname.startsWith("/Tracking/")
          ? 2
          : -1;
  const courierNavigation = [
    { label: "Dashboard", href: "/dashboard" },
    { label: "My Deliveries", href: "/delivery" },
    { label: "Delivery History", href: "/delivery/history" },
    { label: "My Profile", href: "/settings" },
  ];
  if (pathname === "/" || pathname === "/delivery" || pathname === "/admin" || pathname === "/couriers" || pathname === "/couriers/manage" || pathname === "/Tracking" || (pathname === "/dashboard" && isCourier)) {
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

        {(!hideAdminDashboardNavigation || isCourier) && <div className={`relative order-last grid w-full ${isCourier ? "grid-cols-2 md:grid-cols-4" : "grid-cols-3"} rounded-2xl bg-[#d5d9db] p-1 text-xs font-medium text-[#41484c] sm:text-sm md:order-none md:w-auto`}>
          {role !== undefined && !isCourier && activeTab >= 0 && (
            <span
              aria-hidden="true"
              className="absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-xl bg-[#090b14] transition-transform duration-300 ease-in-out motion-reduce:transition-none"
              style={{ transform: `translateX(${activeTab * 100}%)` }}
            />
          )}
          {role !== undefined && isCourier && courierNavigation.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative z-10 rounded-xl px-2 py-2 text-center text-[11px] leading-tight transition-colors sm:px-3 sm:text-sm ${
                  active ? "bg-[#090b14] text-white" : "hover:text-slate-950"
                }`}
                href={item.href}
              >
                {item.label}
              </Link>
            );
          })}

          {role !== undefined && !isCourier && <Link
            aria-current={activeTab === 0 ? "page" : undefined}
            className={`relative z-10 whitespace-nowrap rounded-xl px-1 py-2 text-center transition-colors sm:px-4 ${
              activeTab === 0 ? "text-white" : "hover:text-slate-950"
            }`}
            href="/dashboard"
          >
            Dashboard
          </Link>}

          {role !== undefined && !isCourier && <Link
            aria-current={activeTab === 1 ? "page" : undefined}
            className={`relative z-10 whitespace-nowrap rounded-xl px-1 py-2 text-center transition-colors sm:px-4 ${
              activeTab === 1 ? "text-white" : "hover:text-slate-950"
            }`}
            href="/shipping"
          >
            Ship a parcel
          </Link>}

          {role !== undefined && !isCourier && <Link
            aria-current={activeTab === 2 ? "page" : undefined}
            className={`relative z-10 whitespace-nowrap rounded-xl px-1 py-2 text-center transition-colors sm:px-4 ${
              activeTab === 2 ? "text-white" : "hover:text-slate-950"
            }`}
            href="/Tracking"
          >
            Track a parcel
          </Link>}
        </div>}

        <div className="md:justify-self-end">
          <AccountControls darkRegisterButton={activeTab >= 0} />
          {roleError && <p role="alert" className="text-xs text-red-700">{roleError}</p>}
        </div>
      </nav>
    </header>
  );
}
