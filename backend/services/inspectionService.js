const mongoose = require("mongoose");
const SellOffer = require("../models/SellOffer");
const Inspection = require("../models/Inspection");
const User = require("../models/User");
const MillRequirement = require("../models/MillRequirement");
const otp = require("./otpService");
const Proposal = require("../models/SettlementProposal");
const HttpError = require("./httpError");
function checkId(id) {
  if (typeof id !== "string" || !/^[a-f0-9]{24}$/i.test(id)) throw new HttpError(400, "Invalid identifier");
}
function validateCompletion(data) {
  if (!["accept", "reject"].includes(data.transactionStatus)) throw new HttpError(400, "Invalid transaction status");
  if (data.transactionStatus === "accept") {
    checkId(data.proposalId);
    if (Object.hasOwn(data,"finalRate") || Object.hasOwn(data,"quantityReal") || typeof data.otpFromFarmer !== "string" || !/^\d{6}$/.test(data.otpFromFarmer)) throw new HttpError(400, "Approved proposal and six-digit OTP required; manual rate and quantity forbidden");
  }
}
async function assign({ offerId, inspectorId }) {
  checkId(offerId); checkId(inspectorId);
  let assignedId;
  await mongoose.connection.transaction(async session => {
    const inspector = await User.findOne({ _id: inspectorId, role: "inspector", isVerified: true }).session(session);
    if (!inspector) throw new HttpError(400, "Verified inspector required");
    const offer = await SellOffer.findOneAndUpdate({ _id: offerId, status: "pending" }, { $set: { status: "assignedToInspector" } }, { new: true, session });
    if (!offer) throw new HttpError(409, "Offer unavailable or already assigned");
    const [inspection] = await Inspection.create([{ inspectorId, offerId }], { session });
    assignedId = inspection._id;
  });
  return assignedId;
}
async function complete({ inspectionId, inspectorId, data }) {
  checkId(inspectionId); checkId(inspectorId); validateCompletion(data);
  let result;
  await mongoose.connection.transaction(async session => {
    const inspection = await Inspection.findOne({ _id: inspectionId, inspectorId }).session(session);
    if (!inspection) throw new HttpError(404, "Inspection not found");
    if (inspection.isTransactionCompleted) throw new HttpError(409, "Inspection already completed");
    const offer = await SellOffer.findOne({ _id: inspection.offerId, status: "assignedToInspector" }).select("+otpHash +otpNonce +otpExpiresAt +otpAttempts +otpProposalId").session(session);
    if (!offer) throw new HttpError(409, "Offer unavailable");
    const accepted = data.transactionStatus === "accept";
    let proposal;
    if (accepted) {
      proposal = await Proposal.findOne({_id:data.proposalId,inspectionId:inspection._id,offerId:offer._id,settledAt:{$exists:false},expiresAt:{$gt:new Date()},farmerApprovedAt:{$exists:true},buyerApprovedAt:{$exists:true}}).session(session);
      if (!proposal || String(offer.activeProposalId)!==String(proposal._id) || String(offer.otpProposalId)!==String(proposal._id)) throw new HttpError(409,"Current approved proposal and bound OTP required");
      const verified = await User.countDocuments({_id:{$in:[proposal.farmerId,proposal.buyerId]},isVerified:true}).session(session);
      if(verified!==2)throw new HttpError(409,"Trading accounts must remain verified");
    }
    if (accepted && !otp.matches({...offer.toObject(),_id:String(offer._id)+":"+String(proposal._id)}, data.otpFromFarmer)) {
      if (offer.otpHash && offer.otpAttempts < otp.MAX_ATTEMPTS && new Date(offer.otpExpiresAt).getTime() > Date.now()) {
        await SellOffer.updateOne({ _id: offer._id }, { $inc: { otpAttempts: 1 } }, { session });
      }
      result = { invalidOtp: true };
      return;
    }
    if (accepted) {
      const requirement = await MillRequirement.findOneAndUpdate(
        { _id: offer.requirementId, status: "active", inventoryUnitVersion:1, remainingGrams: { $gte: proposal.quantityGrams } },
        { $inc: { remainingGrams: -proposal.quantityGrams } }, { new: true, session }
      );
      if (!requirement) throw new HttpError(409, "Insufficient remaining quantity or requirement closed");
      requirement.requiredTotalQuantity = requirement.remainingGrams / 1000;
      if (requirement.remainingGrams === 0) requirement.status = "closed";
      await requirement.save({ session });
    }
    inspection.transactionStatus = data.transactionStatus;
    inspection.quantityReal = accepted ? (proposal.quantityGrams/1000) : 0;
    inspection.finalRate = accepted ? (proposal.ratePaise/100) : 0;
    inspection.amount = accepted ? proposal.amountPaise/100 : 0;
    if(accepted){inspection.settlementProposalId=proposal._id;inspection.amountPaise=proposal.amountPaise;proposal.settledAt=new Date();await proposal.save({session});}
    inspection.isTransactionCompleted = true;
    await inspection.save({ session });
    await SellOffer.updateOne({ _id: offer._id }, { $set: { status: data.transactionStatus }, $unset: { otp: "", otpHash: "", otpNonce: "", otpExpiresAt: "", otpAttempts: "", otpProposalId: "" } }, { session });
    result = { id: inspection._id };
  });
  if (result.invalidOtp) throw new HttpError(400, "Invalid, expired or exhausted OTP");
  return result.id;
}
module.exports = { assign, complete, validateCompletion, checkId };
