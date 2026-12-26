const {runAgent}=require("./agentCore");
const provider=require("./aiProvider");
const settlement=require("./settlementService"),valuation=require("./valuationService"),matching=require("./matchingService"),rag=require("./ragService"),economics=require("./economicValuationService");
const HttpError=require("./httpError");
function plain(v){return v&&typeof v==="object"&&!Array.isArray(v);}
function input(b){
 if(!plain(b)||typeof b.question!=="string"||!b.question.trim()||b.question.length>1200||!["en","hi","bn"].includes(b.language))throw new HttpError(422,"Valid question and language required");
 const c=b.context??{};
 if(!plain(c)||Object.keys(c).some(k=>!["quoteId","matching","history","economics"].includes(k)))throw new HttpError(422,"Invalid agent context");
 if(c.quoteId!==undefined&&(typeof c.quoteId!=="string"||!/^[a-f0-9]{24}$/i.test(c.quoteId)))throw new HttpError(422,"Invalid quote identifier");
 for(const k of ["matching","history","economics"])if(c[k]!==undefined&&!plain(c[k]))throw new HttpError(422,"Invalid structured tool inputs");
 return {question:b.question.trim(),language:b.language,context:c};
}
async function execute(name,c,user,question,language){
 switch(name){
 case "list_proposals":{
   const rows=await settlement.list(user);
   return rows.slice(0,10).map(p=>({proposalId:p._id,quoteId:p.quoteId,quantityKg:p.quantityGrams/1000,ratePaise:p.ratePaise,amountPaise:p.amountPaise,farmerApproved:!!p.farmerApprovedAt,buyerApproved:!!p.buyerApprovedAt,settled:!!p.settledAt,active:p.active,expiresAt:p.expiresAt}));
 }
 case "explain_quote":{
   const q=await valuation.getQuote(c.quoteId,user);
   const r=q.result||{},i=q.inputs||{};
   return {quoteId:q._id,expiresAt:q.expiresAt,engineVersion:r.engineVersion,marketReferenceRate:r.marketReferenceRate,normalizedRate:r.normalizedRate,grossAmount:r.grossAmount,normalizedWeightKg:r.normalizedWeightKg,physicalFactor:r.physicalFactor,marketCount:r.marketCount,flaggedMarketCount:(r.flaggedMarkets||[]).length,referenceSpread:r.referenceSpread,policyVersion:i.policyVersion,quantityKg:i.quantityKg,actualMoisturePct:i.actualMoisturePct,referenceMoisturePct:i.referenceMoisturePct,actualForeignMatterPct:i.actualForeignMatterPct,referenceForeignMatterPct:i.referenceForeignMatterPct,warnings:r.warnings};
 }
 case "find_mills":{
   if(user.role!=="farmer")throw new HttpError(403,"Access denied");
   const r=await matching.recommend(c.matching);return {...r,results:r.results.slice(0,5)};
 }
 case "search_knowledge":return rag.ask({question,language},user);
 case "market_history":
   if(user.role!=="admin")throw new HttpError(403,"Access denied");
   return valuation.marketHistory(c.history.varietyId,c.history.grade,c.history.days);
 case "economic_scenario":
   if(user.role!=="admin")throw new HttpError(403,"Access denied");
   return economics.preview(c.quoteId,c.economics);
 default:throw new HttpError(403,"Tool not permitted");
 }
}
async function ask(b,user){return runAgent({...input(b),user,choose:provider.chooseTool,execute});}
module.exports={ask,input};
