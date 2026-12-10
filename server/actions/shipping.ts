"use server";

import { calculateDeliveryFee, parseShippingDetails, validateServiceArea, validateShippingPreferences, type ShippingDetails } from "@/models/shipping";
import { actionResult } from "@/server/actions/result";
import { currentSession, requireSession } from "@/server/data/session";
import { hasSupabaseConfig } from "@/utils/supabase/config";
import { optionalText, parseMobilePhone, parseParcelWeight, requiredText, validateShippingParcel } from "@/models/validation";
import { getRole, registerShippingParcelRecord } from "@/server/data/parcels";

const REVIEW_STEP = 2;

function todayInMalaysia() {
  return new Date(Date.now() + 8 * 3_600_000).toISOString().slice(0, 10);
}

// Everything a step must have satisfied before the wizard may advance past it.
function validateStepDetails(details: ShippingDetails, completedStep: number) {
  if (completedStep >= 1) {
    validateShippingParcel(details);
    requiredText(details.description, "Parcel contents", 255);
    requiredText(details.recipientName, "Recipient name", 100);
    validateServiceArea(details);
  }
  if (completedStep >= 2) {
    validateShippingPreferences(details);
    if (details.deliveryDate < todayInMalaysia()) throw new Error("Choose today or a future date.");
  }
}

async function requireCustomer() {
  const { client, user } = await requireSession();
  if (await getRole(client, user.id) !== "CUSTOMER") throw new Error("Only customers can ship parcels.");
  return { client, user };
}

export async function registerShipping(details: ShippingDetails) {
  return actionResult(async () => {
    const { client } = await requireCustomer();
    const input = parseShippingDetails(details);
    validateStepDetails(input, REVIEW_STEP);
    const tracking = await registerShippingParcelRecord(client, {
      p_recipient_name: requiredText(input.recipientName, "Recipient name", 100),
      p_recipient_phone: parseMobilePhone(input.recipientPhone, "Recipient phone"),
      p_pickup_address: requiredText(input.pickupAddress, "Pickup address"),
      p_delivery_address: requiredText(input.deliveryAddress, "Delivery address"),
      p_description: optionalText(input.description, "Description", 255) ?? "",
      p_weight: parseParcelWeight(input.weight),
      p_delivery_date: input.deliveryDate,
      p_delivery_time: input.deliveryTime,
      p_payment_preference: input.paymentMethod,
      p_pickup_latitude: input.mapPins.from!.latitude,
      p_pickup_longitude: input.mapPins.from!.longitude,
      p_delivery_latitude: input.mapPins.to!.latitude,
      p_delivery_longitude: input.mapPins.to!.longitude,
    });
    return tracking;
  });
}

export async function quoteShipping(details: ShippingDetails) {
  return actionResult(async () => {
    await requireCustomer();
    const input = parseShippingDetails(details);
    validateStepDetails(input, REVIEW_STEP);
    return calculateDeliveryFee(input, parseParcelWeight(input.weight));
  });
}

export async function checkShippingSession() {
  return actionResult(async () => {
    if (!hasSupabaseConfig()) return { authenticated: false, isCustomer: false };
    const { client, user } = await currentSession();
    if (!user) return { authenticated: false, isCustomer: false };
    return {
      authenticated: true,
      isCustomer: await getRole(client, user.id) === "CUSTOMER",
    };
  });
}

export async function validateShipping(step: number, details: ShippingDetails) {
  return actionResult(async () => {
    await requireCustomer();
    if (!Number.isInteger(step) || step < 1 || step > REVIEW_STEP) throw new Error("Invalid shipment step.");
    const input = parseShippingDetails(details);
    validateStepDetails(input, step);
  });
}

