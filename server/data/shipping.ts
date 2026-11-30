import "server-only";

import { createClient } from "@/utils/supabase/server";
import { parseShippingDetails, type ShippingDetails } from "@/models/shipping";

type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

// This legacy contract is from schema.sql, not the current connected database.
type DraftDatabase = {
  public: {
    Tables: {
      shipping_drafts: {
        Row: { id: string; user_id: string; current_step: number; draft_data: Json; created_at: string; updated_at: string };
        Insert: { id?: string; user_id: string; current_step?: number; draft_data?: Json; created_at?: string; updated_at?: string };
        Update: { id?: string; user_id?: string; current_step?: number; draft_data?: Json; created_at?: string; updated_at?: string };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

export async function getLatestDraft(userId: string) {
  const client = await createClient<DraftDatabase>();
  const { data, error } = await client.from("shipping_drafts").select("id, draft_data, current_step")
    .eq("user_id", userId).lt("current_step", 3).order("updated_at", { ascending: false }).limit(1).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return { id: data.id, currentStep: data.current_step, details: parseShippingDetails(data.draft_data) };
}

export async function saveShippingDraft(userId: string, id: string, step: number, details: ShippingDetails) {
  const client = await createClient<DraftDatabase>();
  const { error } = await client.from("shipping_drafts").upsert(
    { id, user_id: userId, current_step: step, draft_data: details },
    { onConflict: "id" },
  );
  if (error) throw new Error(error.message);
}

export async function updateShippingDraft(userId: string, id: string, step: number, details: ShippingDetails) {
  const client = await createClient<DraftDatabase>();
  const { data, error } = await client.from("shipping_drafts")
    .update({ current_step: step, draft_data: details }).eq("id", id).eq("user_id", userId).select("id").maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("The shipment draft was not found or cannot be updated.");
}
