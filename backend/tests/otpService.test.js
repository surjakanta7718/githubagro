const test = require("node:test");
const assert = require("node:assert/strict");
process.env.OTP_SECRET = "test-only-secret";
const { issue, matches } = require("../services/otpService");
test("code is hashed, bound to offer and expires", () => {
  const now = Date.now();
  const { code, ...fields } = issue("offer-a", now);
  const offer = { _id: "offer-a", ...fields };
  assert.notEqual(offer.otpHash, code);
  assert.equal(matches(offer, code, now), true);
  assert.equal(matches({...offer, _id:"offer-b"}, code, now), false);
  assert.equal(matches(offer, code, now + 600001), false);
  assert.equal(matches({...offer, otpAttempts:5}, code, now), false);
});
