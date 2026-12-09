import test from "node:test";
import assert from "node:assert/strict";
import {
  registerSchema,
  loginSchema,
  resetSchema,
} from "../src/lib/validation";
import { issueDemo, readDemo } from "../src/lib/demo";
const valid = {
  fullName: "Demo Farmer",
  role: "farmer",
  email: "demo@example.test",
  password: "test-pass",
  confirm: "test-pass",
  terms: "on",
};
test("registration accepts both public roles", () => {
  for (const role of ["farmer", "owner"])
    assert.ok(registerSchema.safeParse({ ...valid, role }).success);
});
test("invalid fields and missing acknowledgement are rejected", () => {
  for (const bad of [
    { role: "admin" },
    { terms: "" },
    { confirm: "different" },
    { fullName: " " },
    { email: "invalid" },
    { password: "short" },
  ])
    assert.equal(registerSchema.safeParse({ ...valid, ...bad }).success, false);
});
test("login and reset validate input", () => {
  assert.equal(
    loginSchema.safeParse({ email: valid.email, password: "" }).success,
    false,
  );
  assert.equal(
    resetSchema.safeParse({ password: valid.password, confirm: "other" })
      .success,
    false,
  );
});
test("demo cookies are independent and role changes invalidate signatures", () => {
  const token = issueDemo("farmer")!;
  assert.equal(readDemo(token), "farmer");
  assert.notEqual(issueDemo("farmer"), token);
  assert.equal(readDemo(token.replace("farmer", "owner")), null);
  assert.equal(readDemo(""), null);
});
test("expired demos are rejected", (t) => {
  t.mock.timers.enable({ apis: ["Date"] });
  const token = issueDemo("owner")!;
  t.mock.timers.tick(3600001);
  assert.equal(readDemo(token), null);
});
