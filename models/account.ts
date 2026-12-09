import type { Database } from "./database";
import type { AccountRole } from "../utils/supabase/parcel-types";

type Tables = Database["public"]["Tables"];

export type Customer = Tables["customers"]["Row"];
export type AccountProfile = Omit<Tables["profiles"]["Row"], "role"> & { role: AccountRole };
export type ProfileSummary = Pick<AccountProfile, "user_id" | "full_name" | "role">;
export type CurrentAccount = {
  email: string | null;
  pendingEmail: string | null;
  profile: AccountProfile;
};

export type AccountCredentials = {
  email: string;
  password: string;
};

export type ProfileContactUpdate = {
  email: string;
  phone: string;
  address: string;
  password: string;
};

export type CustomerRegistration = AccountCredentials & {
  fullName: string;
  confirmPassword: string;
  phone: string;
  address: string;
};

export function parseAccountRole(value: string): AccountRole {
  if (value === "CUSTOMER" || value === "ADMIN" || value === "DELIVERY") return value;
  throw new Error(`Unknown account role: ${value}`);
}
