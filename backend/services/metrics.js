const buckets=[5,10,25,50,100,250,500,1000,2500,5000,10000,30000];
const groups=["auth","valuation","pricing","matching","knowledge","agent","operations","other_api","health","web"];
function group(path){
 if(path.startsWith("/health"))return "health";
 const m=/^\/api\/(?:v1\/)?([^/]+)/.exec(path);
 return m?(groups.includes(m[1])?m[1]:"other_api"):"web";
}
function createMetrics(){
 const data=new Map();let active=0;
 function middleware(req,res,next){
  const category=group(req.path),start=process.hrtime.bigint();active++;
  let ended=false;
  function finish(aborted){
   if(ended)return;ended=true;active--;
   const duration=Number(process.hrtime.bigint()-start)/1e6;
   const status=aborted?"aborted":String(Math.floor(res.statusCode/100))+"xx";
   const key=category+":"+status;
   let v=data.get(key);if(!v){v={category,status,count:0,sum:0,buckets:buckets.map(()=>0)};data.set(key,v);}
   v.count++;v.sum+=duration;
   buckets.forEach((b,i)=>{if(duration<=b)v.buckets[i]++;});
  }
  res.once("finish",()=>finish(false));res.once("close",()=>finish(!res.writableFinished));next();
 }
 function render(){
  const out=["# TYPE agro_http_active gauge","agro_http_active "+active,"# TYPE agro_http_duration_ms histogram"];
  for(const v of data.values()){
   const labels='group="'+v.category+'",status="'+v.status+'"';
   buckets.forEach((b,i)=>out.push('agro_http_duration_ms_bucket{'+labels+',le="'+b+'"} '+v.buckets[i]));
   out.push('agro_http_duration_ms_bucket{'+labels+',le="+Inf"} '+v.count,'agro_http_duration_ms_count{'+labels+'} '+v.count,'agro_http_duration_ms_sum{'+labels+'} '+v.sum);
  }
  return out.join("\n")+"\n";
 }
 return {middleware,render};
}
module.exports={createMetrics,group};
