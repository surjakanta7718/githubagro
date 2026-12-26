const { canAccessRole } = require("../services/accessPolicy");
module.exports = allowedRoles => (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: "Authentication required" });
    if (!canAccessRole(req.user, allowedRoles)) return res.status(403).json({ error: "Access denied" });
    next();
};
