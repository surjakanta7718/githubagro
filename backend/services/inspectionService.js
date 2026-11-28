const mongoose = require("mongoose");
const SellOffer = require("../models/SellOffer");
const Inspection = require("../models/Inspection");
const User = require("../models/User");
const MillRequirement = require("../models/MillRequirement");
const otp = require("./otpService");
const HttpError = require("./httpError");
function checkId(id) {
  if (typeof id !== "string" || !/^[a-f0-9]{24}$/i.test(id)) throw new HttpError(400, "Invalid identifier");
}
function validateCompletion(data) {
  if (!["accept", "reject"].includes(data.transactionStatus)) throw new HttpError(400, "Invalid transaction status");
  if (data.transactionStatus === "accept" && (!Number.isFinite(data.quantityReal) || data.quantityReal <= 0 || !Number.isFinite(data.finalRate) || data.finalRate <= 0 || typeof data.otpFromFarmer !== "string" || !/^\d{6}$/.test(data.otpFromFarmer))) throw new HttpError(400, "Positive quantity, rate and six-digit OTP required");
}
async function assign({ offerId, inspectorId }) {
  checkId(offerId); checkId(inspectorId);
  return mongoose.connection.transaction(async session => {
    const inspector = await User.findOne({ _id: inspectorId, role: "inspector", isVerified: true }).session(session);
    if (!inspector) throw new HttpError(400, "Verified inspector required");
    const offer = await SellOffer.findOneAndUpdate({ _id: offerId, status: "pending" }, { $set: { status: "assignedToInspector" } }, { new: true, session });
    if (!offer) throw new HttpError(409, "Offer unavailable or already assigned");
    const [inspection] = await Inspection.create([{ inspectorId, offerId }], { session });
    return inspection._id;
  });
}
async function complete({ inspectionId, inspectorId, data }) {
  checkId(inspectionId); checkId(inspectorId); validateCompletion(data);
  const result = await mongoose.connection.transaction(async session => {
    const inspection = await Inspection.findOne({ _id: inspectionId, inspectorId }).session(session);
    if (!inspection) throw new HttpError(404, "Inspection not found");
    if (inspection.isTransactionCompleted) throw new HttpError(409, "Inspection already completed");
    const offer = await SellOffer.findOne({ _id: inspection.offerId, status: "assignedToInspector" }).select("+otpHash +otpNonce +otpExpiresAt +otpAttempts").session(session);
    if (!offer) throw new HttpError(409, "Offer unavailable");
    const accepted = data.transactionStatus === "accept";
    if (accepted && !otp.matches(offer, data.otpFromFarmer)) {
      if (offer.otpHash && offer.otpAttempts < otp.MAX_ATTEMPTS && new Date(offer.otpExpiresAt).getTime() > Date.now()) {
        await SellOffer.updateOne({ _id: offer._id }, { $inc: { otpAttempts: 1 } }, { session });
      }
      return { invalidOtp: true };
    }
    if (accepted) {
      const requirement = await MillRequirement.findOneAndUpdate(
        { _id: offer.requirementId, status: "active", requiredTotalQuantity: { $gte: data.quantityReal } },
        { $inc: { requiredTotalQuantity: -data.quantityReal } }, { new: true, session }
      );
      if (!requirement) throw new HttpError(409, "Insufficient remaining quantity or requirement closed");
      if (requirement.requiredTotalQuantity === 0) {
        requirement.status = "closed";
        await requirement.save({ session });
      }
    }
    inspection.transactionStatus = data.transactionStatus;
    inspection.quantityReal = accepted ? data.quantityReal : 0;
    inspection.finalRate = accepted ? data.finalRate : 0;
    inspection.amount = accepted ? data.quantityReal * data.finalRate : 0;
    inspection.isTransactionCompleted = true;
    await inspection.save({ session });
    await SellOffer.updateOne({ _id: offer._id }, { $set: { status: data.transactionStatus }, $unset: { otp: "", otpHash: "", otpNonce: "", otpExpiresAt: "", otpAttempts: "" } }, { session });
    return { id: inspection._id };
  });
  if (result.invalidOtp) throw new HttpError(400, "Invalid, expired or exhausted OTP");
  return result.id;
}
module.exports = { assign, complete, validateCompletion, checkId };
