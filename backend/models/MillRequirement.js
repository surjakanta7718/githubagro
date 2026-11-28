const mongoose = require("mongoose");

const millRequirementSchema = new mongoose.Schema({
    requirementId: {
        type: mongoose.Schema.Types.ObjectId,
        default: () => new mongoose.Types.ObjectId()
    },

    millOwnerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    cropId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Crop",
        required: true
    },

    quality: {
        type: Number,
        required: true
    },

    requiredTotalQuantity: {
        type: Number,
        required: true
    },

    expectedRate: {
        type: Number,
        required: true
    },

    matchingProfile: {
        varietyId: { type: mongoose.Schema.Types.ObjectId, ref: 'CropVariety' },
        maxMoisturePct: Number, maxForeignMatterPct: Number,
        latitude: Number, longitude: Number, unit: {type:String,enum:['kg']}
    },
    status: {
        type: String,
        enum: ["active", "closed"],
        default: "active"
    }

}, { timestamps: true });

millRequirementSchema.index({cropId:1,status:1,"matchingProfile.varietyId":1});
module.exports = mongoose.model("MillRequirement", millRequirementSchema);
