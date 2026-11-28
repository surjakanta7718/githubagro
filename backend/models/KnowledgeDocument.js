const mongoose=require("mongoose");
const {Schema}=mongoose;
const chunk=new Schema({text:{type:String,required:true},ordinal:{type:Number,required:true},embedding:{type:[Number],select:false}},{_id:false});
const doc=new Schema({title:{type:String,required:true},sourceUrl:{type:String,required:true},version:{type:String,required:true},language:{type:String,enum:["en","hi","bn"],required:true},roles:[{type:String,enum:["admin","farmer","mill_owner","inspector"]}],reviewedBy:{type:Schema.Types.ObjectId,ref:"User",required:true},validUntil:{type:Date,required:true},active:{type:Boolean,default:true},digest:{type:String,required:true},embeddingModel:String,chunks:[chunk]},{timestamps:true,strict:"throw"});
doc.index({digest:1},{unique:true});doc.index({active:1,roles:1,validUntil:1});
module.exports=mongoose.model("KnowledgeDocument",doc);
