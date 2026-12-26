const PUBLIC_ROLES = new Set(["farmer", "mill_owner"]);
const isPublicRole = role => PUBLIC_ROLES.has(role);
const canAccessRole = (user, roles) => Boolean(user && user.isVerified === true && roles.includes(user.role));
module.exports = { isPublicRole, canAccessRole };
