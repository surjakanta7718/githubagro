const jwt = require("jsonwebtoken");
const User = require("../models/User");

module.exports = async (req, res, next) => {
    const match = /^Bearer\s+(\S+)$/i.exec(req.header("Authorization") || "");
    if (!match) return res.status(401).json({ error: "Authentication required" });
    let decoded;
    try {
        decoded = jwt.verify(match[1], process.env.JWT_SECRET, { algorithms: ["HS256"] });
        if (!decoded || typeof decoded.id !== "string" || !/^[a-f0-9]{24}$/i.test(decoded.id)) throw new Error("Invalid identity");
    } catch {
        return res.status(401).json({ error: "Token is not valid" });
    }
    try {
        const user = await User.findById(decoded.id).select("role email isVerified").lean();
        if (!user) return res.status(401).json({ error: "Account not found" });
        if (!user.isVerified) return res.status(403).json({ error: "Account verification required" });
        req.user = { id: String(user._id), role: user.role, email: user.email, isVerified: user.isVerified };
        next();
    } catch (error) { next(error); }
};
