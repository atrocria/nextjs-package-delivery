import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/models/database";
import type { AdministratorRecord, CourierAssignment, CourierRecord, CustomerRecord, ManagedProfile, StaffDirectory } from "@/models/staff";
import { parseAccountRole } from "@/models/account";
import { parseParcelStatus } from "@/models/parcel";

type Client = SupabaseClient<Database>;

export async function getStaffDirectory(client: Client): Promise<StaffDirectory> {
  const [profiles, administrators, couriers, activeAssignments] = await Promise.all([
    client.from("profiles")
      .select("user_id, role, account_status, created_at, full_name, phone, address")
      .in("role", ["ADMIN", "DELIVERY", "CUSTOMER"])
      .order("created_at", { ascending: true }),
    client.from("admins").select("user_id, full_name"),
    client.from("courier_personnel")
      .select("user_id, full_name, staff_number, employment_status, vehicle_type, vehicle_registration, availability"),
    client.from("deliveries")
      .select("delivery_id, personnel_id, parcel_id, assigned_at")
      .in("assignment_status", ["ASSIGNED", "ACCEPTED"])
      .order("assigned_at", { ascending: false }),
  ]);
  if (profiles.error) throw new Error(profiles.error.message);
  if (administrators.error) throw new Error(administrators.error.message);
  if (couriers.error) throw new Error(couriers.error.message);
  if (activeAssignments.error) throw new Error(activeAssignments.error.message);

  const assignedParcelIds = [...new Set(activeAssignments.data.map((assignment) => assignment.parcel_id))];
  let assignedParcels: { parcel_id: number; tracking_number: string; current_status: string }[] = [];
  if (assignedParcelIds.length > 0) {
    const { data, error } = await client.from("parcels")
      .select("parcel_id, tracking_number, current_status")
      .in("parcel_id", assignedParcelIds);
    if (error) throw new Error(error.message);
    assignedParcels = data;
  }
  const parcelsById = new Map(assignedParcels.map((parcel) => [parcel.parcel_id, parcel]));
  const assignmentsByCourier = new Map<string, CourierAssignment[]>();
  for (const assignment of activeAssignments.data) {
    const parcel = parcelsById.get(assignment.parcel_id);
    if (!parcel) throw new Error(`Parcel ${assignment.parcel_id} for an active courier assignment was not found.`);
    const courierAssignments = assignmentsByCourier.get(assignment.personnel_id) ?? [];
    courierAssignments.push({
      delivery_id: assignment.delivery_id,
      tracking_number: parcel.tracking_number,
      current_status: parseParcelStatus(parcel.current_status),
      assigned_at: assignment.assigned_at,
    });
    assignmentsByCourier.set(assignment.personnel_id, courierAssignments);
  }

  const emails = new Map<string, string | null>();
  const perPage = 1000;
  for (let page = 1; ; page += 1) {
    const { data, error } = await client.auth.admin.listUsers({ page, perPage });
    if (error) throw new Error(error.message);
    for (const user of data.users) emails.set(user.id, user.email ?? null);
    if (data.users.length < perPage) break;
  }

  const profilesById = new Map<string, ManagedProfile>();
  for (const profile of profiles.data) {
    profilesById.set(profile.user_id, {
      ...profile,
      role: parseAccountRole(profile.role),
      email: emails.get(profile.user_id) ?? null,
    });
  }
  const adminNames = new Map(administrators.data.map((record) => [record.user_id, record.full_name]));
  const courierById = new Map<string, (typeof couriers.data)[number]>();
  for (const courier of couriers.data) courierById.set(courier.user_id, courier);

  const administratorRecords = [...profilesById.values()]
    .filter((profile) => profile.role === "ADMIN")
    .map((profile): AdministratorRecord => ({
      ...profile,
      role: "ADMIN",
      full_name: adminNames.get(profile.user_id) || profile.full_name || "",
    }));

  const courierRecords = [...profilesById.values()]
    .filter((profile) => profile.role === "DELIVERY")
    .map((profile): CourierRecord => {
      const courier = courierById.get(profile.user_id);
      if (!courier) throw new Error(`Courier personnel record is missing for account ${profile.user_id}.`);
      return {
        ...profile,
        ...courier,
        role: "DELIVERY",
        email: profile.email,
        assignments: assignmentsByCourier.get(profile.user_id) ?? [],
      };
    });
  const customerRecords = [...profilesById.values()]
    .filter((profile) => profile.role === "CUSTOMER")
    .map((profile): CustomerRecord => ({ ...profile, role: "CUSTOMER" }));

  return {
    administrators: administratorRecords,
    couriers: courierRecords,
    customers: customerRecords,
  };
}

