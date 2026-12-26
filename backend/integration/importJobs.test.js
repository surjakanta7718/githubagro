const {test,before,after}=require("node:test"),assert=require("node:assert/strict"),mongoose=require("mongoose");
const Job=require("../models/MarketImportJob"),{enqueue,tick}=require("../services/importJobs");
before(async()=>{if(!process.env.TEST_MONGODB_URI)throw Error("TEST_MONGODB_URI required");await mongoose.connect(process.env.TEST_MONGODB_URI,{dbName:"agro_jobs_test_"+Date.now()});await Job.init();});
after(async()=>{if(mongoose.connection.readyState===1){await mongoose.connection.dropDatabase();await mongoose.disconnect();}});
test("concurrent enqueue and claim, expired lease recovery, retry budget",async()=>{
 const now=new Date();const ids=await Promise.all([enqueue(now),enqueue(now)]);
 assert.equal(ids[0],ids[1]);assert.equal(await Job.countDocuments(),1);
 let calls=0;const page=async()=>{calls++;return {received:1,inserted:1,skipped:0,nextOffset:null};};
 await Promise.all([tick(20,page),tick(20,page)]);
 assert.equal(calls,1);assert.equal((await Job.findById(ids[0])).status,"done");
 await Job.updateOne({_id:ids[0]},{$set:{status:"running",attempts:1,leaseUntil:new Date(Date.now()-1000),leaseToken:"expired"}});
 await tick(20,page);assert.equal(calls,2);
 await Job.updateOne({_id:ids[0]},{$set:{status:"queued",attempts:4,availableAt:new Date(Date.now()-1000)}});
 await tick(20,async()=>{throw Error("synthetic");});
 assert.equal((await Job.findById(ids[0])).status,"failed");
});
