const bcrypt = require("bcryptjs");
const HttpError = require("../services/httpError");
const User = require("../models/User");
const Crop = require("../models/Crop");

// Get all users (admin only)
const getAllUsers = async (req, res) => {
    try {
        const users = await User.find().select("-password");
        res.json(users);
    } catch (error) {
        res.status(500).json({ error: "Internal server error" });
    }
};

// Verify/Unverify user (admin only)
const verifyUser = async (req, res) => {
    try {
        const { userId } = req.params;
        const { isVerified } = req.body;
        if (typeof isVerified !== "boolean" || String(userId) === req.user.id) return res.status(400).json({ error: "Invalid verification update" });

        const user = await User.findByIdAndUpdate(
            userId,
            { isVerified },
            { new: true }
        ).select("-password");

        res.json({ message: "User verification status updated", user });
    } catch (error) {
        res.status(500).json({ error: "Internal server error" });
    }
};

// Create crop (admin only)
const createCrop = async (req, res) => {
    try {
        const { name, season, type } = req.body;

        if (!name || !season || !type) {
            return res.status(400).json({ error: "Please provide name, season, and type" });
        }

        const crop = new Crop({ name, season, type });
        await crop.save();

        res.status(201).json({ message: "Crop created successfully", crop });
    } catch (error) {
        res.status(500).json({ error: "Internal server error" });
    }
};

// Get all crops
const getAllCrops = async (req, res) => {
    try {
        const crops = await Crop.find();
        res.json(crops);
    } catch (error) {
        res.status(500).json({ error: "Internal server error" });
    }
};

// Delete crop (admin only)
const deleteCrop = async (req, res) => {
    try {
        const { cropId } = req.params;
        await Crop.findByIdAndDelete(cropId);
        res.json({ message: "Crop deleted successfully" });
    } catch (error) {
        res.status(500).json({ error: "Internal server error" });
    }
};

const createInspector = async (req, res, next) => {
    try {
        const { name, email, phone, address, password } = req.body || {};
        if (![name, email, phone, address, password].every(v => typeof v === "string" && v.trim()) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 12 || Buffer.byteLength(password) > 72) throw new HttpError(400, "Valid profile and password of at least 12 characters (maximum 72 bytes) required");
        const user = await User.create({ name: name.trim(), email: email.trim().toLowerCase(), phone: phone.trim(), address: address.trim(), password: await bcrypt.hash(password, 12), role: "inspector", isVerified: true });
        res.status(201).json({ user: { id: user._id, name: user.name, email: user.email, role: user.role, isVerified: user.isVerified } });
    } catch (error) { next(error.code === 11000 ? new HttpError(409, "Account already exists") : error); }
};

module.exports = {
    createInspector,
    getAllUsers,
    verifyUser,
    createCrop,
    getAllCrops,
    deleteCrop
};
