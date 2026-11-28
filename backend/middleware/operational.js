const {randomUUID}=require("node:crypto");
const {log}=require("../services/logger");
function security(req,res,next){
 res.set({"X-Content-Type-Options":"nosniff","X-Frame-Options":"DENY","Referrer-Policy":"no-referrer","Permissions-Policy":"camera=(), microphone=(), geolocation=()","Content-Security-Policy":"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'"});
 if(req.secure)res.set("Strict-Transport-Security","max-age=31536000");
 if(req.path.startsWith("/api/"))res.set("Cache-Control","no-store");
 next();
}
function requestLog(req,res,next){
 const id=randomUUID(),start=process.hrtime.bigint();
 res.set("X-Request-Id",id);req.requestId=id;
 res.on("finish",()=>log("info","http_request",{requestId:id,method:req.method,status:res.statusCode,durationMs:Math.round(Number(process.hrtime.bigint()-start)/1e6)}));
 next();
}
module.exports={security,requestLog};
