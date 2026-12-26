function chunkText(text,size=1200,overlap=180){
 if(typeof text!=="string"||!text.trim()||size<=overlap||overlap<0)throw Error("Invalid document text or chunk size");
 const chars=Array.from(text.trim()), chunks=[];
 let start=0;
 while(start<chars.length){
  let end=Math.min(start+size,chars.length);
  if(end<chars.length){let boundary=end;while(boundary>start+size*.65&&!/\s/u.test(chars[boundary-1]))boundary--;if(boundary>start+size*.65)end=boundary;}
  chunks.push({ordinal:chunks.length,text:chars.slice(start,end).join("").trim()});
  if(end===chars.length)break;start=end-overlap;
 }
 return chunks;
}
function cosine(a,b){
 if(!Array.isArray(a)||!Array.isArray(b)||!a.length||a.length!==b.length)return -1;
 let dot=0,aa=0,bb=0;
 for(let i=0;i<a.length;i++){if(!Number.isFinite(a[i])||!Number.isFinite(b[i]))return -1;dot+=a[i]*b[i];aa+=a[i]*a[i];bb+=b[i]*b[i];}
 return aa&&bb?dot/Math.sqrt(aa*bb):-1;
}
function retrieve(queryVector,docs,{threshold=.35,limit=5}={}){
 return docs.flatMap(d=>d.chunks.map(c=>({documentId:String(d._id),title:d.title,sourceUrl:d.sourceUrl,version:d.version,language:d.language,ordinal:c.ordinal,text:c.text,score:cosine(queryVector,c.embedding)}))).filter(c=>c.score>=threshold).sort((a,b)=>b.score-a.score||a.documentId.localeCompare(b.documentId)||a.ordinal-b.ordinal).slice(0,limit);
}
function validateAnswer(value,sources){
 if(!value||typeof value.answer!=="string"||value.answer.length>6000||!Array.isArray(value.citations)||typeof value.insufficient!=="boolean")return null;
 if(value.insufficient)return {answer:null,citations:[],insufficient:true};
 if(!value.answer.trim()||!value.citations.length||value.citations.some(i=>!Number.isInteger(i)||i<1||i>sources.length))return null;
 const ids=[...new Set(value.citations)];
 const markers=[...value.answer.matchAll(/\[(\d+)\]/g)].map(m=>Number(m[1]));
 if(!markers.length||markers.some(i=>!ids.includes(i))||ids.some(i=>!markers.includes(i)))return null;
 return {answer:value.answer,citations:ids.map(i=>({number:i,...sources[i-1]})),insufficient:false};
}
module.exports={chunkText,cosine,retrieve,validateAnswer};
