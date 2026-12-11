import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/models/database";
import { parseParcelStatus, type CourierHistoryRecord } from "@/models/parcel";

type Client = SupabaseClient<Database>;

export async function requireCourier(client: Client, userId: string) {
  const [profile, courier] = await Promise.all([
    client.from("profiles").select("role, account_status").eq("user_id", userId).maybeSingle(),
    client.from("courier_personnel").select("staff_number, full_name, employment_status, vehicle_type, vehicle_registration, availability").eq("user_id", userId).maybeSingle(),
  ]);
  if (profile.error) throw new Error(profile.error.message);
  if (courier.error) throw new Error(courier.error.message);
  if (profile.data?.role !== "DELIVERY" || profile.data.account_status !== "ACTIVE" || courier.data?.employment_status !== "ACTIVE") {
    throw new Error("An active courier account is required.");
  }
  if (courier.data.availability !== "AVAILABLE" && courier.data.availability !== "UNAVAILABLE") {
    throw new Error("Unknown courier availability.");
  }
  return { ...courier.data, availability: courier.data.availability };
}

export async function getCourierDeliveries(client: Client, userId: string) {
  const courier = await requireCourier(client, userId);
  const { data: assignments, error: assignmentError } = await client.from("deliveries")
    .select("parcel_id").eq("personnel_id", userId).in("assignment_status", ["ASSIGNED", "ACCEPTED"]);
  if (assignmentError) throw new Error(assignmentError.message);
  const ids = assignments.map((assignment) => assignment.parcel_id);
  const [parcels, completed] = await Promise.all([
    ids.length
      ? client.from("parcels").select("*").in("parcel_id", ids).order("created_at", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
    client.rpc("courier_completed_count"),
  ]);
  if (parcels.error) throw new Error(parcels.error.message);
  if (completed.error) throw new Error(completed.error.message);
  return {
    courier,
    completed: completed.data,
    parcels: parcels.data.map((parcel) => ({ ...parcel, current_status: parseParcelStatus(parcel.current_status) })),
  };
}

export async function getCourierDeliveryHistory(client: Client, userId: string): Promise<CourierHistoryRecord[]> {
  await requireCourier(client, userId);
  const { data: assignments, error: assignmentError } = await client.from("deliveries")
    .select("parcel_id, assigned_at, assignment_status")
    .eq("personnel_id", userId)
    .order("assigned_at", { ascending: false });
  if (assignmentError) throw new Error(assignmentError.message);
  if (assignments.length === 0) return [];

  const { data: parcels, error: parcelError } = await client.from("parcels")
    .select("*")
    .in("parcel_id", assignments.map((assignment) => assignment.parcel_id));
  if (parcelError) throw new Error(parcelError.message);

  const parcelsById = new Map(parcels.map((parcel) => [parcel.parcel_id, parcel]));
  return assignments.flatMap((assignment) => {
    const parcel = parcelsById.get(assignment.parcel_id);
    return parcel
      ? [{
          ...parcel,
          current_status: parseParcelStatus(parcel.current_status),
          assigned_at: assignment.assigned_at,
          assignment_status: assignment.assignment_status,
        }]
      : [];
  });
}

export async function updateCourierDetails(
  client: Client, userId: string,
  changes: { vehicle_type?: string | null; vehicle_registration?: string | null; availability?: "AVAILABLE" | "UNAVAILABLE" },
) {
  await requireCourier(client, userId);
  const { data, error } = await client.from("courier_personnel").update(changes)
    .eq("user_id", userId).select("vehicle_type, vehicle_registration, availability").single();
  if (error) throw new Error(error.message);
  return data;
}
