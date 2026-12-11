import type { CustomerRegistration } from "./account";
import type { ShippingDetails } from "./shipping";

const normalizeAddress = (value: string) => value.trim().replace(/\s+/g, " ").toLowerCase();

export function validateShippingParcel(details: ShippingDetails) {
  parseParcelWeight(details.weight);
  parseMobilePhone(details.recipientPhone, "Recipient phone");
  if (normalizeAddress(details.pickupAddress) === normalizeAddress(details.deliveryAddress)) {
    throw new Error("Pickup and delivery addresses must be different.");
  }
}

export function requiredText(value: unknown, label: string, maxLength = 500): string {
  if (typeof value !== "string" || !value.trim() || value.trim().length > maxLength) {
    throw new Error(`${label} is required and must be at most ${maxLength} characters.`);
  }
  return value.trim();
}

export function parseEmailAddress(value: unknown): string {
  const email = requiredText(value, "Email", 320);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Enter a valid email address.");
  }
  return email;
}

export function parseCustomerRegistration(input: CustomerRegistration): Omit<CustomerRegistration, "confirmPassword"> {
  if (!input || typeof input !== "object") throw new Error("Registration details are required.");
  const email = requiredText(input.email, "Email", 320);
  const fullName = requiredText(input.fullName, "Full name", 100);
  const phone = parseMobilePhone(input.phone);
  const address = requiredText(input.address, "Address", 255);
  if (typeof input.password !== "string" || input.password.length < 8) {
    throw new Error("Your password must contain at least 8 characters.");
  }
  if (!/[a-z]/.test(input.password) || !/[A-Z]/.test(input.password) || !/[0-9]/.test(input.password)) {
    throw new Error("Your password must include an uppercase letter, a lowercase letter, and a digit.");
  }
  if (input.password !== input.confirmPassword) throw new Error("Passwords do not match.");
  return { email, fullName, phone, address, password: input.password };
}

export function optionalText(value: unknown, label: string, maxLength: number): string | undefined {
  if (typeof value !== "string" || value.trim().length > maxLength) {
    throw new Error(`${label} must be at most ${maxLength} characters.`);
  }
  return value.trim() || undefined;
}

export const MAX_PARCEL_WEIGHT_KG = 30;

export function parseMobilePhone(value: unknown, label = "Phone"): string {
  if (typeof value !== "string" || !value.trim()) throw new Error(`${label} is required.`);
  const phone = value.trim();
  if (phone.length > 20 || !/^01[0-9]{9}$/.test(phone)) {
    throw new Error(`${label} must be exactly 11 digits and start with 01.`);
  }
  return phone;
}

export function parseParcelWeight(value: unknown): number {
  const text = requiredText(value, "Weight", 30);
  if (!/^\d{1,6}(?:\.\d{1,2})?$/.test(text)) {
    throw new Error("Weight must have at most 6 whole digits and 2 decimal places.");
  }
  const weight = Number(text);
  if (weight <= 0 || weight > MAX_PARCEL_WEIGHT_KG) {
    throw new Error(`Weight must be greater than 0 kg and at most ${MAX_PARCEL_WEIGHT_KG} kg.`);
  }
  return weight;
}
