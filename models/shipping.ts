export type MapLocation = { latitude: number; longitude: number };
export type ShippingDetails = {
  description: string;
  weight: string;
  recipientName: string;
  recipientPhone: string;
  pickupAddress: string;
  deliveryAddress: string;
  deliveryDate: string;
  deliveryTime: string;
  paymentMethod: string;
  mapPins: { from: MapLocation | null; to: MapLocation | null };
};

export type SavedDraft = { currentStep: number; details: ShippingDetails };

export const SERVICE_AREA = { name: "Klang Valley", minLatitude: 2.6, maxLatitude: 3.8, minLongitude: 101.2, maxLongitude: 102 };

function insideServiceArea(point: MapLocation) {
  return point.latitude >= SERVICE_AREA.minLatitude && point.latitude <= SERVICE_AREA.maxLatitude &&
    point.longitude >= SERVICE_AREA.minLongitude && point.longitude <= SERVICE_AREA.maxLongitude;
}

export function validateServiceArea(details: ShippingDetails) {
  const { from, to } = details.mapPins;
  if (!from || !to) throw new Error("Mark both the pickup and delivery points on the map.");
  if (!insideServiceArea(from) || !insideServiceArea(to)) {
    throw new Error(`Pickup and delivery must both be inside our ${SERVICE_AREA.name} service area.`);
  }
}

function distanceKm(a: MapLocation, b: MapLocation) {
  const rad = (degrees: number) => (degrees * Math.PI) / 180;
  const h = Math.sin(rad(b.latitude - a.latitude) / 2) ** 2 +
    Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(rad(b.longitude - a.longitude) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

// RM 8.00 base + RM 1.50 per kg + RM 0.60 per km between the pins.
export function calculateDeliveryFee(details: ShippingDetails, weightKg: number): number {
  validateServiceArea(details);
  const km = distanceKm(details.mapPins.from!, details.mapPins.to!);
  return Math.round((8 + 1.5 * weightKg + 0.6 * km) * 100) / 100;
}

export function validateShippingPreferences(details: ShippingDetails) {
  const date = details.deliveryDate;
  const parsedDate = new Date(`${date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
    throw new Error("Choose a valid preferred delivery date.");
  }
  if (!["9am-12pm", "12pm-3pm", "3pm-6pm"].includes(details.deliveryTime)) {
    throw new Error("Choose a valid delivery time window.");
  }
  if (!["card", "cash"].includes(details.paymentMethod)) {
    throw new Error("Choose a valid payment preference.");
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function location(value: unknown): MapLocation | null {
  if (value === null) return null;
  if (!isRecord(value) ||
      typeof value.latitude !== "number" || !Number.isFinite(value.latitude) ||
      typeof value.longitude !== "number" || !Number.isFinite(value.longitude) ||
      Math.abs(value.latitude) > 90 || Math.abs(value.longitude) > 180) {
    throw new Error("The shipment contains an invalid map location.");
  }
  return { latitude: value.latitude, longitude: value.longitude };
}

export function parseShippingDetails(value: unknown): ShippingDetails {
  if (!isRecord(value)) throw new Error("Invalid shipment details.");
  const keys = ["description", "weight", "recipientName", "recipientPhone", "pickupAddress", "deliveryAddress", "deliveryDate", "deliveryTime", "paymentMethod"] as const;
  const fields: Record<(typeof keys)[number], string> = {
    description: "", weight: "", recipientName: "", recipientPhone: "", pickupAddress: "",
    deliveryAddress: "", deliveryDate: "", deliveryTime: "", paymentMethod: "",
  };
  for (const key of keys) {
    if (!(key in value) || typeof value[key] !== "string" || value[key].length > 1000) {
      throw new Error(`Invalid shipment field: ${key}.`);
    }
    fields[key] = value[key];
  }
  if (!isRecord(value.mapPins) ||
      !("from" in value.mapPins) || !("to" in value.mapPins)) {
    throw new Error("Invalid shipment map pins.");
  }
  return { ...fields, mapPins: { from: location(value.mapPins.from), to: location(value.mapPins.to) } };
}

export function parseSavedDraft(value: unknown): SavedDraft {
  if (!isRecord(value) || typeof value.currentStep !== "number" || !Number.isInteger(value.currentStep) ||
      value.currentStep < 0 || value.currentStep > 2) {
    throw new Error("Invalid saved shipment draft.");
  }
  return { currentStep: value.currentStep, details: parseShippingDetails(value.details) };
}
