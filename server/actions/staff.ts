"use server";

import { actionResult } from "@/server/actions/result";
import { getRole, assignRoleRecord } from "@/server/data/parcels";
import { getStaffDirectory, updateAdministratorRecord, updateCourierRecord, deleteAccountRecord } from "@/server/data/staff";
import { requireSession } from "@/server/data/session";
import { requiredText, optionalText, parseMobilePhone } from "@/models/validation";
import { createAdminClient } from "@/utils/supabase/admin";
import type { AdministratorUpdate, CourierUpdate } from "@/models/staff";

async function requireAdministrator() {
  const { client, user } = await requireSession();
  const role = await getRole(client, user.id);
  if (role !== "ADMIN") throw new Error("Only administrators can manage staff accounts.");
  const { data: profile, error } = await client.from("profiles")
    .select("account_status").eq("user_id", user.id).maybeSingle();
  if (error) throw new Error(error.message);
  if (profile?.account_status !== "ACTIVE") throw new Error("An active administrator account is required.");
  return { client, user };
}

export async function loadStaffDirectory() {
  return actionResult(async () => {
    const { user } = await requireAdministrator();
    return { ...await getStaffDirectory(createAdminClient()), currentUserId: user.id };
  });
}

export async function addStaffAccount(userId: string, role: string, staffNumber: string) {
  return actionResult(async () => {
    const id = requiredText(userId, "Account", 100);
    if (role !== "ADMIN" && role !== "DELIVERY") throw new Error("Choose a valid staff role.");
    const staff = role === "DELIVERY" ? requiredText(staffNumber, "Staff number", 30) : undefined;
    const { client } = await requireAdministrator();
    await assignRoleRecord(client, {
      p_user_id: id,
      p_role: role,
      ...(staff ? { p_staff_number: staff } : {}),
    });
  });
}

export async function updateAdministrator(input: AdministratorUpdate) {
  return actionResult(async () => {
    if (!input || typeof input !== "object") throw new Error("Administrator details are required.");
    const id = requiredText(input.userId, "Account", 100);
    const email = requiredText(input.email, "Email", 320);
    const fullName = requiredText(input.fullName, "Full name", 100);
    const phone = parseMobilePhone(input.phone);
    const address = requiredText(input.address, "Address", 255);
    await requireAdministrator();
    await updateAdministratorRecord(createAdminClient(), id, { email, full_name: fullName, phone, address });
  });
}

export async function updateCourier(input: CourierUpdate) {
  return actionResult(async () => {
    if (!input || typeof input !== "object") throw new Error("Courier details are required.");
    const id = requiredText(input.userId, "Account", 100);
    const email = requiredText(input.email, "Email", 320);
    const fullName = requiredText(input.fullName, "Full name", 100);
    const phone = parseMobilePhone(input.phone);
    const address = requiredText(input.address, "Address", 255);
    const staffNumber = requiredText(input.staffNumber, "Staff number", 30);
    const vehicleType = optionalText(input.vehicleType, "Vehicle type", 80) ?? null;
    const vehicleRegistration = optionalText(input.vehicleRegistration, "Vehicle registration", 40) ?? null;
    if (input.availability !== "AVAILABLE" && input.availability !== "UNAVAILABLE") {
      throw new Error("Choose a valid courier availability.");
    }
    await requireAdministrator();
    await updateCourierRecord(createAdminClient(), id, {
      email,
      full_name: fullName,
      phone,
      address,
      staff_number: staffNumber,
      vehicle_type: vehicleType,
      vehicle_registration: vehicleRegistration,
      availability: input.availability,
    });
  });
}

export async function deleteManagedAccount(userId: string, confirmation: string, password: string) {
  return actionResult(async () => {
    const id = requiredText(userId, "Account", 100);
    if (confirmation !== "DELETE") throw new Error("Type DELETE to confirm permanent account removal.");
    const { client, user } = await requireAdministrator();
    const deletingSelf = id === user.id;
    if (deletingSelf) {
      if (typeof password !== "string" || !password || password.length > 1024) {
        throw new Error("Enter your password to confirm account removal.");
      }
      if (!user.email) throw new Error("Your administrator account does not have an email address to confirm with.");
      const { error } = await client.auth.signInWithPassword({ email: user.email, password });
      if (error) {
        if (error.code === "invalid_credentials") throw new Error("Password confirmation failed. Please try again.");
        throw new Error(error.message);
      }
    }
    await deleteAccountRecord(createAdminClient(), id);
    if (deletingSelf) {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) throw new Error(`The account was deleted, but the local session could not be cleared: ${error.message}`);
    }
    return { deletedSelf: deletingSelf };
  });
}

export async function deleteOwnCourierAccount(password: string, confirmation: string) {
  return actionResult(async () => {
    if (confirmation !== "DELETE") throw new Error("Type DELETE to confirm permanent account removal.");
    if (typeof password !== "string" || !password || password.length > 1024) {
      throw new Error("Enter your password to confirm account removal.");
    }
    const { client, user } = await requireSession();
    if (await getRole(client, user.id) !== "DELIVERY") throw new Error("Only couriers can use this account removal option.");
    if (!user.email) throw new Error("Your courier account does not have an email address to confirm with.");
    const { error: confirmationError } = await client.auth.signInWithPassword({ email: user.email, password });
    if (confirmationError) {
      if (confirmationError.code === "invalid_credentials") throw new Error("Password confirmation failed. Please try again.");
      throw new Error(confirmationError.message);
    }
    const adminClient = createAdminClient();
    await deleteAccountRecord(adminClient, user.id);
    const { error: signOutError } = await client.auth.signOut({ scope: "local" });
    if (signOutError) throw new Error(`The account was deleted, but the local session could not be cleared: ${signOutError.message}`);
    return { deletedSelf: true };
  });
}
