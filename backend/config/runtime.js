function validate(env){
 const errors=[];
 if(!/^mongodb(\+srv)?:\/\//.test(env.MONGODB_URI||""))errors.push("MONGODB_URI");
 if(!env.JWT_SECRET||Buffer.byteLength(env.JWT_SECRET)<32)errors.push("JWT_SECRET (minimum 32 bytes)");
 if(env.OTP_SECRET&&Buffer.byteLength(env.OTP_SECRET)<32)errors.push("OTP_SECRET (minimum 32 bytes)");
 if(env.BOOTSTRAP_ADMIN==="true"){
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(env.ADMIN_EMAIL||""))errors.push("ADMIN_EMAIL");
  if(!env.ADMIN_PASSWORD||Buffer.byteLength(env.ADMIN_PASSWORD)<12||Buffer.byteLength(env.ADMIN_PASSWORD)>72)errors.push("ADMIN_PASSWORD (12–72 bytes)");
 }
 if(Boolean(env.OPENAI_API_KEY)!==Boolean(env.OPENAI_CHAT_MODEL))errors.push("OPENAI_API_KEY and OPENAI_CHAT_MODEL must be configured together");
 if(Boolean(env.OGD_API_KEY)!==Boolean(env.OGD_RESOURCE_ID))errors.push("OGD_API_KEY and OGD_RESOURCE_ID must be configured together");
 const port=Number(env.PORT||5050);
 if(!Number.isInteger(port)||port<1||port>65535)errors.push("PORT");
 if(env.PRICING_SERVICE_URL){try{const u=new URL(env.PRICING_SERVICE_URL);if(!["http:","https:"].includes(u.protocol)||u.username||u.password||u.search||u.hash)throw Error();}catch{errors.push("PRICING_SERVICE_URL");}}
 if(env.TRUST_PROXY_HOPS!==undefined&&!["0","1"].includes(env.TRUST_PROXY_HOPS))errors.push("TRUST_PROXY_HOPS (0 or 1)");
 if(env.CORS_ORIGINS){for(const s of env.CORS_ORIGINS.split(",")){try{const u=new URL(s.trim());if(!["http:","https:"].includes(u.protocol)||u.origin!==s.trim())throw Error();}catch{errors.push("CORS_ORIGINS");break;}}}
 if(errors.length)throw Error("Invalid configuration: "+errors.join(", "));
 return {port};
}
module.exports={validate};
