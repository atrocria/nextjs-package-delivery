import Link from "next/link";
import { Truck } from "lucide-react";
import AdminDeliveryAssignment from "@/components/AdminDeliveryAssignment";

export default function AssignCourierPage() {
  return (
    <main className="dashboard-background min-h-screen px-4 py-6 sm:px-7 sm:py-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-4 px-2">
          <div>
            <p className="text-xs font-bold tracking-[0.18em] text-[#a8531d]">COURIER MANAGEMENT</p>
            <h1 className="mt-2 flex items-center gap-3 text-3xl font-semibold tracking-tight text-[#1c1c19] sm:text-4xl">
              <Truck className="text-[#a8531d]" size={30} aria-hidden="true" />
              Assign Courier
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[#78756f]">Assign an available courier to a parcel.</p>
          </div>
          <Link href="/dashboard" className="rounded-xl bg-[#171717] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#343434]">
            Back to dashboard
          </Link>
        </header>
        <AdminDeliveryAssignment />
      </div>
    </main>
  );
}
