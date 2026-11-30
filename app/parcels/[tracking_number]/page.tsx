import ParcelRecord from "./ParcelRecord";

export default async function ParcelPage({
  params,
}: {
  params: Promise<{ tracking_number: string }>;
}) {
  const { tracking_number: trackingNumber } = await params;
  return <ParcelRecord trackingNumber={trackingNumber} />;
}
