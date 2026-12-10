import assert from "node:assert/strict";
import test from "node:test";
import { parseCustomerRegistration, parseParcelWeight, requiredText, optionalText, validateShippingParcel } from "../models/validation.ts";
import { parseSavedDraft, parseShippingDetails, validateShippingPreferences } from "../models/shipping.ts";
import { selectDashboardParcel } from "../utils/supabase/parcel-types.ts";

test("dashboard prioritizes the newest unconfirmed delivery and otherwise shows the latest parcel", () => {
  const latest = { current_status: "IN_TRANSIT", id: 1 };
  const delivered = { current_status: "DELIVERED", id: 2 };
  const olderDelivered = { current_status: "DELIVERED", id: 3 };
  const received = { current_status: "RECEIVED", id: 4 };
  assert.equal(selectDashboardParcel([latest, delivered, olderDelivered]), delivered);
  assert.equal(selectDashboardParcel([latest, received]), latest);
  assert.equal(selectDashboardParcel([received]), received);
  assert.equal(selectDashboardParcel([]), undefined);
});

test("registration validates passwords, phone and address at the signup boundary", () => {
  const registration = {
    fullName: "Example", email: "example@example.com", password: "Abcdefg1",
    confirmPassword: "Abcdefg1", phone: "01234567890", address: "x".repeat(255),
  };
  assert.deepEqual(parseCustomerRegistration(registration), {
    fullName: registration.fullName, email: registration.email, password: registration.password,
    phone: registration.phone, address: registration.address,
  });
  for (const password of ["Abcdef1", "abcdefg1", "ABCDEFG1", "Abcdefgh", "12345678"]) {
    assert.throws(() => parseCustomerRegistration({ ...registration, password, confirmPassword: password }));
  }
  assert.throws(() => parseCustomerRegistration({ ...registration, confirmPassword: "Abcdefg2" }), /Passwords do not match/);
  assert.throws(() => parseCustomerRegistration({ ...registration, confirmPassword: undefined }), /Passwords do not match/);
  for (const phone of ["0123456789", "012345678901", "02234567890", "0123456789a", "+6012345678"]) {
    assert.throws(() => parseCustomerRegistration({ ...registration, phone }));
  }
  assert.throws(() => parseCustomerRegistration({ ...registration, address: "x".repeat(256) }));
});

test("parcel values respect database bounds", () => {
  assert.equal(parseParcelWeight("0.01"), 0.01);
  assert.equal(parseParcelWeight("30"), 30);
  for (const invalid of ["0", "0.001", "1000000", "NaN", "-1", "", "30.01"]) {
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
  assert.deepEqual(parseSavedDraft({ currentStep: 1, details }), { currentStep: 1, details });
  assert.deepEqual(parseSavedDraft({ id: "legacy-id", currentStep: 1, details }), { currentStep: 1, details });
  assert.throws(() => parseSavedDraft({ currentStep: 3, details }));
});

test("shipping parcel validation rejects bad phone and identical addresses", () => {
  const base = { weight: "2", recipientPhone: "01234567890", pickupAddress: "1 Main St", deliveryAddress: "2 Main St" };
  assert.doesNotThrow(() => validateShippingParcel(base));
  assert.throws(() => validateShippingParcel({ ...base, recipientPhone: "0223456789" }), /01/);
  assert.throws(() => validateShippingParcel({ ...base, deliveryAddress: " 1  main st " }), /different/);
});
