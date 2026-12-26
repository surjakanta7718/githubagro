const test = require("node:test");
const assert = require("node:assert/strict");
const { isPublicRole, canAccessRole } = require("../services/accessPolicy");
test("public registration excludes privileged roles", () => {
  for (const role of ["admin", "inspector", undefined, {}, "ADMIN"]) assert.equal(isPublicRole(role), false);
  for (const role of ["farmer", "mill_owner"]) assert.equal(isPublicRole(role), true);
});
test("role access requires current verification and matching role", () => {
  assert.equal(canAccessRole({role:"admin", isVerified:true}, ["admin"]), true);
  assert.equal(canAccessRole({role:"admin", isVerified:false}, ["admin"]), false);
  assert.equal(canAccessRole({role:"farmer", isVerified:true}, ["admin"]), false);
});
