const mongoose = require("mongoose");

const sellOfferSchema = new mongoose.Schema({
    offerId: {
        type: mongoose.Schema.Types.ObjectId,
        default: () => new mongoose.Types.ObjectId()
    },

    requirementId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "MillRequirement",
        required: true
    },

    farmerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    approxQuantitySell: {
        type: Number,
        required: true
    },

    status: {
        type: String,
        enum: ["pending", "assignedToInspector", "reject", "accept"],
        default: "pending"
    },

    activeProposalId: { type: mongoose.Schema.Types.ObjectId, ref: "SettlementProposal" },
    proposalRevision: { type: Number, default: 0 },
    otpProposalId: { type: mongoose.Schema.Types.ObjectId, select: false },
    otp: { type: String, select: false },
    otpHash: { type: String, select: false },
    otpNonce: { type: String, select: false },
    otpExpiresAt: { type: Date, select: false },
    otpAttempts: { type: Number, select: false },
    otpIssuedAt: { type: Date, select: false }

}, { timestamps: true });

module.exports = mongoose.model("SellOffer", sellOfferSchema);
