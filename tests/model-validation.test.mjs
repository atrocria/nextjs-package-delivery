import assert from "node:assert/strict";
import test from "node:test";
import { parseParcelWeight, requiredText, optionalText } from "../models/validation.ts";
import { parseSavedDraft, parseShippingDetails, validateShippingPreferences } from "../models/shipping.ts";

test("parcel values respect database bounds", () => {
  assert.equal(parseParcelWeight("0.01"), 0.01);
  assert.equal(parseParcelWeight("999999.99"), 999999.99);
  for (const invalid of ["0", "0.001", "1000000", "NaN", "-1", ""]) {
    assert.throws(() => parseParcelWeight(invalid));
  }
  assert.equal(requiredText("  Example  ", "Recipient", 7), "Example");
  assert.throws(() => requiredText("Example!", "Recipient", 7));
  assert.equal(optionalText("  ", "Description", 255), undefined);
  assert.throws(() => optionalText("x".repeat(256), "Description", 255));
});

test("shipment preferences require a real date and supported choices", () => {
  const preferences = { deliveryDate: "2026-12-01", deliveryTime: "9am-12pm", paymentMethod: "cash" };
  assert.doesNotThrow(() => validateShippingPreferences(preferences));
  assert.throws(() => validateShippingPreferences({ ...preferences, deliveryDate: "2026-02-30" }));
  assert.throws(() => validateShippingPreferences({ ...preferences, deliveryTime: "overnight" }));
  assert.throws(() => validateShippingPreferences({ ...preferences, paymentMethod: "other" }));
});

test("shipment data is checked at the server boundary", () => {
  const details = {
    description: "", weight: "1", recipientName: "Example", recipientPhone: "123",
    pickupAddress: "A", deliveryAddress: "B", deliveryDate: "", deliveryTime: "",
    paymentMethod: "card", mapPins: { from: null, to: { latitude: 3, longitude: 101 } },
  };
  assert.deepEqual(parseShippingDetails(details), details);
  assert.throws(() => parseShippingDetails({ ...details, weight: 1 }));
  assert.throws(() => parseShippingDetails({ ...details, mapPins: { from: { latitude: 100, longitude: 0 }, to: null } }));
  assert.throws(() => parseShippingDetails(null));
  assert.deepEqual(parseSavedDraft({ id: "", currentStep: 1, details }), { id: "", currentStep: 1, details });
  assert.throws(() => parseSavedDraft({ id: "", currentStep: 5, details }));
});
