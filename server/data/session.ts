import "server-only";

import { isAuthSessionMissingError } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/server";

export class AuthenticationRequired extends Error {
  constructor() {
    super("Please sign in to continue.");
  }
}

export class PasswordConfirmationFailed extends Error {
  constructor() {
    super("Password confirmation failed. Please try again.");
  }
}

export async function currentSession() {
  const client = await createClient();
  const { data, error } = await client.auth.getUser();
  if (error && !isAuthSessionMissingError(error)) throw new Error(error.message);
  return { client, user: data.user };
}

export async function requireSession() {
  const session = await currentSession();
  if (!session.user) throw new AuthenticationRequired();
  return { client: session.client, user: session.user };
}
