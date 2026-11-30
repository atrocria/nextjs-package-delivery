"use server";

import { actionResult } from "@/server/actions/result";
import { checkConnection } from "@/server/data/connection";

export async function checkDatabaseConnection() {
  return actionResult(checkConnection);
}
