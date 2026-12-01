"use server";

import { parseShippingDetails, validateShippingPreferences, type ShippingDetails } from "@/models/shipping";
import { actionResult } from "@/server/actions/result";
import { getLatestDraft, saveShippingDraft, updateShippingDraft } from "@/server/data/shipping";
import { currentSession, requireSession } from "@/server/data/session";
import { hasSupabaseConfig } from "@/utils/supabase/config";
import { optionalText, parseParcelWeight, requiredText } from "@/models/validation";
import { getRole, registerShippingParcelRecord } from "@/server/data/parcels";

export async function registerShipping(details: ShippingDetails) {
  return actionResult(async () => {
    const input = parseShippingDetails(details);
    validateShippingPreferences(input);
    const { client, user } = await requireSession();
    if (await getRole(client, user.id) !== "CUSTOMER") throw new Error("Only customers can register parcels.");
    return registerShippingParcelRecord(client, {
      p_recipient_name: requiredText(input.recipientName, "Recipient name", 100),
      p_recipient_phone: requiredText(input.recipientPhone, "Recipient phone", 20),
      p_pickup_address: requiredText(input.pickupAddress, "Pickup address"),
      p_delivery_address: requiredText(input.deliveryAddress, "Delivery address"),
      p_description: optionalText(input.description, "Description", 255) ?? "",
      p_weight: parseParcelWeight(input.weight),
      p_delivery_date: input.deliveryDate,
      p_delivery_time: input.deliveryTime,
      p_payment_preference: input.paymentMethod,
    });
  });
}

function validId(id: string) {
  if (typeof id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    throw new Error("Invalid shipment draft ID.");
  }
  return id;
}

function validStep(step: number) {
  if (!Number.isInteger(step) || step < 0 || step > 3) throw new Error("Invalid shipment step.");
  return step;
}

export async function loadShippingDraft() {
  return actionResult(async () => {
    if (!hasSupabaseConfig()) return null;
    const { user } = await currentSession();
    return user ? getLatestDraft(user.id) : null;
  });
}

export async function saveShipping(id: string, step: number, details: ShippingDetails) {
  return actionResult(async () => {
    const draftId = validId(id);
    const currentStep = validStep(step);
    const input = parseShippingDetails(details);
    const { user } = await requireSession();
    await saveShippingDraft(user.id, draftId, currentStep, input);
  });
}

export async function updateShipping(id: string, step: number, details: ShippingDetails) {
  return actionResult(async () => {
    const draftId = validId(id);
    const currentStep = validStep(step);
    const input = parseShippingDetails(details);
    const { user } = await requireSession();
    await updateShippingDraft(user.id, draftId, currentStep, input);
  });
}
