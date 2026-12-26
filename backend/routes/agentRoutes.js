const router=require("express").Router(),auth=require("../middleware/auth"),s=require("../services/agentService");
const {createLimiter}=require("../services/ragLimiter");
const limit=createLimiter({max:3});
router.post("/runs",auth,limit,async(req,res,next)=>{try{res.set("Cache-Control","no-store").json({data:await s.ask(req.body,req.user)});}catch(e){next(e);}});
module.exports=router;
