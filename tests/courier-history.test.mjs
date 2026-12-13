import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";

function loadCourierData(rpc) {
  const source = readFileSync(new URL("../server/data/courier.ts", import.meta.url), "utf8");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const exports = {};
  const modules = {
    "server-only": {},
    "@/models/parcel": { parseParcelStatus: (status) => status },
  };
  runInNewContext(code, {
    exports,
    require: (name) => {
      if (!(name in modules)) throw new Error(`Unexpected import: ${name}`);
      return modules[name];
    },
  });
  return { getCourierDeliveryHistory: exports.getCourierDeliveryHistory, client: { rpc } };
}

test("courier history includes database-returned completed deliveries", async () => {
  const completedParcel = {
    parcel_id: 42,
    tracking_number: "PLP-20261214-00000042",
    customer_id: "customer",
    recipient_name: "Test Recipient",
    recipient_phone: "01234567890",
    pickup_address: "Pickup address",
    delivery_address: "Delivery address",
    pickup_latitude: null,
    pickup_longitude: null,
    delivery_latitude: null,
    delivery_longitude: null,
    description: null,
    weight: null,
    current_status: "DELIVERED",
    created_at: "2026-12-14T00:00:00Z",
    preferred_delivery_date: null,
    preferred_delivery_time: null,
    payment_preference: null,
    assigned_at: "2026-12-14T01:00:00Z",
    assignment_status: "COMPLETED",
  };
  let calledFunction = "";
  const { getCourierDeliveryHistory, client } = loadCourierData((name) => {
    calledFunction = name;
    return Promise.resolve({ data: [completedParcel], error: null });
  });

  const records = await getCourierDeliveryHistory(client);

  assert.equal(calledFunction, "courier_delivery_history");
  assert.deepEqual(JSON.parse(JSON.stringify(records)), [completedParcel]);
});
