import Link from "next/link";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Bell,
  CheckCircle2,
  Clock3,
  MapPin,
  Package,
  Search,
  ShieldCheck,
  Truck,
  Users,
} from "lucide-react";

const metrics = [
  { label: "Total packages", value: "1,284", change: "+12.8%", up: true, icon: Package, color: "bg-[#fff0e4] text-[#d66b28]" },
  { label: "In transit", value: "326", change: "Across 8 regions", up: true, icon: Truck, color: "bg-[#edf3ff] text-[#5276c2]" },
  { label: "Delivered today", value: "184", change: "+8.2%", up: true, icon: CheckCircle2, color: "bg-[#eaf5ed] text-[#4c8a5b]" },
  { label: "Active couriers", value: "24", change: "6 available now", up: false, icon: Users, color: "bg-[#f3edfa] text-[#8a62ae]" },
];

const packages = [
  { id: "PLP-2048-9136", recipient: "Aisha Rahman", destination: "Petaling Jaya, Selangor", status: "In transit", courier: "Daniel Lee", tone: "blue" },
  { id: "PLP-2048-9128", recipient: "Wei Jian Tan", destination: "Shah Alam, Selangor", status: "Delivered", courier: "Nur Iman", tone: "green" },
  { id: "PLP-2048-9114", recipient: "Siti Aminah", destination: "Kuala Lumpur", status: "Pending", courier: "Unassigned", tone: "amber" },
  { id: "PLP-2048-9097", recipient: "Arjun Kumar", destination: "Subang Jaya, Selangor", status: "In transit", courier: "Farid Hakim", tone: "blue" },
];

const couriers = [
  { name: "Daniel Lee", initials: "DL", zone: "Petaling Jaya", deliveries: 12, status: "On delivery", color: "bg-[#e8eefb] text-[#5470ae]" },
  { name: "Nur Iman", initials: "NI", zone: "Kuala Lumpur", deliveries: 9, status: "Available", color: "bg-[#f8eadd] text-[#b97843]" },
  { name: "Farid Hakim", initials: "FH", zone: "Subang Jaya", deliveries: 7, status: "On delivery", color: "bg-[#e8f2ea] text-[#56815d]" },
];

const barHeights = [38, 53, 46, 67, 55, 78, 64, 87, 71, 96, 76, 84];
const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const weekBars = [48, 73, 58, 88, 66, 100, 79];

