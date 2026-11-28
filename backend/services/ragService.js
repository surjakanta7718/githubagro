const crypto=require("node:crypto");
const Doc=require("../models/KnowledgeDocument");
const HttpError=require("./httpError");
const provider=require("./aiProvider");
const {chunkText,retrieve,validateAnswer}=require("./ragMath");
const roles=["admin","farmer","mill_owner","inspector"],languages=["en","hi","bn"];
function str(v,max){if(typeof v!=="string"||!v.trim()||v.length>max)throw new HttpError(422,"Invalid knowledge input");return v.trim();}
function sourceUrl(v){let u;try{u=new URL(str(v,1000));}catch{throw new HttpError(422,"Valid HTTPS source required");}if(u.protocol!=="https:"||u.username||u.password||u.search||u.hash)throw new HttpError(422,"HTTPS source without credentials or query required");return u.href;}
async function ingest(b,user){
 const title=str(b.title,200),text=str(b.text,24000),version=str(b.version,100),url=sourceUrl(b.sourceUrl);
 if(b.reviewed!==true||!languages.includes(b.language)||!Array.isArray(b.roles)||!b.roles.length||b.roles.some(r=>!roles.includes(r)))throw new HttpError(422,"Reviewed source, language and access roles required");
 const validUntil=new Date(b.validUntil);
 if(!Number.isFinite(validUntil.getTime())||validUntil<=new Date()||validUntil.getTime()>Date.now()+366*86400000)throw new HttpError(422,"Review expiry must be within one year");
 const digest=crypto.createHash("sha256").update(JSON.stringify([url,version,text])).digest("hex");
 if(await Doc.exists({digest}))throw new HttpError(409,"Document already indexed");
 const chunks=chunkText(text);
 const vectors=await provider.embed(chunks.map(c=>c.text));
 const d=await Doc.create({title,sourceUrl:url,version,language:b.language,roles:[...new Set(b.roles)],reviewedBy:user.id,validUntil,digest,embeddingModel:provider.EMBEDDING_MODEL,chunks:chunks.map((c,i)=>({...c,embedding:vectors[i]}))});
 return {id:d._id,title:d.title,chunkCount:chunks.length};
}
async function ask(b,user){
 const question=str(b.question,1200);
 if(!languages.includes(b.language))throw new HttpError(422,"Unsupported language");
 // Authorization before vector retrieval. No user questions or generated answers are persisted.
 const docs=await Doc.find({active:true,roles:user.role,validUntil:{$gt:new Date()},embeddingModel:provider.EMBEDDING_MODEL}).select("+chunks.embedding").limit(101).lean();
 if(docs.length>100)throw new HttpError(503,"Knowledge pilot capacity exceeded; configure indexed retrieval");
 if(!docs.length)return {answer:null,citations:[],insufficient:true};
 const [vector]=await provider.embed([question]);
 const sources=retrieve(vector,docs);
 if(!sources.length)return {answer:null,citations:[],insufficient:true};
 const value=await provider.answer(question,b.language,sources);
 return validateAnswer(value,sources)||{answer:null,citations:[],insufficient:true};
}
async function deactivate(id){if(!/^[a-f0-9]{24}$/i.test(id))throw new HttpError(400,"Invalid identifier");const r=await Doc.findByIdAndUpdate(id,{$set:{active:false}});if(!r)throw new HttpError(404,"Document not found");return {id,active:false};}
async function list(){return Doc.find().select("title sourceUrl version language roles validUntil active createdAt").sort({createdAt:-1}).limit(100).lean();}
module.exports={ingest,ask,deactivate,list};
