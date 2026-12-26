const mongoose=require("mongoose");
module.exports=async()=>{await mongoose.connect(process.env.MONGODB_URI,{serverSelectionTimeoutMS:10000,maxPoolSize:30,minPoolSize:0});require("../services/logger").log("info","database_connected");};