function Badge({ children, tone }: { children: string; tone: string }) {
  const styles: Record<string, string> = {
    blue: "bg-blue-50 text-blue-700",
    green: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
    available: "bg-emerald-50 text-emerald-700",
  };
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${styles[tone]}`}>{tone === "available" && <span className="size-1.5 rounded-full bg-emerald-500" />}{children}</span>;
}

export default function AdminMockupPage() {
  return (
    <div className="min-h-screen bg-[#f7f6f3] text-[#24241f]">
      <div className="mx-auto flex min-h-screen max-w-[1600px]">
        <aside className="hidden w-[242px] shrink-0 flex-col border-r border-[#ece9e2] bg-white px-5 py-6 lg:flex">
          <Link href="/admin/mockup" className="flex items-center gap-3 px-2">
            <span className="grid size-10 place-items-center rounded-[14px] bg-[#ff914d] text-white shadow-sm"><Package size={21} /></span>
            <span className="text-[22px] font-bold tracking-tight">plop<span className="text-[#ff914d]">.</span></span>
          </Link>
          <div className="mt-10">
            <p className="px-3 text-[10px] font-bold tracking-[0.16em] text-[#a19c92]">WORKSPACE</p>
            <nav aria-label="Mockup navigation" className="mt-3 space-y-1">
              <Link href="/admin/mockup" aria-current="page" className="flex items-center gap-3 rounded-xl bg-[#fff3e9] px-3 py-3 text-sm font-semibold text-[#c96124]"><ShieldCheck size={18} /> Overview</Link>
              <Link href="/admin" className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-[#716d65] transition hover:bg-[#f7f6f3]"><Users size={18} /> Administrators</Link>
              <Link href="/couriers/manage" className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-[#716d65] transition hover:bg-[#f7f6f3]"><Truck size={18} /> Couriers</Link>
              <Link href="/couriers" className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-[#716d65] transition hover:bg-[#f7f6f3]"><Package size={18} /> Assignments</Link>
              <Link href="/Tracking" className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-[#716d65] transition hover:bg-[#f7f6f3]"><MapPin size={18} /> Tracking</Link>
            </nav>
          </div>
          <div className="mt-auto rounded-2xl bg-[#fff8f1] p-4">
            <p className="text-xs font-bold text-[#a8531d]">ADMIN PORTAL</p>
            <p className="mt-1 text-xs leading-5 text-[#77746c]">A sample dashboard layout. Numbers shown here are mockup data.</p>
          </div>
        </aside>

        <main className="min-w-0 flex-1 px-4 py-5 sm:px-7 sm:py-7 xl:px-10">
          <header className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 lg:hidden">
              <span className="grid size-10 place-items-center rounded-[14px] bg-[#ff914d] text-white"><Package size={21} /></span>
              <span className="text-[22px] font-bold tracking-tight">plop<span className="text-[#ff914d]">.</span></span>
            </div>
            <div className="hidden sm:block">
              <p className="text-xs font-medium text-[#8a867e]">Monday, 24 August 2026</p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-[28px]">Good morning, Administrator <span aria-hidden="true">✦</span></h1>
            </div>
            <div className="ml-auto flex items-center gap-3">
              <label className="relative hidden md:block">
                <span className="sr-only">Search packages or people</span>
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#99958c]" />
                <input className="h-10 w-56 rounded-xl border border-[#e9e6df] bg-white pl-9 pr-3 text-sm outline-none placeholder:text-[#aaa69e] focus:border-[#ff914d]" placeholder="Search anything..." />
              </label>
              <button type="button" aria-label="Notifications" className="relative grid size-10 place-items-center rounded-xl border border-[#e9e6df] bg-white text-[#68645d]">
                <Bell size={18} /><span className="absolute right-2 top-2 size-2 rounded-full border-2 border-white bg-[#ff914d]" />
              </button>
              <div className="grid size-10 place-items-center rounded-full bg-[#292923] text-xs font-bold text-white" aria-label="Administrator profile">AD</div>
            </div>
            <div className="w-full sm:hidden">
              <p className="text-xs font-medium text-[#8a867e]">Monday, 24 August 2026</p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight">Good morning, Admin <span aria-hidden="true">✦</span></h1>
            </div>
          </header>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#f2d5bd] bg-[#fff8f1] px-3 py-1.5 text-[11px] font-semibold text-[#a8531d]">
              <span className="size-1.5 rounded-full bg-[#ff914d]" /> UI MOCKUP · SAMPLE DATA
            </p>
            <Link href="/admin" className="inline-flex items-center gap-2 rounded-xl bg-[#292923] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#44433b]">
              Open admin management <ArrowRight size={15} />
            </Link>
          </div>

          <section aria-label="Operations summary" className="mt-5 grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
            {metrics.map(({ label, value, change, up, icon: Icon, color }) => (
              <article key={label} className="rounded-2xl border border-[#eeece6] bg-white p-5 shadow-[0_3px_12px_rgba(29,25,18,0.025)]">
                <div className="flex items-start justify-between">
                  <span className={`grid size-10 place-items-center rounded-xl ${color}`}><Icon size={19} /></span>
                  <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold ${up ? "bg-emerald-50 text-emerald-700" : "bg-[#f5f3ef] text-[#77746c]"}`}>
                    {up ? <ArrowUpRight size={13} /> : <Clock3 size={12} />}{change}
                  </span>
                </div>
                <p className="mt-5 text-sm font-medium text-[#817d74]">{label}</p>
                <p className="mt-1 text-[30px] font-semibold tracking-tight">{value}</p>
              </article>
            ))}
          </section>

          <section className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(300px,0.85fr)]">
            <article className="rounded-2xl border border-[#eeece6] bg-white p-5 shadow-[0_3px_12px_rgba(29,25,18,0.025)] sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold">Delivery overview</h2>
                  <p className="mt-1 text-xs text-[#8a867e]">Packages processed this week</p>
                </div>
                <button type="button" className="rounded-lg border border-[#e9e6df] px-3 py-2 text-xs font-medium text-[#68645d]">This week <span aria-hidden="true">⌄</span></button>
              </div>
              <div className="mt-7 flex h-44 items-end gap-2 border-b border-[#efede8] px-1 sm:gap-4">
                {barHeights.map((height, index) => (
                  <div key={index} className="group flex h-full flex-1 flex-col justify-end">
                    <div className="mb-1 hidden rounded-md bg-[#292923] px-1.5 py-1 text-center text-[10px] text-white group-hover:block">{height * 3}</div>
                    <div className={`rounded-t-md transition-colors ${index === 9 ? "bg-[#ff914d]" : "bg-[#ffe1cb] group-hover:bg-[#ffbd91]"}`} style={{ height: `${height}%` }} />
                  </div>
                ))}
              </div>
              <div className="mt-2 flex justify-between text-[10px] text-[#9a968e]"><span>Aug 1</span><span>Aug 5</span><span>Aug 10</span><span>Aug 15</span><span>Aug 20</span><span>Aug 24</span></div>
            </article>

            <article className="rounded-2xl border border-[#eeece6] bg-white p-5 shadow-[0_3px_12px_rgba(29,25,18,0.025)] sm:p-6">
              <div className="flex items-start justify-between">
                <div><h2 className="font-semibold">Courier availability</h2><p className="mt-1 text-xs text-[#8a867e]">Team status today</p></div>
                <Link href="/couriers/manage" className="text-xs font-semibold text-[#bf5d25] hover:underline">View all</Link>
              </div>
              <div className="mt-5 space-y-4">
                {couriers.map((courier) => (
                  <div key={courier.name} className="flex items-center gap-3">
                    <span className={`grid size-10 shrink-0 place-items-center rounded-full text-xs font-bold ${courier.color}`}>{courier.initials}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{courier.name}</p>
                      <p className="mt-0.5 truncate text-xs text-[#8a867e]">{courier.zone} · {courier.deliveries} deliveries</p>
                    </div>
                    <Badge tone={courier.status === "Available" ? "available" : "blue"}>{courier.status}</Badge>
                  </div>
                ))}
              </div>
              <Link href="/couriers/manage" className="mt-5 flex items-center justify-center gap-2 rounded-xl border border-[#eeeae2] py-2.5 text-xs font-semibold text-[#5e5a53] transition hover:bg-[#faf8f4]">Manage courier team <ArrowRight size={14} /></Link>
            </article>
          </section>

          <section className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(300px,0.85fr)]">
            <article className="min-w-0 rounded-2xl border border-[#eeece6] bg-white p-5 shadow-[0_3px_12px_rgba(29,25,18,0.025)] sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><h2 className="font-semibold">Recent packages</h2><p className="mt-1 text-xs text-[#8a867e]">Latest activity across your network</p></div>
                <Link href="/Tracking" className="inline-flex items-center gap-1 text-xs font-semibold text-[#bf5d25] hover:underline">View tracking <ArrowRight size={13} /></Link>
              </div>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[620px] text-left text-xs">
                  <thead><tr className="border-b border-[#f0eee9] text-[10px] font-semibold uppercase tracking-wide text-[#99958c]"><th className="pb-3 pr-4">Tracking ID</th><th className="pb-3 pr-4">Recipient</th><th className="pb-3 pr-4">Destination</th><th className="pb-3 pr-4">Status</th><th className="pb-3">Courier</th></tr></thead>
                  <tbody>
                    {packages.map((parcel) => (
                      <tr key={parcel.id} className="border-b border-[#f4f2ee] last:border-0">
                        <td className="py-3.5 pr-4 font-semibold text-[#bf5d25]">{parcel.id}</td>
                        <td className="py-3.5 pr-4 font-medium">{parcel.recipient}</td>
                        <td className="py-3.5 pr-4 text-[#77746c]">{parcel.destination}</td>
                        <td className="py-3.5 pr-4"><Badge tone={parcel.tone}>{parcel.status}</Badge></td>
                        <td className="py-3.5 text-[#77746c]">{parcel.courier}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>

            <article className="rounded-2xl border border-[#eeece6] bg-white p-5 shadow-[0_3px_12px_rgba(29,25,18,0.025)] sm:p-6">
              <div className="flex items-start justify-between"><div><h2 className="font-semibold">Weekly performance</h2><p className="mt-1 text-xs text-[#8a867e]">Successful deliveries</p></div><span className="rounded-lg bg-[#f5f3ef] px-2.5 py-1.5 text-[10px] font-medium text-[#77746c]">This week</span></div>
              <div className="mt-6 flex h-36 items-end justify-between gap-3">
                {weekBars.map((height, index) => (
                  <div key={weekdays[index]} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                    <div className={`w-full max-w-8 rounded-t-md ${index === 5 ? "bg-[#ff914d]" : "bg-[#ffe1cb]"}`} style={{ height: `${height}%` }} />
                    <span className="text-[10px] text-[#8a867e]">{weekdays[index]}</span>
                  </div>
                ))}
              </div>
              <div className="mt-6 rounded-xl bg-[#f8f7f4] p-4">
                <p className="text-xs text-[#77746c]">Completion rate</p>
                <div className="mt-2 flex items-end justify-between"><p className="text-2xl font-semibold">96.4%</p><span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700"><ArrowUpRight size={13} /> 2.1%</span></div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#e9e6df]"><div className="h-full w-[96%] rounded-full bg-[#77aa78]" /></div>
              </div>
            </article>
          </section>

          <footer className="mt-6 flex flex-wrap items-center justify-between gap-2 pb-4 text-[11px] text-[#99958c]">
            <span>Plop delivery operations · UI prototype</span>
            <span className="inline-flex items-center gap-1.5"><ArrowDownRight size={13} /> Illustrative sample data only</span>
          </footer>
        </main>
      </div>
    </div>
  );
}
