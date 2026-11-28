const router=require("express").Router(),auth=require("../middleware/auth"),role=require("../middleware/roleCheck"),s=require("../services/matchingService");
router.put("/requirements/:id/profile",auth,role(["mill_owner"]),async(req,res,next)=>{try{res.json({data:await s.profile(req.params.id,req.body,req.user)});}catch(e){next(e);}});
router.post("/recommendations",auth,role(["farmer"]),async(req,res,next)=>{try{res.set("Cache-Control","no-store").json({data:await s.recommend(req.body)});}catch(e){next(e);}});
router.get("/varieties",auth,role(["farmer","mill_owner"]),async(req,res,next)=>{try{res.json({data:await require("../models/PricingRecord").CropVariety.find().select("name cropId").limit(1000).lean()});}catch(e){next(e);}});
module.exports=router;
