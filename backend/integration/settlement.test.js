const {test,before,after}=require("node:test");
const assert=require("node:assert/strict");
const mongoose=require("mongoose");
const User=require("../models/User"),Crop=require("../models/Crop"),Requirement=require("../models/MillRequirement"),Offer=require("../models/SellOffer"),Inspection=require("../models/Inspection"),Proposal=require("../models/SettlementProposal");
const {PriceQuote,QualityReport,QualityPolicy,CropVariety}=require("../models/PricingRecord");
const settlement=require("../services/settlementService"),inspection=require("../services/inspectionService");
const app=require("../app");
const jwt=require("jsonwebtoken");
let server,base;
process.env.JWT_SECRET="integration-test-only-secret";
before(async()=>{
 if(!process.env.TEST_MONGODB_URI)throw Error("TEST_MONGODB_URI required");
 await mongoose.connect(process.env.TEST_MONGODB_URI,{dbName:"agro_test_"+Date.now()});
 await Promise.all(Object.values(mongoose.models).map(m=>m.init()));
 server=app.listen(0,"127.0.0.1");await new Promise(r=>server.once("listening",r));base="http://127.0.0.1:"+server.address().port;
});
after(async()=>{if(server)await new Promise(r=>server.close(r));if(mongoose.connection.readyState===1){await mongoose.connection.dropDatabase();await mongoose.disconnect();}});
async function user(role,n){return User.create({name:role,email:role+n+"@example.test",phone:String(1000000000+n),address:"Test address",password:"not-a-real-password",role,isVerified:true,...(role==="mill_owner"?{licenseNo:"TEST",millName:"Test mill",millLocation:"Test location"}:{})});}
const identity=u=>({id:String(u._id),role:u.role});
async function call(path,u,body){return fetch(base+path,{method:body===undefined?"GET":"POST",headers:{Authorization:"Bearer "+jwt.sign(identity(u),process.env.JWT_SECRET),"Content-Type":"application/json"},...(body===undefined?{}:{body:JSON.stringify(body)})});}
test("bilateral approval, access isolation, bound OTP and concurrent settlement",async()=>{
 const admin=await user("admin",1),farmer=await user("farmer",2),buyer=await user("mill_owner",3),inspector=await user("inspector",4),other=await user("farmer",5);
 const crop=await Crop.create({name:"Paddy",type:"grain",season:"Kharif"});
 const requirement=await Requirement.create({millOwnerId:buyer._id,cropId:crop._id,quality:1,requiredTotalQuantity:1000,remainingGrams:1000000,inventoryUnitVersion:1,expectedRate:26});
 const offer=await Offer.create({farmerId:farmer._id,requirementId:requirement._id,approxQuantitySell:1000});
 const inspectionId=await inspection.assign({offerId:String(offer._id),inspectorId:String(inspector._id)});
 const variety=await CropVariety.create({cropId:crop._id,name:"common",commodityLabel:"paddy",varietyLabel:"common"});
 const policy=await QualityPolicy.create({varietyId:variety._id,grade:"faq",version:"test",sourceReference:"synthetic",referenceMoisturePct:14,referenceForeignMatterPct:0,maxMoisturePct:20,maxForeignMatterPct:3,reviewedBy:admin._id});
 const report=await QualityReport.create({inspectionId,inspectorId:inspector._id,varietyId:variety._id,quantityKg:1000,actualMoisturePct:18,actualForeignMatterPct:2,latitude:23,longitude:87,evidenceReference:"synthetic"});
 const quote=await PriceQuote.create({inspectionId,reportId:report._id,policyId:policy._id,createdBy:admin._id,inputs:{quantityKg:1000},result:{normalizedRate:"24.29"},expiresAt:new Date(Date.now()+600000)});
 const p=await settlement.create(String(quote._id),identity(admin));
 assert.equal((await call("/api/v1/valuation/proposals/"+p._id,other)).status,404);
 await assert.rejects(settlement.issue(String(offer._id),identity(farmer)),e=>e.status===409);
 assert.equal((await call("/api/v1/valuation/proposals/"+p._id+"/approvals",farmer,{})).status,200);
 assert.equal((await call("/api/v1/valuation/proposals/"+p._id+"/approvals",buyer,{})).status,200);
 const code=await settlement.issue(String(offer._id),identity(farmer));
 const args={inspectionId:String(inspectionId),inspectorId:String(inspector._id),data:{transactionStatus:"accept",proposalId:String(p._id),otpFromFarmer:code.otp}};
 await assert.rejects(inspection.complete({...args,data:{...args.data,finalRate:1}}),e=>e.status===400);
 const outcomes=await Promise.allSettled([inspection.complete(args),inspection.complete(args)]);
 assert.equal(outcomes.filter(x=>x.status==="fulfilled").length,1);
 assert.equal((await Requirement.findById(requirement._id)).requiredTotalQuantity,0);
 assert.equal((await Requirement.findById(requirement._id)).remainingGrams,0);
 assert.equal((await Inspection.findById(inspectionId)).amountPaise,2429000);
 assert.ok((await Proposal.findById(p._id)).settledAt);
});
