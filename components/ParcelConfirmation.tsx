import Link from "next/link";

type Props = {
  trackingNumber: string;
  notice?: string;
} & (
  | { kind: "registered"; onShipAnother: () => void }
  | { kind: "cancelled"; onReturnToParcels: () => void }
);

export default function ParcelConfirmation(props: Props) {
  const { kind, trackingNumber, notice } = props;
  const cancelled = kind === "cancelled";

  return (
    <div className="dashboard-background flex min-h-[calc(100vh-var(--navbar-height))] items-center justify-center px-4 py-10">
      <section className="w-full max-w-lg rounded-[24px] border border-[#e7dfd3] bg-white p-8 text-center shadow-sm sm:p-10" role="status" aria-live="polite">
        <div className={`parcel-confirmation-icon ${cancelled ? "parcel-confirmation-icon-cancelled" : "parcel-confirmation-icon-registered"}`} aria-hidden="true">
          {cancelled ? (
            <svg viewBox="0 0 64 64" fill="none">
              <path className="parcel-confirmation-scratch" d="M17 18 L46 46 M15 31 L33 49 M28 14 L49 35" stroke="white" strokeWidth="3" strokeLinecap="round" />
            </svg>
          ) : (
            <svg viewBox="0 0 64 64" fill="none">
              <path className="parcel-confirmation-tick" d="M16 33 L27 44 L49 21" stroke="white" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </div>
        <h1 className="mt-6 text-2xl font-semibold text-[#292923] sm:text-3xl">
          {cancelled ? `Your parcel ${trackingNumber} is cancelled` : "Your parcel is in our radar!"}
        </h1>
        <p className="mt-3 text-sm text-[#77746c]">
          {cancelled ? "Refund will be issued within 48 hours." : `Tracking number: ${trackingNumber}`}
        </p>
        {notice && <p className="mt-4 text-sm text-red-700" role="alert">{notice}</p>}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link className="rounded-xl bg-[#292923] px-5 py-3 text-sm font-semibold text-white hover:bg-[#45443c]" href={`/parcels/${encodeURIComponent(trackingNumber)}`}>View parcel</Link>
          {props.kind === "registered" ? (
            <button type="button" className="rounded-xl border border-[#c6cbcd] px-5 py-3 text-sm font-semibold text-[#292923] hover:bg-[#f7f5f0]" onClick={props.onShipAnother}>Ship another parcel</button>
          ) : (
            <button type="button" className="rounded-xl border border-[#c6cbcd] px-5 py-3 text-sm font-semibold text-[#292923] hover:bg-[#f7f5f0]" onClick={props.onReturnToParcels}>All parcels</button>
          )}
        </div>
      </section>
    </div>
  );
}
