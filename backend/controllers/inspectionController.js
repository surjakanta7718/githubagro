const Inspection = require("../models/Inspection");

const inspectionService = require("../services/inspectionService");
const populateInspection = id => Inspection.findById(id).populate("inspectorId", "name email phone address").populate({
  path: "offerId", select: "-otp -otpHash -otpNonce -otpExpiresAt -otpAttempts",
  populate: [{ path: "requirementId", populate: [{ path: "cropId", select: "name season type" }, { path: "millOwnerId", select: "name email phone address millName millLocation" }] }, { path: "farmerId", select: "name email phone address" }]
});
const assignInspection = async (req, res, next) => {
  try {
    const id = await inspectionService.assign(req.body || {});
    res.status(201).json({ message: "Inspection assigned successfully", inspection: await populateInspection(id) });
  } catch (error) { next(error); }
};

// Get all inspections (admin)
const getAllInspections = async (req, res) => {
    try {
        const inspections = await Inspection.find()
            .populate("inspectorId", "name email phone address")
            .populate({
                path: "offerId",
                select: "-otp",
                populate: [
                    { path: "requirementId" },
                    { path: "farmerId", select: "name email phone address" }
                ]
            });

        res.json(inspections);
    } catch (error) {
        res.status(500).json({ error: "Internal server error" });
    }
};

// Get inspection details
const getInspectionDetails = async (req, res) => {
    try {
        const { inspectionId } = req.params;

        const inspection = await Inspection.findById(inspectionId)
            .populate("inspectorId", "name email phone address")
            .populate({
                path: "offerId",
                select: "-otp",
                populate: [
                    {
                        path: "requirementId",
                        populate: [
                            { path: "cropId", select: "name season type" },
                            { path: "millOwnerId", select: "name email phone address millName millLocation" }
                        ]
                    },
                    { path: "farmerId", select: "name email phone address" }
                ]
            });

        if (!inspection) {
            return res.status(404).json({ error: "Inspection not found" });
        }

        const offer = inspection.offerId;
        const allowed = req.user.role === "admin" || String(inspection.inspectorId?._id) === req.user.id || String(offer?.farmerId?._id) === req.user.id || String(offer?.requirementId?.millOwnerId?._id) === req.user.id;
        if (!allowed) return res.status(404).json({ error: "Inspection not found" });
        res.json(inspection);
    } catch (error) {
        res.status(500).json({ error: "Internal server error" });
    }
};

// Get my assigned inspections (inspector)
const getMyInspections = async (req, res) => {
    try {
        const inspections = await Inspection.find({ inspectorId: req.user.id })
            .populate("inspectorId", "name email phone address")
            .populate({
                path: "offerId",
                select: "-otp",
                populate: [
                    {
                        path: "requirementId",
                        populate: [
                            { path: "cropId", select: "name season type" },
                            { path: "millOwnerId", select: "name email phone address millName millLocation" }
                        ]
                    },
                    { path: "farmerId", select: "name email phone address" }
                ]
            });

        res.json(inspections);
    } catch (error) {
        res.status(500).json({ error: "Internal server error" });
    }
};

const completeInspection = async (req, res, next) => {
  try {
    const id = await inspectionService.complete({ inspectionId: req.params.inspectionId, inspectorId: req.user.id, data: req.body || {} });
    res.json({ message: "Inspection completed successfully", inspection: await populateInspection(id) });
  } catch (error) { next(error); }
};

module.exports = {
    assignInspection,
    getAllInspections,
    getInspectionDetails,
    getMyInspections,
    completeInspection
};
