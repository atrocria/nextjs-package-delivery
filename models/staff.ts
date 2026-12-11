import type { AccountRole, ParcelStatus } from "@/utils/supabase/parcel-types";

export type ManagedProfile = {
  user_id: string;
  role: AccountRole;
  account_status: string;
  created_at: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
};

export type AdministratorRecord = Omit<ManagedProfile, "role" | "full_name"> & {
  role: "ADMIN";
  full_name: string;
};

export type CustomerRecord = Omit<ManagedProfile, "role"> & {
  role: "CUSTOMER";
};

export type CourierAssignment = {
  delivery_id: number;
  tracking_number: string;
  current_status: ParcelStatus;
  assigned_at: string;
};

export type CourierRecord = Omit<ManagedProfile, "role" | "full_name"> & {
  role: "DELIVERY";
  full_name: string;
  staff_number: string;
  employment_status: string;
  vehicle_type: string | null;
  vehicle_registration: string | null;
  availability: string;
  assignments: CourierAssignment[];
};

export type StaffDirectory = {
  currentUserId?: string;
  administrators: AdministratorRecord[];
  couriers: CourierRecord[];
  customers: CustomerRecord[];
};

export type AdministratorUpdate = {
  userId: string;
  email: string;
  fullName: string;
  phone: string;
  address: string;
};

export type CourierUpdate = AdministratorUpdate & {
  staffNumber: string;
  vehicleType: string;
  vehicleRegistration: string;
  availability: "AVAILABLE" | "UNAVAILABLE";
};
