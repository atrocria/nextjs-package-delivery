import type { Database } from "./database";
import { parcelStatuses, type ParcelStatus } from "../utils/supabase/parcel-types";

type Tables = Database["public"]["Tables"];
export type Parcel = Omit<Tables["parcels"]["Row"], "current_status"> & { current_status: ParcelStatus };
export type CourierHistoryRecord = Parcel & Pick<Tables["deliveries"]["Row"], "assigned_at" | "assignment_status">;
export type ParcelSummary = Pick<Parcel, "parcel_id" | "tracking_number" | "current_status" | "recipient_name" | "pickup_address" | "delivery_address" | "customer_id" | "created_at">;
export type TrackingEvent = Pick<Tables["tracking_history"]["Row"], "tracking_id" | "location" | "remarks" | "created_at"> & { status: ParcelStatus };
export type Courier = Pick<Tables["courier_personnel"]["Row"], "user_id" | "full_name" | "staff_number" | "availability" | "vehicle_type">;

export type RegisterParcelInput = {
  recipientName: string;
  recipientPhone: string;
  pickupAddress: string;
  deliveryAddress: string;
  description: string;
  weight: string;
};

export function parseParcelStatus(value: string): ParcelStatus {
  const status = parcelStatuses.find((item) => item === value);
  if (status) return status;
  throw new Error(`Unknown parcel status: ${value}`);
}

