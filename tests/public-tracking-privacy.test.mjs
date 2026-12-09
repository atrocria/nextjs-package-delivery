import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";

test("public tracking action strips sensitive fields even from an older database function", async () => {
  const source = readFileSync(new URL("../server/actions/parcels.ts", import.meta.url), "utf8");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const exports = {};
  const modules = {
    "@/server/actions/result": { actionResult: async (operation) => ({ ok: true, data: await operation() }) },
    "@/models/validation": { requiredText: (value) => value.trim() },
    "@/server/data/parcels": {},
    "@/server/data/session": {},
    "@/utils/supabase/server": {
      createClient: async () => ({
        rpc: async () => ({
          data: {
            parcel: {
              tracking_number: "TEST-1", recipient_name: "T***", current_status: "REGISTERED",
              created_at: "2026-01-01", preferred_delivery_date: null, preferred_delivery_time: null,
              pickup_area: "Secret pickup", delivery_area: "Secret delivery", weight: 2,
            },
            events: [{ tracking_id: 1, status: "REGISTERED", created_at: "2026-01-01", location: "Secret pickup", remarks: "Secret delivery" }],
          },
          error: null,
        }),
      }),
    },
    "@/models/parcel": { parseParcelStatus: (value) => value },
  };
  runInNewContext(code, { exports, require: (name) => {
    if (!(name in modules)) throw new Error(`Unexpected import: ${name}`);
    return modules[name];
  } });
  const result = await exports.loadPublicParcel("TEST-1");
  const parcel = result.data.parcel;
  assert.deepEqual(Object.keys(parcel).sort(), [
    "created_at", "current_status", "preferred_delivery_date", "preferred_delivery_time", "recipient_name", "tracking_number",
  ]);
  assert.equal(result.data.events[0].location, null);
  assert.equal(result.data.events[0].remarks, null);
});
