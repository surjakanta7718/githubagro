require("dotenv").config();
const mongoose=require("mongoose");
const {validate}=require("./config/runtime");
const {log}=require("./services/logger");
const connectDB=require("./config/db");
const initializeAdmin=require("./config/initializeAdmin");
async function start(){
 const {port}=validate(process.env);
 const app=require("./app");
 await connectDB();
 if(process.env.BOOTSTRAP_ADMIN==="true")await initializeAdmin();
 const server=app.listen(port,()=>log("info","server_started",{port}));
 server.requestTimeout=120000;server.headersTimeout=15000;
 let stopping=false;
 async function stop(signal){
  if(stopping)return;stopping=true;log("info","shutdown_started",{signal});
  const timer=setTimeout(()=>process.exit(1),25000);timer.unref();
  server.close(async err=>{try{await mongoose.disconnect();clearTimeout(timer);process.exit(err?1:0);}catch{process.exit(1);}});
  server.closeIdleConnections?.();
 }
 process.on("SIGTERM",()=>stop("SIGTERM"));process.on("SIGINT",()=>stop("SIGINT"));
}
start().catch(err=>{log("error","startup_failed",{reason:err.message.startsWith("Invalid configuration:")?err.message:err.name});process.exit(1);});
