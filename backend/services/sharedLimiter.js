const crypto=require("node:crypto");
const Window=require("../models/RateWindow");
function createSharedLimiter({scope,max,windowMs=60000,identity=req=>req.user.id,clock=Date.now,store=Window}){
 return async(req,res,next)=>{
  const now=clock(),bucket=Math.floor(now/windowMs),key=crypto.createHash("sha256").update(scope+":"+String(identity(req))+":"+bucket).digest("hex");
  try{
   let row;
   try{row=await store.findOneAndUpdate({_id:key},{$inc:{count:1},$setOnInsert:{expiresAt:new Date((bucket+2)*windowMs)}},{upsert:true,new:true});}
   catch(e){if(e.code!==11000)throw e;row=await store.findOneAndUpdate({_id:key},{$inc:{count:1}},{new:true});}
   if(!row)throw Error("Missing rate window");
   if(row.count>max){res.set("Retry-After",String(Math.ceil(((bucket+1)*windowMs-now)/1000)));return res.status(429).json({error:"Request limit reached"});}
   next();
  }catch{return res.status(503).json({error:"Request quota unavailable"});}
 };
}
module.exports={createSharedLimiter};
