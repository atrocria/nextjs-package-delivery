export function requiredText(value: unknown, label: string, maxLength = 500): string {
  if (typeof value !== "string" || !value.trim() || value.trim().length > maxLength) {
    throw new Error(`${label} is required and must be at most ${maxLength} characters.`);
  }
  return value.trim();
}

export function optionalText(value: unknown, label: string, maxLength: number): string | undefined {
  if (typeof value !== "string" || value.trim().length > maxLength) {
    throw new Error(`${label} must be at most ${maxLength} characters.`);
  }
  return value.trim() || undefined;
}

export function parseParcelWeight(value: unknown): number {
  const text = requiredText(value, "Weight", 30);
  if (!/^\d{1,6}(?:\.\d{1,2})?$/.test(text)) {
    throw new Error("Weight must have at most 6 whole digits and 2 decimal places.");
  }
  const weight = Number(text);
  if (weight <= 0) throw new Error("Enter a parcel weight greater than zero.");
  return weight;
}
