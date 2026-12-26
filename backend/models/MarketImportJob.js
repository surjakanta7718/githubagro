const mongoose=require("mongoose");
const schema=new mongoose.Schema({_id:String,status:{type:String,enum:["queued","running","done","failed"],default:"queued"},offset:{type:Number,default:0},pages:{type:Number,default:0},received:{type:Number,default:0},inserted:{type:Number,default:0},skipped:{type:Number,default:0},attempts:{type:Number,default:0},availableAt:Date,leaseUntil:Date,leaseToken:String,reason:String},{timestamps:true});
schema.index({status:1,availableAt:1,leaseUntil:1});
module.exports=mongoose.model("MarketImportJob",schema);
