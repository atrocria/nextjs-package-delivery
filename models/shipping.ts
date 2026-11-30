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

export type SavedDraft = { id: string; currentStep: number; details: ShippingDetails };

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
  if (!isRecord(value) || typeof value.id !== "string" ||
      typeof value.currentStep !== "number" || !Number.isInteger(value.currentStep) ||
      value.currentStep < 0 || value.currentStep > 3) {
    throw new Error("Invalid saved shipment draft.");
  }
  return { id: value.id, currentStep: value.currentStep, details: parseShippingDetails(value.details) };
}
