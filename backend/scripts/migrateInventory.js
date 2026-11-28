// Offline maintenance script. Run only after operator verifies every legacy quantity is kg.
require("dotenv").config();
const mongoose=require("mongoose"),Requirement=require("../models/MillRequirement"),{grams}=require("../services/inventoryMath");
async function main(){
 const apply=process.argv.includes("--apply");
 if(apply&&!process.argv.includes("--confirm-legacy-kg"))throw Error("Explicit legacy unit confirmation required");
 if(!process.env.MONGODB_URI)throw Error("MONGODB_URI required");
 await mongoose.connect(process.env.MONGODB_URI,{serverSelectionTimeoutMS:10000});
 const filter={inventoryUnitVersion:{$exists:false}};
 let valid=0,invalid=0,changed=0;
 for await(const r of Requirement.find(filter).select("requiredTotalQuantity status").lean().cursor()){
  try{grams(r.requiredTotalQuantity);valid++;}catch{invalid++;}
 }
 console.log(JSON.stringify({mode:apply?"apply":"dry-run",valid,invalid}));
 if(invalid)throw Error("Correct invalid legacy quantities before migration");
 if(apply)for await(const r of Requirement.find(filter).select("requiredTotalQuantity status").lean().cursor()){
  const remainingGrams=grams(r.requiredTotalQuantity);
  const result=await Requirement.updateOne({_id:r._id,...filter,requiredTotalQuantity:r.requiredTotalQuantity,status:r.status},{$set:{remainingGrams,inventoryUnitVersion:1,...(remainingGrams===0?{status:"closed"}:{})}});
  changed+=result.modifiedCount;
 }
 console.log(JSON.stringify({changed,remaining:await Requirement.countDocuments(filter)}));
}
main().catch(e=>{console.error("Migration failed:",e.name);process.exitCode=1;}).finally(()=>mongoose.disconnect());
