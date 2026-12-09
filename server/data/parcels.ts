import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/models/database";
import { parseAccountRole } from "@/models/account";
import { parseParcelStatus } from "@/models/parcel";
import { getCourierDeliveries } from "@/server/data/courier";

type Client = SupabaseClient<Database>;

export async function getRole(client: Client, userId: string) {
  const { data, error } = await client.from("profiles").select("role").eq("user_id", userId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Your account profile was not found.");
  return parseAccountRole(data.role);
}

export async function getDashboard(client: Client, userId: string) {
  const role = await getRole(client, userId);
  if (role === "DELIVERY") {
    const { parcels } = await getCourierDeliveries(client, userId);
    return { role, parcels, profiles: [], couriers: [] };
  }
  const { data, error } = await client.from("parcels")
    .select("parcel_id, tracking_number, current_status, recipient_name, pickup_address, delivery_address, customer_id, created_at")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  const parcels = data.map((parcel) => ({ ...parcel, current_status: parseParcelStatus(parcel.current_status) }));
  if (role !== "ADMIN") return { role, parcels, profiles: [], couriers: [] };

  const [profilesResult, courierResult] = await Promise.all([
    client.from("profiles").select("user_id, full_name, role").order("created_at", { ascending: true }),
    client.from("courier_personnel").select("user_id, full_name, staff_number, availability, vehicle_type").order("full_name"),
  ]);
  if (profilesResult.error) throw new Error(profilesResult.error.message);
  if (courierResult.error) throw new Error(courierResult.error.message);
  return {
    role,
    parcels,
    profiles: profilesResult.data.map((profile) => ({ ...profile, role: parseAccountRole(profile.role) })),
    couriers: courierResult.data,
  };
}

export async function getParcelList(client: Client, userId: string) {
  const role = await getRole(client, userId);
  if (role === "DELIVERY") {
    const { parcels } = await getCourierDeliveries(client, userId);
    return { role, parcels };
  }
  let query = client.from("parcels")
    .select("parcel_id, tracking_number, current_status, recipient_name, pickup_address, delivery_address, customer_id, created_at")
    .order("created_at", { ascending: false });
  if (role === "CUSTOMER") query = query.eq("customer_id", userId);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return { role, parcels: data.map((parcel) => ({ ...parcel, current_status: parseParcelStatus(parcel.current_status) })) };
}

export async function getParcel(client: Client, userId: string, trackingNumber: string) {
  const role = await getRole(client, userId);
  const { data, error } = await client.from("parcels")
    .select("parcel_id, tracking_number, customer_id, recipient_name, recipient_phone, pickup_address, delivery_address, pickup_latitude, pickup_longitude, delivery_latitude, delivery_longitude, description, weight, current_status, created_at, preferred_delivery_date, preferred_delivery_time, payment_preference")
    .eq("tracking_number", trackingNumber.toUpperCase()).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return { role, parcel: null, events: [] };
  const parcel = { ...data, current_status: parseParcelStatus(data.current_status) };
  const history = await client.from("tracking_history")
    .select("tracking_id, status, location, remarks, created_at")
    .eq("parcel_id", parcel.parcel_id).order("created_at", { ascending: true });
  if (history.error) throw new Error(history.error.message);
  return { role, parcel, events: history.data.map((event) => ({ ...event, status: parseParcelStatus(event.status) })) };
}

type Functions = Database["public"]["Functions"];

export async function registerParcelRecord(client: Client, args: Functions["register_parcel"]["Args"]) {
  const { data, error } = await client.rpc("register_parcel", args);
  if (error) throw new Error(error.message);
  if (!data?.[0]?.tracking_number) throw new Error("The parcel was saved but no tracking number was returned.");
  return data[0].tracking_number;
}

export async function registerShippingParcelRecord(client: Client, args: Functions["register_shipping_parcel"]["Args"]) {
  const { data, error } = await client.rpc("register_shipping_parcel", args);
  if (error) throw new Error(error.message);
  if (!data?.[0]?.tracking_number) throw new Error("The parcel was saved but no tracking number was returned.");
  return data[0].tracking_number;
}

export async function assignRoleRecord(client: Client, args: Functions["assign_user_role"]["Args"]) {
  const { error } = await client.rpc("assign_user_role", args);
  if (error) throw new Error(error.message);
}

export async function assignDeliveryRecord(client: Client, args: Functions["assign_parcel_delivery"]["Args"]) {
  const { error } = await client.rpc("assign_parcel_delivery", args);
  if (error) throw new Error(error.message);
}

export async function updateDeliveryRecord(client: Client, args: Functions["record_delivery_status"]["Args"]) {
  const { error } = await client.rpc("record_delivery_status", args);
  if (error) throw new Error(error.message);
}

export async function confirmParcelReceivedRecord(client: Client, trackingNumber: string) {
  const { error } = await client.rpc("confirm_parcel_received", { p_tracking_number: trackingNumber });
  if (error) throw new Error(error.message);
}

export async function cancelCustomerParcelRecord(client: Client, trackingNumber: string) {
  const { error } = await client.rpc("cancel_customer_parcel", { p_tracking_number: trackingNumber });
  if (error) throw new Error(error.message);
}
