const MillRequirement = require("../models/MillRequirement");
const {grams}=require("../services/inventoryMath");

// Create mill requirement
const createMillRequirement = async (req, res) => {
    try {
        const { cropId, quality, requiredTotalQuantity, expectedRate } = req.body;

        if (!cropId || !Number.isFinite(quality) || quality < 0 || !Number.isFinite(requiredTotalQuantity) || requiredTotalQuantity <= 0 || !Number.isFinite(expectedRate) || expectedRate <= 0) {
            return res.status(400).json({ error: "Please provide all required fields" });
        }

        const requirement = new MillRequirement({
            millOwnerId: req.user.id,
            cropId,
            quality,
            requiredTotalQuantity,
            remainingGrams: grams(requiredTotalQuantity),
            inventoryUnitVersion: 1,
            expectedRate
        });

        await requirement.save();
        await requirement.populate("cropId", "name season type");
        await requirement.populate("millOwnerId", "name email phone address millName millLocation");

        res.status(201).json({ message: "Requirement created successfully", requirement });
    } catch (error) {
        res.status(error.status===422?422:500).json({ error: error.status===422?error.message:"Internal server error" });
    }
};

// Get all requirements of a mill owner
const getMyRequirements = async (req, res) => {
    try {
        const requirements = await MillRequirement.find({ millOwnerId: req.user.id })
            .populate("cropId", "name season type")
            .populate("millOwnerId", "name email phone address millName millLocation");

        res.json(requirements);
    } catch (error) {
        res.status(error.status===422?422:500).json({ error: error.status===422?error.message:"Internal server error" });
    }
};

// Get all active requirements (for farmers)
const getAllActiveRequirements = async (req, res) => {
    try {
        const requirements = await MillRequirement.find({ status: "active" })
            .populate("cropId", "name season type")
            .populate("millOwnerId", "name email phone address millName millLocation");

        res.json(requirements);
    } catch (error) {
        res.status(error.status===422?422:500).json({ error: error.status===422?error.message:"Internal server error" });
    }
};

// Update requirement status
const updateRequirementStatus = async (req, res) => {
    try {
        const { requirementId } = req.params;
        const { status } = req.body;

        if (!["active", "closed"].includes(status)) {
            return res.status(400).json({ error: "Invalid status" });
        }

        const requirement = await MillRequirement.findOneAndUpdate(
            { _id: requirementId, millOwnerId: req.user.id, ...(status==="active"?{inventoryUnitVersion:1,remainingGrams:{$gt:0}}:{}) },
            { status },
            { new: true }
        ).populate("cropId").populate("millOwnerId", "name email phone address millName millLocation");

        if (!requirement) return res.status(404).json({ error: "Requirement not found" });
        res.json({ message: "Requirement status updated", requirement });
    } catch (error) {
        res.status(error.status===422?422:500).json({ error: error.status===422?error.message:"Internal server error" });
    }
};

// Update required total quantity
// const updateRequiredQuantity = async (req, res) => {
//     try {
//         const { requirementId } = req.params;
//         const { reduction } = req.body;

//         const requirement = await MillRequirement.findById(requirementId);

//         if (!requirement) {
//             return res.status(404).json({ error: "Requirement not found" });
//         }

//         requirement.requiredTotalQuantity -= reduction;

//         if (requirement.requiredTotalQuantity <= 0) {
//             requirement.status = "closed";
//         }

//         await requirement.save();
//         await requirement.populate("cropId").populate("millOwnerId", "name email phone address millName millLocation");

//         res.json({ message: "Quantity updated successfully", requirement });
//     } catch (error) {
//         res.status(error.status===422?422:500).json({ error: error.status===422?error.message:"Internal server error" });
//     }
// };

module.exports = {
    createMillRequirement,
    getMyRequirements,
    getAllActiveRequirements,
    updateRequirementStatus,
    //updateRequiredQuantity
};