export async function updateAdministratorRecord(
  client: Client,
  userId: string,
  changes: { email: string; full_name: string; phone: string; address: string },
) {
  const { data: target, error: targetError } = await client.from("profiles")
    .select("role").eq("user_id", userId).maybeSingle();
  if (targetError) throw new Error(targetError.message);
  if (target?.role !== "ADMIN") throw new Error("The selected account is not an administrator.");

  const { error: profileError } = await client.from("profiles")
    .update({ full_name: changes.full_name, phone: changes.phone, address: changes.address })
    .eq("user_id", userId);
  if (profileError) throw new Error(profileError.message);

  const { error: administratorError } = await client.from("admins")
    .update({ full_name: changes.full_name }).eq("user_id", userId);
  if (administratorError) {
    throw new Error(`Profile details were saved, but the administrator record could not be updated: ${administratorError.message}`);
  }

  const { data: authUser, error: authLookupError } = await client.auth.admin.getUserById(userId);
  if (authLookupError) throw new Error(`Profile details were saved, but the administrator email could not be checked: ${authLookupError.message}`);
  if (authUser.user.email?.toLowerCase() !== changes.email.toLowerCase()) {
    const { error: emailError } = await client.auth.admin.updateUserById(userId, { email: changes.email });
    if (emailError) throw new Error(`Profile details were saved, but the administrator email could not be updated: ${emailError.message}`);
  }
}

export async function updateCourierRecord(
  client: Client,
  userId: string,
  changes: {
    email: string;
    full_name: string;
    phone: string;
    address: string;
    staff_number: string;
    vehicle_type: string | null;
    vehicle_registration: string | null;
    availability: "AVAILABLE" | "UNAVAILABLE";
  },
) {
  const { data: target, error: targetError } = await client.from("profiles")
    .select("role").eq("user_id", userId).maybeSingle();
  if (targetError) throw new Error(targetError.message);
  if (target?.role !== "DELIVERY") throw new Error("The selected account is not a courier.");

  const { error: profileError } = await client.from("profiles")
    .update({ full_name: changes.full_name, phone: changes.phone, address: changes.address })
    .eq("user_id", userId);
  if (profileError) throw new Error(profileError.message);

  const { error: courierError } = await client.from("courier_personnel").update({
    full_name: changes.full_name,
    phone: changes.phone,
    staff_number: changes.staff_number,
    vehicle_type: changes.vehicle_type,
    vehicle_registration: changes.vehicle_registration,
    availability: changes.availability,
  }).eq("user_id", userId);
  if (courierError) {
    throw new Error(`Profile details were saved, but the courier record could not be updated: ${courierError.message}`);
  }

  const { data: authUser, error: authLookupError } = await client.auth.admin.getUserById(userId);
  if (authLookupError) throw new Error(`Courier details were saved, but the account email could not be checked: ${authLookupError.message}`);
  if (authUser.user.email?.toLowerCase() !== changes.email.toLowerCase()) {
    const { error: emailError } = await client.auth.admin.updateUserById(userId, { email: changes.email });
    if (emailError) throw new Error(`Courier details were saved, but the account email could not be updated: ${emailError.message}`);
  }
}

export async function deleteAccountRecord(client: Client, userId: string) {
  const { data: target, error: targetError } = await client.from("profiles")
    .select("role, account_status").eq("user_id", userId).maybeSingle();
  if (targetError) throw new Error(targetError.message);
  if (!target) throw new Error("The selected account no longer exists.");

  if (target.role === "ADMIN" && target.account_status === "ACTIVE") {
    const { count, error } = await client.from("profiles")
      .select("user_id", { count: "exact", head: true })
      .eq("role", "ADMIN").eq("account_status", "ACTIVE");
    if (error) throw new Error(error.message);
    if (count === null) throw new Error("Unable to verify the active administrator count; account deletion was cancelled.");
    if (count <= 1) throw new Error("The last active administrator cannot be deleted.");
  }

  const [parcels, courierAssignments, administratorAssignments, trackingEvents] = await Promise.all([
    client.from("parcels").select("parcel_id", { count: "exact", head: true }).eq("customer_id", userId),
    client.from("deliveries").select("delivery_id", { count: "exact", head: true }).eq("personnel_id", userId),
    client.from("deliveries").select("delivery_id", { count: "exact", head: true }).eq("assigned_by", userId),
    client.from("tracking_history").select("tracking_id", { count: "exact", head: true }).eq("updated_by", userId),
  ]);
  if (parcels.error) throw new Error(parcels.error.message);
  if (courierAssignments.error) throw new Error(courierAssignments.error.message);
  if (administratorAssignments.error) throw new Error(administratorAssignments.error.message);
  if (trackingEvents.error) throw new Error(trackingEvents.error.message);
  if (
    parcels.count === null ||
    courierAssignments.count === null ||
    administratorAssignments.count === null ||
    trackingEvents.count === null
  ) {
    throw new Error("Unable to verify linked account history; account deletion was cancelled.");
  }
  if (parcels.count > 0) {
    throw new Error("This account owns parcel records. It cannot be permanently deleted without removing that history.");
  }
  if (courierAssignments.count > 0 || administratorAssignments.count > 0 || trackingEvents.count > 0) {
    throw new Error("This account is linked to delivery or tracking history. It cannot be permanently deleted without removing that history.");
  }

  const { error } = await client.auth.admin.deleteUser(userId);
  if (error) {
    if (error.message.toLowerCase().includes("database error")) {
      throw new Error("This account is linked to parcel or delivery records and cannot be permanently deleted without removing that history.");
    }
    throw new Error(error.message);
  }
}
