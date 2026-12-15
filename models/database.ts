// Typed snapshot of the connected Supabase public tables and functions.
// Check it against generated Supabase types whenever the database schema changes.
export type Database = {
  public: {
    Tables: {
      admins: {
        Row: { user_id: string; full_name: string };
        Insert: { user_id: string; full_name: string };
        Update: { user_id?: string; full_name?: string };
        Relationships: [{ foreignKeyName: "admins_user_id_fkey"; columns: ["user_id"]; isOneToOne: true; referencedRelation: "profiles"; referencedColumns: ["user_id"] }];
      };
      customers: {
        Row: { user_id: string; full_name: string; phone: string | null; address: string | null };
        Insert: { user_id: string; full_name: string; phone?: string | null; address?: string | null };
        Update: { user_id?: string; full_name?: string; phone?: string | null; address?: string | null };
        Relationships: [{ foreignKeyName: "customers_user_id_fkey"; columns: ["user_id"]; isOneToOne: true; referencedRelation: "profiles"; referencedColumns: ["user_id"] }];
      };
      deliveries: {
        Row: { delivery_id: number; parcel_id: number; personnel_id: string; assigned_by: string | null; assignment_status: string; assigned_at: string };
        Insert: { delivery_id?: never; parcel_id: number; personnel_id: string; assigned_by?: string | null; assignment_status?: string; assigned_at?: string };
        Update: { delivery_id?: never; parcel_id?: number; personnel_id?: string; assigned_by?: string | null; assignment_status?: string; assigned_at?: string };
        Relationships: [
          { foreignKeyName: "deliveries_assigned_by_fkey"; columns: ["assigned_by"]; isOneToOne: false; referencedRelation: "admins"; referencedColumns: ["user_id"] },
          { foreignKeyName: "deliveries_parcel_id_fkey"; columns: ["parcel_id"]; isOneToOne: false; referencedRelation: "parcels"; referencedColumns: ["parcel_id"] },
          { foreignKeyName: "deliveries_personnel_id_fkey"; columns: ["personnel_id"]; isOneToOne: false; referencedRelation: "courier_personnel"; referencedColumns: ["user_id"] },
        ];
      };
      profiles: {
        Row: {
          user_id: string;
          role: string;
          account_status: string;
          created_at: string;
          full_name: string | null;
          phone: string | null;
          address: string | null;
        };
        Insert: { user_id: string; role: string; account_status?: string; created_at?: string; full_name?: string | null; phone?: string | null; address?: string | null };
        Update: { user_id?: string; role?: string; account_status?: string; created_at?: string; full_name?: string | null; phone?: string | null; address?: string | null };
        Relationships: [];
      };
      parcels: {
        Row: {
          parcel_id: number;
          tracking_number: string;
          customer_id: string;
          recipient_name: string;
          recipient_phone: string;
          pickup_address: string;
          delivery_address: string;
          pickup_latitude: number | null;
          pickup_longitude: number | null;
          delivery_latitude: number | null;
          delivery_longitude: number | null;
          description: string | null;
          weight: number | null;
          current_status: string;
          created_at: string;
          preferred_delivery_date: string | null;
          preferred_delivery_time: string | null;
          payment_preference: string | null;
        };
        Insert: { parcel_id?: never; tracking_number: string; customer_id: string; recipient_name: string; recipient_phone: string; pickup_address: string; delivery_address: string; pickup_latitude?: number | null; pickup_longitude?: number | null; delivery_latitude?: number | null; delivery_longitude?: number | null; description?: string | null; weight?: number | null; current_status?: string; created_at?: string; preferred_delivery_date?: string | null; preferred_delivery_time?: string | null; payment_preference?: string | null };
        Update: { parcel_id?: never; tracking_number?: string; customer_id?: string; recipient_name?: string; recipient_phone?: string; pickup_address?: string; delivery_address?: string; pickup_latitude?: number | null; pickup_longitude?: number | null; delivery_latitude?: number | null; delivery_longitude?: number | null; description?: string | null; weight?: number | null; current_status?: string; created_at?: string; preferred_delivery_date?: string | null; preferred_delivery_time?: string | null; payment_preference?: string | null };
        Relationships: [{ foreignKeyName: "parcels_customer_id_fkey"; columns: ["customer_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["user_id"] }];
      };
      tracking_history: {
        Row: { tracking_id: number; parcel_id: number; status: string; location: string | null; remarks: string | null; updated_by: string | null; created_at: string };
        Insert: { tracking_id?: never; parcel_id: number; status: string; location?: string | null; remarks?: string | null; updated_by?: string | null; created_at?: string };
        Update: { tracking_id?: never; parcel_id?: number; status?: string; location?: string | null; remarks?: string | null; updated_by?: string | null; created_at?: string };
        Relationships: [
          { foreignKeyName: "tracking_history_parcel_id_fkey"; columns: ["parcel_id"]; isOneToOne: false; referencedRelation: "parcels"; referencedColumns: ["parcel_id"] },
          { foreignKeyName: "tracking_history_updated_by_fkey"; columns: ["updated_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["user_id"] },
        ];
      };
      courier_personnel: {
        Row: { user_id: string; staff_number: string; full_name: string; phone: string | null; employment_status: string; vehicle_type: string | null; vehicle_registration: string | null; availability: string };
        Insert: { user_id: string; staff_number: string; full_name: string; phone?: string | null; employment_status?: string; vehicle_type?: string | null; vehicle_registration?: string | null; availability?: string };
        Update: { user_id?: string; staff_number?: string; full_name?: string; phone?: string | null; employment_status?: string; vehicle_type?: string | null; vehicle_registration?: string | null; availability?: string };
        Relationships: [{ foreignKeyName: "delivery_personnel_user_id_fkey"; columns: ["user_id"]; isOneToOne: true; referencedRelation: "profiles"; referencedColumns: ["user_id"] }];
      };
      payments: {
        Row: {
          payment_id: number;
          receipt_number: string;
          parcel_id: number;
          customer_id: string;
          amount: number;
          method: string;
          reference_number: string | null;
          status: string;
          paid_at: string | null;
          verified_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: { payment_id?: never; receipt_number?: string; parcel_id: number; customer_id: string; amount: number; method: string; reference_number?: string | null; status?: string; paid_at?: string | null; verified_by?: string | null; created_at?: string; updated_at?: string };
        Update: { payment_id?: never; receipt_number?: string; parcel_id?: number; customer_id?: string; amount?: number; method?: string; reference_number?: string | null; status?: string; paid_at?: string | null; verified_by?: string | null; created_at?: string; updated_at?: string };
        Relationships: [
          { foreignKeyName: "payments_parcel_id_fkey"; columns: ["parcel_id"]; isOneToOne: false; referencedRelation: "parcels"; referencedColumns: ["parcel_id"] },
          { foreignKeyName: "payments_customer_id_fkey"; columns: ["customer_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["user_id"] },
          { foreignKeyName: "payments_verified_by_fkey"; columns: ["verified_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["user_id"] },
        ];
      };
      refund_requests: {
        Row: {
          refund_id: number;
          request_number: string;
          payment_id: number;
          parcel_id: number;
          customer_id: string;
          paid_amount: number;
          refund_amount: number;
          parcel_stage: string;
          reason: string;
          status: string;
          decision_remark: string | null;
          processed_by: string | null;
          processed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: { refund_id?: never; request_number?: string; payment_id: number; parcel_id: number; customer_id: string; paid_amount: number; refund_amount: number; parcel_stage: string; reason: string; status?: string; decision_remark?: string | null; processed_by?: string | null; processed_at?: string | null; created_at?: string; updated_at?: string };
        Update: { refund_id?: never; request_number?: string; payment_id?: number; parcel_id?: number; customer_id?: string; paid_amount?: number; refund_amount?: number; parcel_stage?: string; reason?: string; status?: string; decision_remark?: string | null; processed_by?: string | null; processed_at?: string | null; created_at?: string; updated_at?: string };
        Relationships: [
          { foreignKeyName: "refund_requests_payment_id_fkey"; columns: ["payment_id"]; isOneToOne: false; referencedRelation: "payments"; referencedColumns: ["payment_id"] },
          { foreignKeyName: "refund_requests_parcel_id_fkey"; columns: ["parcel_id"]; isOneToOne: false; referencedRelation: "parcels"; referencedColumns: ["parcel_id"] },
          { foreignKeyName: "refund_requests_customer_id_fkey"; columns: ["customer_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["user_id"] },
          { foreignKeyName: "refund_requests_processed_by_fkey"; columns: ["processed_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["user_id"] },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      register_parcel: {
        Args: { p_recipient_name: string; p_recipient_phone: string; p_pickup_address: string; p_delivery_address: string; p_description?: string; p_weight?: number };
        Returns: { parcel_id: number; tracking_number: string }[];
      };
      register_shipping_parcel: {
        Args: { p_recipient_name: string; p_recipient_phone: string; p_pickup_address: string; p_delivery_address: string; p_description: string; p_weight: number; p_delivery_date: string; p_delivery_time: string; p_payment_preference: string; p_pickup_latitude: number; p_pickup_longitude: number; p_delivery_latitude: number; p_delivery_longitude: number };
        Returns: { parcel_id: number; tracking_number: string }[];
      };
      get_public_parcel_tracking: {
        Args: { p_tracking_number: string };
        Returns: unknown;
      };
      assign_user_role: {
        Args: { p_user_id: string; p_role: string; p_staff_number?: string };
        Returns: undefined;
      };
      assign_parcel_delivery: {
        Args: { p_tracking_number: string; p_personnel_id: string };
        Returns: undefined;
      };
      record_delivery_status: {
        Args: { p_tracking_number: string; p_next_status: string; p_location?: string; p_remarks?: string };
        Returns: undefined;
      };
      confirm_parcel_received: {
        Args: { p_tracking_number: string };
        Returns: undefined;
      };
      cancel_customer_parcel: {
        Args: { p_tracking_number: string };
        Returns: undefined;
      };
      current_account_role: { Args: never; Returns: string };
      is_active_administrator: { Args: never; Returns: boolean };
      courier_completed_count: { Args: never; Returns: number };
      courier_delivery_history: {
        Args: never;
        Returns: {
          parcel_id: number;
          tracking_number: string;
          customer_id: string;
          recipient_name: string;
          recipient_phone: string;
          pickup_address: string;
          delivery_address: string;
          pickup_latitude: number | null;
          pickup_longitude: number | null;
          delivery_latitude: number | null;
          delivery_longitude: number | null;
          description: string | null;
          weight: number | null;
          current_status: string;
          created_at: string;
          preferred_delivery_date: string | null;
          preferred_delivery_time: string | null;
          payment_preference: string | null;
          assigned_at: string;
          assignment_status: string;
        }[];
      };
      calculate_delivery_fee: {
        Args: { p_parcel_id: number };
        Returns: { parcel_id: number; weight: number; zone: string; base_charge: number; extra_charge: number; total: number }[];
      };
      create_payment_request: {
        Args: { p_parcel_id: number; p_method: string; p_reference_number?: string };
        Returns: { payment_id: number; receipt_number: string; amount: number; payment_status: string }[];
      };
      verify_payment: {
        Args: { p_receipt_number: string };
        Returns: { receipt_number: string; payment_status: string; paid_at: string }[];
      };
      cancel_unpaid_payment: {
        Args: { p_receipt_number: string };
        Returns: { receipt_number: string; payment_status: string }[];
      };
      submit_refund_request: {
        Args: { p_receipt_number: string; p_reason: string };
        Returns: { request_number: string; paid_amount: number; refund_amount: number; request_status: string }[];
      };
      refund_request_summary: {
        Args: { p_request_number?: string };
        Returns: { request_number: string; receipt_number: string; tracking_number: string; paid_amount: number; refund_amount: number; parcel_stage: string; request_status: string; reason: string; decision_remark: string; created_at: string; processed_at: string }[];
      };
      process_refund_request: {
        Args: { p_request_number: string; p_decision: string; p_remark?: string };
        Returns: { request_number: string; request_status: string; refund_amount: number }[];
      };
      withdraw_refund_request: {
        Args: { p_request_number: string };
        Returns: { request_number: string; request_status: string }[];
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
