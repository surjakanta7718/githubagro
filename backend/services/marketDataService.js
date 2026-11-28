const crypto = require("node:crypto");
const HttpError = require("./httpError");
function label(v) { if(typeof v!=="string" || !v.trim() || v.length>200) throw new HttpError(422,"Invalid market label"); return v.trim().toLowerCase(); }
function parseDate(v) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v || "");
  if (!m) throw new HttpError(422,"Invalid arrival date");
  const [,d,mo,y]=m;
  const t=new Date(y+"-"+mo+"-"+d+"T00:00:00+05:30");
  if (!Number.isFinite(t.getTime()) || new Date(t.getTime()+19800000).toISOString().slice(0,10)!==y+"-"+mo+"-"+d || t>Date.now()) throw new HttpError(422,"Invalid arrival date");
  return t;
}
function parseRow(row) {
  const modalPrice=String(row.modal_price ?? "").trim();
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(modalPrice) || Number(modalPrice)<=0) throw new HttpError(422,"Invalid modal price");
  const result={state:label(row.state),district:label(row.district),market:label(row.market),commodity:label(row.commodity),variety:label(row.variety),grade:label(row.grade),observedAt:parseDate(row.arrival_date),modalPrice};
  return {...result,sourceDigest:crypto.createHash("sha256").update(JSON.stringify(result)).digest("hex")};
}
async function fetchPage(offset=0) {
  const key=process.env.OGD_API_KEY, resource=process.env.OGD_RESOURCE_ID;
  if(!key || !/^[a-f0-9-]{36}$/i.test(resource || "")) throw new HttpError(503,"Configure OGD API key and resource ID");
  const url=new URL("https://api.data.gov.in/resource/"+resource);
  url.search=new URLSearchParams({"api-key":key,format:"json",limit:"100",offset:String(offset)});
  let body;
  try { const r=await fetch(url,{signal:AbortSignal.timeout(15000),redirect:"error"}); if(!r.ok) throw Error(); body=await r.json(); } catch { throw new HttpError(503,"Government market feed unavailable"); }
  if(!Array.isArray(body.records)) throw new HttpError(503,"Unexpected market feed format");
  return body.records;
}
module.exports={parseRow,fetchPage,label};
