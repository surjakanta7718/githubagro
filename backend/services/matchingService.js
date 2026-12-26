const Requirement=require("../models/MillRequirement"),User=require("../models/User"),Proposal=require("../models/SettlementProposal"),Offer=require("../models/SellOffer");
const {CropVariety}=require("../models/PricingRecord");
const HttpError=require("./httpError");
const {checkId}=require("./inspectionService");
const {rank,weights}=require("./matchingMath");
function n(v,min,max){if(typeof v!=="number"||!Number.isFinite(v)||v<min||v>max)throw new HttpError(422,"Invalid matching input");return v;}
async function profile(id,b,user){
 checkId(id);checkId(b.varietyId);
 const variety=await CropVariety.findById(b.varietyId);
 if(!variety)throw new HttpError(404,"Variety not found");
 if(b.confirmKgAndInr!==true)throw new HttpError(422,"Confirm demand quantity is kg and expected rate INR/kg");
 const r=await Requirement.findOneAndUpdate({_id:id,millOwnerId:user.id,cropId:variety.cropId},{$set:{matchingProfile:{varietyId:variety._id,unit:"kg",latitude:n(b.latitude,-90,90),longitude:n(b.longitude,-180,180),maxMoisturePct:n(b.maxMoisturePct,0,40),maxForeignMatterPct:n(b.maxForeignMatterPct,0,30)}}},{new:true,runValidators:true});
 if(!r)throw new HttpError(404,"Requirement not found or crop mismatch");
 return r;
}
async function recommend(b){
 checkId(b.varietyId);
 const variety=await CropVariety.findById(b.varietyId);
 if(!variety)throw new HttpError(404,"Variety not found");
 const input={varietyId:b.varietyId,quantityKg:n(b.quantityKg,0.001,1000000),moisturePct:n(b.moisturePct,0,40),foreignMatterPct:n(b.foreignMatterPct,0,30),latitude:n(b.latitude,-90,90),longitude:n(b.longitude,-180,180),maxDistanceKm:n(b.maxDistanceKm,1,500),fixedTransportCost:n(b.fixedTransportCost,0,1000000),transportCostPerKm:n(b.transportCostPerKm,0,100000)};
 const reqs=await Requirement.find({cropId:variety.cropId,status:"active",inventoryUnitVersion:1,"matchingProfile.varietyId":variety._id,"matchingProfile.unit":"kg",remainingGrams:{$gte:Math.ceil(input.quantityKg*1000)}}).sort({_id:1}).limit(1001).lean();
 if(reqs.length>1000)throw new HttpError(422,"Candidate limit exceeded; contact administrator");
 const buyers=await User.find({_id:{$in:reqs.map(r=>r.millOwnerId)},role:"mill_owner",isVerified:true}).select("millName").lean();
 const map=new Map(buyers.map(u=>[String(u._id),u]));
 const histories=await Proposal.aggregate([{$match:{buyerId:{$in:buyers.map(u=>u._id)},settledAt:{$exists:true}}},{$group:{_id:"$buyerId",count:{$sum:1}}}]);
 const counts=new Map(histories.map(h=>[String(h._id),h.count]));
 // Rejections are not attributable to buyer misconduct; reliability is omitted from ranking until meaningful outcomes exist.
 const candidates=reqs.filter(r=>map.has(String(r.millOwnerId))).map(r=>({id:String(r._id),name:map.get(String(r.millOwnerId)).millName,profile:r.matchingProfile,quantity:r.remainingGrams/1000,rate:r.expectedRate,completed:counts.get(String(r.millOwnerId))||0,rejected:0}));
 const rows=rank(input,candidates.map(c=>({...c,completed:0,rejected:0}))).map(r=>({...r,history:{completed:candidates.find(c=>c.id===r.requirementId).completed},reliabilityUnmeasured:true}));
 return {version:"1.0.0",weights,results:rows.slice(0,50),eligibleCount:rows.length,warnings:["Expected mill rates are indicative, not normalized quotes.","Transport uses straight-line distance and farmer-supplied costs; not a road estimate.","Quality and quantity are hard filters; reliability has a neutral score pending evidence. No inventory is reserved."]};
}
module.exports={profile,recommend};
