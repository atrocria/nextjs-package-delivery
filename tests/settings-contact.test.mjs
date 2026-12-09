import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";

class PasswordConfirmationFailed extends Error {}

function setup({ confirmationError = null, emailError = null, pendingEmail = null, updatedEmail = null } = {}) {
  const calls = [];
  const user = { id: "user-1", email: "old@example.com", new_email: pendingEmail };
  const client = {
    auth: {
      async signInWithPassword(credentials) {
        calls.push(["confirm", credentials]);
        return { error: confirmationError };
      },
      async updateUser(attributes) {
        calls.push(["email", attributes]);
        return { data: { user: { email: updatedEmail ?? user.email, new_email: updatedEmail ? null : attributes.email } }, error: emailError };
      },
    },
    from(table) {
      calls.push(["table", table]);
      return {
        update(values) {
          calls.push(["profile", values]);
          return {
            eq(column, value) {
              calls.push(["owner", column, value]);
              return { select: () => ({ single: async () => ({ data: values, error: null }) }) };
            },
          };
        },
      };
    },
  };
  const source = readFileSync(new URL("../server/data/auth.ts", import.meta.url), "utf8");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const exports = {};
  const modules = {
    "server-only": {},
    "@/utils/supabase/server": {},
    "@/models/account": {},
    "@/server/data/session": { requireSession: async () => ({ client, user }), PasswordConfirmationFailed },
  };
  runInNewContext(code, { exports, require: (name) => {
    if (!(name in modules)) throw new Error(`Unexpected import: ${name}`);
    return modules[name];
  } });
  return { update: exports.updateProfileContact, calls };
}

const input = { email: "new@example.com", phone: "01234567890", address: "New address", password: "password" };

test("wrong password never updates contact details", async () => {
  const { update, calls } = setup({ confirmationError: { code: "invalid_credentials" } });
  await assert.rejects(update(input), PasswordConfirmationFailed);
  assert.deepEqual(calls.map(([name]) => name), ["confirm"]);
});

test("other authentication errors are not mistaken for a wrong password", async () => {
  const { update, calls } = setup({ confirmationError: { code: "over_request_rate_limit", message: "Too many requests" } });
  await assert.rejects(update(input), /Too many requests/);
  assert.deepEqual(calls.map(([name]) => name), ["confirm"]);
});

test("contact details are saved and email change remains pending until confirmation", async () => {
  const { update, calls } = setup();
  const result = await update(input);
  assert.equal(result.email, "old@example.com");
  assert.equal(result.pendingEmail, input.email);
  assert.deepEqual(calls.map(([name]) => name), ["confirm", "table", "profile", "owner", "email"]);
  assert.deepEqual(calls[3], ["owner", "user_id", "user-1"]);
});

test("an existing pending email is not requested again", async () => {
  const { update, calls } = setup({ pendingEmail: input.email });
  const result = await update(input);
  assert.equal(result.pendingEmail, input.email);
  assert.equal(calls.some(([name]) => name === "email"), false);
});

test("unchanged or immediately updated email is reported accurately", async () => {
  const unchanged = setup();
  const unchangedResult = await unchanged.update({ ...input, email: "old@example.com" });
  assert.equal(unchangedResult.email, "old@example.com");
  assert.equal(unchanged.calls.some(([name]) => name === "email"), false);

  const immediate = setup({ updatedEmail: input.email });
  const result = await immediate.update(input);
  assert.equal(result.email, input.email);
  assert.equal(result.pendingEmail, null);
});

test("email errors disclose that profile details were already saved", async () => {
  const { update } = setup({ emailError: { message: "Email unavailable" } });
  await assert.rejects(update(input), /Phone and address were saved.*Email unavailable/);
});
