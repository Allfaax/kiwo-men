import test from "node:test";
import assert from "node:assert/strict";
import { formSchema } from "../src/utils/formSchema.js";

function validate(values) {
  return formSchema.safeParse({
    fields: Object.entries(values).map(([key, value]) => ({ key, value })),
  }).success;
}

test("registration, password change and OTP checks", () => {
  assert.equal(
    validate({ password: "example123", confirmPassword: "wrong" }),
    false,
  );
  assert.equal(
    validate({ currentPassword: "example123", newPassword: "example123" }),
    false,
  );
  assert.equal(validate({ email: "bad", code: "123" }), false);
  assert.equal(validate({ email: "user@example.org", code: "012345" }), true);
});

test("delivery fields reject invalid mobile and PIN values independently", () => {
  assert.equal(validate({ phone: "1234567890" }), false);
  assert.equal(validate({ postalCode: "012345" }), false);
  assert.equal(validate({ phone: "9876543210", postalCode: "560001" }), true);
});

test("date ranges, price filters and percentage limits", () => {
  assert.equal(validate({ from: "2026-05-10", to: "2026-05-09" }), false);
  assert.equal(
    validate({ "listing-min-price": "20", "listing-max-price": "5" }),
    false,
  );
  assert.equal(validate({ kind: "percent", value: "101" }), false);
  assert.equal(validate({ kind: "percent", value: "100" }), true);
});

test("duplicate product choices point to the offending field within their group", () => {
  const fields = [
    { key: "a", group: "colour", value: "Silver" },
    { key: "b", group: "metal", value: "Silver" },
    { key: "c", group: "colour", value: " silver " },
  ];
  const result = formSchema.safeParse({ fields });
  assert.deepEqual(
    result.error.issues.map((issue) => issue.path),
    [["fields", 2, "value"]],
  );
});
