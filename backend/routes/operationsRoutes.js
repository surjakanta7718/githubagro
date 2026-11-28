const router=require("express").Router(),auth=require("../middleware/auth"),role=require("../middleware/roleCheck"),jobs=require("../services/importJobs");
router.use(auth,role(["admin"]));
router.get("/market-imports",async(req,res,next)=>{try{res.json({data:await jobs.list()});}catch(e){next(e);}});
router.post("/market-imports",async(req,res,next)=>{try{res.status(202).json({data:{jobId:await jobs.enqueue()}});}catch(e){next(e);}});
module.exports=router;
