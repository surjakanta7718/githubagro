const mongoose=require("mongoose");
const Proposal=require("../models/SettlementProposal");
const Inspection=require("../models/Inspection");
const SellOffer=require("../models/SellOffer");
const Requirement=require("../models/MillRequirement");
const User=require("../models/User");
const {PriceQuote}=require("../models/PricingRecord");
const HttpError=require("./httpError");
const {terms}=require("./settlementMath");
const otp=require("./otpService");
function checkId(v){if(typeof v!=="string"||!/^[a-f0-9]{24}$/i.test(v))throw new HttpError(400,"Invalid identifier");}
async function create(quoteId,user){
  checkId(quoteId);
  let result;
  await mongoose.connection.transaction(async session=>{
    const quote=await PriceQuote.findById(quoteId).session(session);
    if(!quote||quote.expiresAt<=new Date())throw new HttpError(409,"Quote unavailable or expired");
    const inspection=await Inspection.findOne({_id:quote.inspectionId,isTransactionCompleted:false}).session(session);
    if(!inspection)throw new HttpError(409,"Inspection unavailable");
    const offer=await SellOffer.findOne({_id:inspection.offerId,status:"assignedToInspector"}).session(session);
    if(!offer)throw new HttpError(409,"Offer unavailable");
    const req=await Requirement.findOne({_id:offer.requirementId,status:"active"}).session(session);
    if(!req)throw new HttpError(409,"Requirement unavailable");
    if(String(offer.farmerId)===String(req.millOwnerId))throw new HttpError(409,"Distinct trading parties required");
    const t=terms(quote.inputs.quantityKg,quote.result.normalizedRate);
    if(req.inventoryUnitVersion!==1||!Number.isSafeInteger(req.remainingGrams))throw new HttpError(409,"Requirement inventory migration needed");
    if(t.quantityGrams>req.remainingGrams)throw new HttpError(409,"Insufficient quantity");
    const [proposal]=await Proposal.create([{...t,quoteId,inspectionId:inspection._id,offerId:offer._id,farmerId:offer.farmerId,buyerId:req.millOwnerId,createdBy:user.id,expiresAt:quote.expiresAt}],{session});
    // Only the currently active proposal can be approved or settled.
    await SellOffer.updateOne({_id:offer._id},{$set:{activeProposalId:proposal._id},$unset:{otpHash:"",otpNonce:"",otpExpiresAt:"",otpAttempts:"",otpProposalId:""}},{session});
    result=proposal;
  });
  return result;
}
async function approve(id,user){
  checkId(id);
  let result;
  await mongoose.connection.transaction(async session=>{
    const p=await Proposal.findById(id).session(session);
    if(!p)throw new HttpError(404,"Proposal not found");
    const field=user.role==="farmer"&&String(p.farmerId)===user.id?"farmerApprovedAt":user.role==="mill_owner"&&String(p.buyerId)===user.id?"buyerApprovedAt":null;
    if(!field)throw new HttpError(404,"Proposal not found");
    if(p.settledAt||p.expiresAt<=new Date())throw new HttpError(409,"Proposal expired or settled");
    // Write the offer to serialize approval, replacement and settlement.
    const lock=await SellOffer.updateOne({_id:p.offerId,activeProposalId:p._id,status:"assignedToInspector"},{$inc:{proposalRevision:1}},{session});
    if(!lock.matchedCount)throw new HttpError(409,"Proposal superseded");
    if(!p[field]){p[field]=new Date();await p.save({session});}
    result=p;
  });
  return result;
}
async function issue(offerId,user){
  checkId(offerId);
  let result;
  await mongoose.connection.transaction(async session=>{
    const offer=await SellOffer.findOne({_id:offerId,farmerId:user.id,status:"assignedToInspector"}).select("+otpIssuedAt").session(session);
    if(!offer||!offer.activeProposalId)throw new HttpError(409,"Approved proposal required");
    const p=await Proposal.findById(offer.activeProposalId).session(session);
    if(!p||p.settledAt||p.expiresAt<=new Date()||!p.farmerApprovedAt||!p.buyerApprovedAt)throw new HttpError(409,"Both approvals required");
    const now=Date.now();
    if(offer.otpIssuedAt&&now-offer.otpIssuedAt.getTime()<60000)throw new HttpError(409,"Code requested too recently");
    const {code,...fields}=otp.issue(String(offer._id)+":"+String(p._id),now);
    fields.otpExpiresAt=new Date(Math.min(fields.otpExpiresAt.getTime(),p.expiresAt.getTime()));
    await SellOffer.updateOne({_id:offer._id,activeProposalId:p._id},{$set:{...fields,otpIssuedAt:new Date(now),otpProposalId:p._id}},{session});
    result={otp:code,expiresAt:fields.otpExpiresAt,proposalId:p._id};
  });
  return result;
}
async function get(id,user){
  checkId(id);
  const p=await Proposal.findById(id).lean();
  if(!p)throw new HttpError(404,"Proposal not found");
  const i=await Inspection.findById(p.inspectionId).lean();
  if(user.role!=="admin"&&![p.farmerId,p.buyerId,i?.inspectorId].some(v=>String(v)===user.id))throw new HttpError(404,"Proposal not found");
  const offer=await SellOffer.findById(p.offerId).lean();
  return {...p,active:String(offer?.activeProposalId)===String(p._id)};
}
async function list(user){
  let filter;
  if(user.role==="admin")filter={};
  else if(user.role==="farmer")filter={farmerId:user.id};
  else if(user.role==="mill_owner")filter={buyerId:user.id};
  else if(user.role==="inspector"){const ids=await Inspection.find({inspectorId:user.id}).distinct("_id");filter={inspectionId:{$in:ids}};}
  else throw new HttpError(403,"Access denied");
  const proposals=await Proposal.find(filter).sort({createdAt:-1,_id:-1}).limit(100).lean();
  const offers=await SellOffer.find({_id:{$in:proposals.map(p=>p.offerId)}}).select("activeProposalId status").lean();
  const map=new Map(offers.map(o=>[String(o._id),o]));
  return proposals.map(p=>({...p,active:map.get(String(p.offerId))?.status==="assignedToInspector"&&String(map.get(String(p.offerId))?.activeProposalId)===String(p._id)}));
}
module.exports={create,approve,issue,get,list};
