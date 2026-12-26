require("dotenv").config();
const mongoose=require("mongoose"),{setTimeout:sleep}=require("node:timers/promises");
const {enqueue,tick}=require("../services/importJobs");
const {log}=require("../services/logger");
let stopping=false;
process.on("SIGTERM",()=>{stopping=true;});process.on("SIGINT",()=>{stopping=true;});
async function main(){
 if(!process.env.MONGODB_URI||!process.env.OGD_API_KEY||!process.env.OGD_RESOURCE_ID)throw Error("Market worker configuration missing");
 const maxPages=Number(process.env.MARKET_IMPORT_MAX_PAGES||20);
 if(!Number.isInteger(maxPages)||maxPages<1||maxPages>500)throw Error("Invalid page limit");
 await mongoose.connect(process.env.MONGODB_URI,{serverSelectionTimeoutMS:10000,maxPoolSize:5});
 while(!stopping){
  try{await enqueue();await tick(maxPages);}catch{log("error","market_worker_cycle_failed");}
  if(!stopping)await sleep(10000);
 }
 await mongoose.disconnect();
}
main().catch(()=>{log("error","market_worker_startup_failed");process.exit(1);});
