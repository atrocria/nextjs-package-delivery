import assert from "node:assert/strict";
import test from "node:test";
import { canFailDelivery, courierDestination, googleDirectionsUrl, parcelMapLocation } from "../utils/courier.ts";

test("navigation targets pickup before collection and delivery afterwards", () => {
  assert.equal(courierDestination("REGISTERED", "Pickup", "Destination"), "Pickup");
  assert.equal(courierDestination("PICKED_UP", "Pickup", "Destination"), "Destination");
  assert.equal(googleDirectionsUrl(""), "");
  const url = new URL(googleDirectionsUrl("1 Main St & 2nd Ave"));
  assert.equal(url.searchParams.get("destination"), "1 Main St & 2nd Ave");
  assert.equal(url.searchParams.get("travelmode"), "driving");
});

test("failure is available only after pickup and before completion", () => {
  for (const status of ["PICKED_UP", "IN_TRANSIT", "OUT_FOR_DELIVERY"]) assert.equal(canFailDelivery(status), true);
  for (const status of ["REGISTERED", "DELIVERED", "RECEIVED", "FAILED_DELIVERY", "CANCELLED"]) assert.equal(canFailDelivery(status), false);
});

test("map locations prefer saved pins and only recognize exact legacy coordinates", () => {
  assert.deepEqual(parcelMapLocation(3.1, 101.7, "3.2, 101.8"), { latitude: 3.1, longitude: 101.7 });
  assert.deepEqual(parcelMapLocation(null, null, " 3.20000, 101.80000 "), { latitude: 3.2, longitude: 101.8 });
  assert.equal(parcelMapLocation(null, null, "12 Main Street"), null);
  assert.equal(parcelMapLocation(null, null, "3.2, 101.8, Main Street"), null);
  assert.equal(parcelMapLocation(null, null, "91, 101"), null);
});
