const crypto = require("node:crypto");
const TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;
function digest(offerId, code, nonce, secret = process.env.OTP_SECRET || process.env.JWT_SECRET) {
  if (!secret) throw new Error("OTP secret missing");
  return crypto.createHmac("sha256", secret).update(JSON.stringify([String(offerId), nonce, code])).digest("hex");
}
function issue(offerId, now = Date.now()) {
  const code = String(crypto.randomInt(100000, 1000000));
  const nonce = crypto.randomBytes(16).toString("hex");
  return { code, otpHash: digest(offerId, code, nonce), otpNonce: nonce, otpExpiresAt: new Date(now + TTL_MS), otpAttempts: 0 };
}
function matches(offer, code, now = Date.now()) {
  if (typeof code !== "string" || !/^\d{6}$/.test(code) || !/^[a-f0-9]{64}$/.test(offer.otpHash || "") || !offer.otpNonce || !(new Date(offer.otpExpiresAt).getTime() > now) || offer.otpAttempts >= MAX_ATTEMPTS) return false;
  return crypto.timingSafeEqual(Buffer.from(offer.otpHash, "hex"), Buffer.from(digest(offer._id, code, offer.otpNonce), "hex"));
}
module.exports = { issue, matches, MAX_ATTEMPTS, TTL_MS };
