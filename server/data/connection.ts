import "server-only";

import { createClient } from "@/utils/supabase/server";

export async function checkConnection() {
  const client = await createClient(false);
  const { data, error } = await client.from("profiles").select("user_id").limit(1);
  if (error) throw new Error(error.message);
  return data.length;
}
