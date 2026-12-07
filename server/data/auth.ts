import "server-only";

import { createClient } from "@/utils/supabase/server";
import { parseAccountRole, type AccountCredentials, type CurrentAccount, type CustomerRegistration } from "@/models/account";
import { currentSession, requireSession } from "@/server/data/session";

export async function getCurrentAccount(): Promise<CurrentAccount | null> {
  const { client, user } = await currentSession();
  if (!user) return null;

  const { data: profile, error } = await client.from("profiles")
    .select("user_id, role, account_status, created_at, full_name, phone, address")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!profile) throw new Error("Your account profile was not found.");
  return { email: user.email ?? null, profile: { ...profile, role: parseAccountRole(profile.role) } };
}

export async function signInUser(credentials: AccountCredentials) {
  const client = await createClient();
  const { error } = await client.auth.signInWithPassword(credentials);
  if (error) throw new Error(error.message);
}

export async function signUpUser(input: CustomerRegistration) {
  const client = await createClient();
  const { error } = await client.auth.signUp({
    email: input.email,
    password: input.password,
    options: { data: { full_name: input.fullName, phone: input.phone, address: input.address } },
  });
  if (error) throw new Error(error.message);
}

export async function signOutUser() {
  const client = await createClient();
  const { error } = await client.auth.signOut();
  if (error) throw new Error(error.message);
}

export async function updateProfileContact(input: { phone: string; address: string; password: string }) {
  const { client, user } = await requireSession();
  if (!user.email) throw new Error("Your account does not have an email address to confirm with.");

  const { error: confirmationError } = await client.auth.signInWithPassword({
    email: user.email,
    password: input.password,
  });
  if (confirmationError) throw new Error("Password confirmation failed. Please try again.");

  const { data, error } = await client
    .from("profiles")
    .update({ phone: input.phone, address: input.address })
    .eq("user_id", user.id)
    .select("phone, address")
    .single();
  if (error) throw new Error(error.message);
  return data;
}
