const SellOffer = require("../models/SellOffer");
const MillRequirement = require("../models/MillRequirement");

const otpService = require("../services/otpService");
const HttpError = require("../services/httpError");
const { checkId } = require("../services/inspectionService");

// Create sell offer
const createSellOffer = async (req, res) => {
    try {
        const { requirementId, approxQuantitySell } = req.body;

        if (!requirementId || !Number.isFinite(approxQuantitySell) || approxQuantitySell <= 0) {
            return res.status(400).json({ error: "Please provide requirementId and approxQuantitySell" });
        }

        const requirement = await MillRequirement.findById(requirementId);

        if (!requirement) {
            return res.status(404).json({ error: "Requirement not found" });
        }

        if (requirement.status === "closed") {
            return res.status(400).json({ error: "Requirement is closed" });
        }

        if (approxQuantitySell > requirement.requiredTotalQuantity) {
            return res.status(400).json({ error: "Cannot sell more than required quantity" });
        }

        const offer = new SellOffer({
            requirementId,
            farmerId: req.user.id,
            approxQuantitySell
        });

        await offer.save();
        await offer.populate([
            { path: "requirementId" },
            { path: "farmerId", select: "name email phone address" }
        ]);

        // Return OTP only to the farmer (don't send in response ideally, but for now showing)
        res.status(201).json({
            message: "Sell offer created successfully",
            offer
        });
    } catch (error) {
        res.status(500).json({ error: "Internal server error" });
    }
};

// Get all offers of a farmer
const getMyOffers = async (req, res) => {
    try {
        const offers = await SellOffer.find({ farmerId: req.user.id })
            .populate({
                path: "requirementId",
                populate: [
                    { path: "cropId", select: "name season type" },
                    { path: "millOwnerId", select: "name email phone address millName millLocation" }
                ]
            })
            .populate("farmerId", "name email phone address");

        res.json(offers);
    } catch (error) {
        res.status(500).json({ error: "Internal server error" });
    }
};

// Get all pending offers (for admin)
const getAllPendingOffers = async (req, res) => {
    try {
        const offers = await SellOffer.find({ status: "pending" })
            .populate({
                path: "requirementId",
                populate: [
                    { path: "cropId", select: "name season type" },
                    { path: "millOwnerId", select: "name email phone address millName millLocation" }
                ]
            })
            .populate("farmerId", "name email phone address");

        for (const offer of offers) offer.otp = undefined;
        res.json(offers);
    } catch (error) {
        res.status(500).json({ error: "Internal server error" });
    }
};

// Get offer details
const getOfferDetails = async (req, res) => {
    try {
        const { offerId } = req.params;

        const offer = await SellOffer.findById(offerId)
            .populate({
                path: "requirementId",
                populate: [
                    { path: "cropId", select: "name season type" },
                    { path: "millOwnerId", select: "name email phone address millName millLocation" }
                ]
            })
            .populate("farmerId", "name email phone address");

        if (!offer) {
            return res.status(404).json({ error: "Offer not found" });
        }

        if (req.user.role !== "admin" && String(offer.farmerId?._id) !== req.user.id && String(offer.requirementId?.millOwnerId?._id) !== req.user.id) {
            return res.status(404).json({ error: "Offer not found" });
        }
        if (req.user.role !== "farmer") offer.otp = undefined;
        res.json(offer);
    } catch (error) {
        res.status(500).json({ error: "Internal server error" });
    }
};

const issueInspectionOtp = async (req, res, next) => {
    try {
        const id = req.params.offerId;
        checkId(id);
        const now = Date.now();
        const { code, ...fields } = otpService.issue(id, now);
        const offer = await SellOffer.findOneAndUpdate({
            _id: id, farmerId: req.user.id, status: "assignedToInspector",
            $or: [{ otpIssuedAt: { $exists: false } }, { otpIssuedAt: { $lte: new Date(now - 60000) } }]
        }, { $set: { ...fields, otpIssuedAt: new Date(now) }, $unset: { otp: "" } });
        if (!offer) throw new HttpError(409, "Offer unavailable or code requested too recently");
        res.set("Cache-Control", "no-store").json({ otp: code, expiresAt: fields.otpExpiresAt });
    } catch (error) { next(error); }
};

module.exports = {
    issueInspectionOtp,
    createSellOffer,
    getMyOffers,
    getAllPendingOffers,
    getOfferDetails
};
