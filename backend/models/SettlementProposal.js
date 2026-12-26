const mongoose=require("mongoose");
const {Schema}=mongoose;
const id=ref=>({type:Schema.Types.ObjectId,ref,required:true,immutable:true});
const proposal=new Schema({
  quoteId:id("PriceQuote"),inspectionId:id("Inspection"),offerId:id("SellOffer"),
  farmerId:id("User"),buyerId:id("User"),createdBy:id("User"),
  quantityGrams:{type:Number,required:true,immutable:true},
  ratePaise:{type:Number,required:true,immutable:true},
  amountPaise:{type:Number,required:true,immutable:true},
  expiresAt:{type:Date,required:true,immutable:true},
  farmerApprovedAt:Date,buyerApprovedAt:Date,settledAt:Date
},{timestamps:true,strict:"throw"});
proposal.index({inspectionId:1,createdAt:-1});
proposal.index({farmerId:1,createdAt:-1});
proposal.index({buyerId:1,createdAt:-1});
module.exports=mongoose.model("SettlementProposal",proposal);
