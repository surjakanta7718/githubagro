const {randomUUID}=require("node:crypto");
const Job=require("../models/MarketImportJob");
const {slot,retryDelay,progress}=require("./importJobMath");
const {ingest}=require("./valuationService");
const {log}=require("./logger");
async function enqueue(now=new Date()){
 const id="market:"+slot(now);
 try{await Job.updateOne({_id:id},{$setOnInsert:{status:"queued",offset:0,pages:0,received:0,inserted:0,skipped:0,attempts:0,availableAt:now}},{upsert:true});}catch(e){if(e.code!==11000)throw e;}
 return id;
}
async function tick(maxPages=20,importPage=ingest){
 const now=new Date(),token=randomUUID();
 // Exhausted interrupted attempts must not remain running indefinitely.
 await Job.updateMany({status:"running",leaseUntil:{$lte:now},attempts:{$gte:5}},{$set:{status:"failed",reason:"Retry budget exhausted"},$unset:{leaseToken:"",leaseUntil:""}});
 const job=await Job.findOneAndUpdate({attempts:{$lt:5},$or:[{status:"queued",availableAt:{$lte:now}},{status:"running",leaseUntil:{$lte:now}}]},{$set:{status:"running",leaseToken:token,leaseUntil:new Date(now.getTime()+300000)},$inc:{attempts:1}},{new:true,sort:{createdAt:1}}).lean();
 if(!job)return false;
 const filter={_id:job._id,leaseToken:token,status:"running"};
 try{
  const page=await importPage(job.offset);
  const next=progress(job,page,maxPages);
  const update=await Job.updateOne(filter,{$set:{...next,attempts:0,availableAt:new Date()},$unset:{leaseToken:"",leaseUntil:""}});
  if(update.matchedCount)log("info","market_import_page",{jobId:job._id,status:next.status,pages:next.pages,received:page.received,inserted:page.inserted,skipped:page.skipped});
 }catch(e){
  await Job.updateOne(filter,{$set:{status:job.attempts>=5?"failed":"queued",availableAt:new Date(Date.now()+retryDelay(job.attempts)),reason:"Market import page failed"},$unset:{leaseToken:"",leaseUntil:""}});
  log("error","market_import_failed",{jobId:job._id,attempt:job.attempts});
 }
 return true;
}
async function list(){return Job.find().select("-leaseToken").sort({createdAt:-1}).limit(50).lean();}
module.exports={enqueue,tick,list};
