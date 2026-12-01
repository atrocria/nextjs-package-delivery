import "server-only";

import { createClient } from "@/utils/supabase/server";

export async function checkConnection() {
  const client = await createClient(false);
  const { data: claimsData, error: claimsError } = await client.auth.getClaims();

  if (claimsError) {
    throw new Error(`Supabase Auth connection failed: ${claimsError.message}`);
  }

  const { data, error } = await client.from("profiles").select("user_id").limit(1);

  if (error?.code === "42501" && !claimsData?.claims) {
    return {
      authenticated: false,
      records: null,
    };
  }

  if (error) {
    throw new Error(`Supabase database connection failed: ${error.message}`);
  }

  return {
    authenticated: Boolean(claimsData?.claims),
    records: data.length,
  };
}
