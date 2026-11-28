const User=require("../models/User"),bcrypt=require("bcryptjs");
module.exports=async()=>{
 const email=process.env.ADMIN_EMAIL.trim().toLowerCase();
 const existing=await User.findOne({email});
 if(existing){if(existing.role!=="admin"||!existing.isVerified)throw Error("Bootstrap account conflict");return;}
 const password=await bcrypt.hash(process.env.ADMIN_PASSWORD,12);
 try{await User.create({name:"Admin",email,phone:"0000000000",address:"Admin Address",password,role:"admin",isVerified:true});}
 catch(e){if(e.code!==11000)throw e;const found=await User.findOne({email,role:"admin",isVerified:true});if(!found)throw e;}
};
