export const parcelStatuses = [
  "REGISTERED",
  "PICKED_UP",
  "IN_TRANSIT",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "RECEIVED",
  "FAILED_DELIVERY",
  "CANCELLED",
] as const;

export type ParcelStatus = (typeof parcelStatuses)[number];
export type AccountRole = "CUSTOMER" | "ADMIN" | "DELIVERY";

export const terminalStatuses: ParcelStatus[] = ["DELIVERED", "RECEIVED", "FAILED_DELIVERY", "CANCELLED"];

export const statusLabels: Record<ParcelStatus, string> = {
  REGISTERED: "Registered",
  PICKED_UP: "Picked up",
  IN_TRANSIT: "In transit",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  RECEIVED: "Received",
  FAILED_DELIVERY: "Delivery failed",
  CANCELLED: "Cancelled",
};

export const courierNextStatus: Partial<Record<ParcelStatus, ParcelStatus>> = {
  REGISTERED: "PICKED_UP",
  PICKED_UP: "IN_TRANSIT",
  IN_TRANSIT: "OUT_FOR_DELIVERY",
  OUT_FOR_DELIVERY: "DELIVERED",
};

export function selectDashboardParcel<T extends { current_status: ParcelStatus }>(parcels: T[]): T | undefined {
  return parcels.find((parcel) => parcel.current_status === "DELIVERED") ?? parcels[0];
}
