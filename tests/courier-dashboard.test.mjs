import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";

test("admin dashboard loads courier vehicle types alongside account names", async () => {
  const selections = [];
  const client = {
    from(table) {
      return {
        select(columns) {
          selections.push([table, columns]);
          if (table === "profiles" && columns === "role") {
            return { eq: () => ({ maybeSingle: async () => ({ data: { role: "ADMIN" }, error: null }) }) };
          }
          const rows = table === "parcels" ? [] : table === "profiles"
            ? [{ user_id: "courier", full_name: "Account name", role: "DELIVERY" }]
            : [{ user_id: "courier", full_name: "Old name", staff_number: "STAFF", availability: "AVAILABLE", vehicle_type: "Bicycle" }];
          return { order: async () => ({ data: rows, error: null }) };
        },
      };
    },
  };
  const source = readFileSync(new URL("../server/data/parcels.ts", import.meta.url), "utf8");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const exports = {};
  const modules = {
    "server-only": {},
    "@/models/account": { parseAccountRole: (role) => role },
    "@/models/parcel": { parseParcelStatus: (status) => status },
    "@/server/data/courier": {},
  };
  runInNewContext(code, { exports, require: (name) => {
    if (!(name in modules)) throw new Error(`Unexpected import: ${name}`);
    return modules[name];
  } });
  const result = await exports.getDashboard(client, "admin");
  assert.match(selections.find(([table]) => table === "courier_personnel")[1], /\bvehicle_type\b/);
  assert.equal(result.couriers[0].vehicle_type, "Bicycle");
  assert.equal(result.profiles[0].full_name, "Account name");
});
