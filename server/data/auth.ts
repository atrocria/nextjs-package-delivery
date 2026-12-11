import "server-only";

import { createClient } from "@/utils/supabase/server";
import { parseAccountRole, type AccountCredentials, type CurrentAccount, type CustomerRegistration, type ProfileContactUpdate } from "@/models/account";
import { currentSession, PasswordConfirmationFailed, requireSession } from "@/server/data/session";

export async function getCurrentAccount(): Promise<CurrentAccount | null> {
  const { client, user } = await currentSession();
  if (!user) return null;

  const { data: profile, error } = await client.from("profiles")
    .select("user_id, role, account_status, created_at, full_name, phone, address")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!profile) throw new Error("Your account profile was not found.");
  return { email: user.email ?? null, pendingEmail: user.new_email || null, profile: { ...profile, role: parseAccountRole(profile.role) } };
}

export async function signInUser(credentials: AccountCredentials) {
  const client = await createClient();
  const { error } = await client.auth.signInWithPassword(credentials);
  if (error?.code === "invalid_credentials") {
    throw new Error("Invalid email or password. Please try again.");
  }
  if (error) throw new Error(error.message);
}

export async function signUpUser(input: Omit<CustomerRegistration, "confirmPassword">) {
  const client = await createClient();
  const { data, error } = await client.auth.signUp({
    email: input.email,
    password: input.password,
    options: { data: { full_name: input.fullName, phone: input.phone, address: input.address } },
  });
  if (error) throw new Error(error.message);
  return { signedIn: Boolean(data.session) };
}

export async function signOutUser() {
  const client = await createClient();
  const { error } = await client.auth.signOut();
  if (error) throw new Error(error.message);
}

export async function updateProfileContact(input: ProfileContactUpdate) {
  const { client, user } = await requireSession();
  if (!user.email) throw new Error("Your account does not have an email address to confirm with.");

  const { error: confirmationError } = await client.auth.signInWithPassword({
    email: user.email,
    password: input.password,
  });
  if (confirmationError) {
    if (confirmationError.code === "invalid_credentials") throw new PasswordConfirmationFailed();
    throw new Error(confirmationError.message);
  }

  const { data, error } = await client
    .from("profiles")
    .update({ phone: input.phone, address: input.address })
    .eq("user_id", user.id)
    .select("phone, address")
    .single();
  if (error) throw new Error(error.message);

  let email = user.email;
  let pendingEmail = user.new_email || null;
  if (input.email.toLowerCase() !== user.email.toLowerCase()
      && input.email.toLowerCase() !== pendingEmail?.toLowerCase()) {
    const { data: updated, error: emailError } = await client.auth.updateUser({ email: input.email });
    if (emailError) throw new Error(`Phone and address were saved, but the email change failed: ${emailError.message}`);
    email = updated.user.email ?? email;
    pendingEmail = updated.user.new_email || null;
  }
  return { ...data, email, pendingEmail };
}
