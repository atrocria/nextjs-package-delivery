"use server";

import { actionResult } from "@/server/actions/result";
import { optionalText } from "@/models/validation";
import { getCourierDeliveries, getCourierDeliveryHistory, requireCourier, updateCourierDetails } from "@/server/data/courier";
import { requireSession } from "@/server/data/session";

export async function loadCourierWorkspace() {
  return actionResult(async () => {
    const { client, user } = await requireSession();
    return getCourierDeliveries(client, user.id);
  });
}

export async function loadCourierDeliveryHistory() {
  return actionResult(async () => {
    const { client, user } = await requireSession();
    return getCourierDeliveryHistory(client, user.id);
  });
}

export async function loadCourierSettings() {
  return actionResult(async () => {
    const { client, user } = await requireSession();
    return requireCourier(client, user.id);
  });
}

export async function saveCourierVehicle(vehicleType: string, registration: string) {
  return actionResult(async () => {
    const vehicle = optionalText(vehicleType, "Vehicle type", 80);
    const plate = optionalText(registration, "Vehicle registration", 40);
    const { client, user } = await requireSession();
    return updateCourierDetails(client, user.id, { vehicle_type: vehicle ?? null, vehicle_registration: plate ?? null });
  });
}

export async function saveCourierAvailability(availability: string) {
  return actionResult(async () => {
    if (availability !== "AVAILABLE" && availability !== "UNAVAILABLE") throw new Error("Choose a valid availability.");
    const { client, user } = await requireSession();
    return updateCourierDetails(client, user.id, { availability });
  });
}
