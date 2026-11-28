// Deliberately restricted to isolated loopback targets; never run against production.
import {performance} from "node:perf_hooks";
const base=process.env.LOAD_BASE_URL||"http://127.0.0.1:8080";
const u=new URL(base);
if(u.protocol!=="http:"||!["127.0.0.1","localhost"].includes(u.hostname)||u.username||u.password||u.pathname!=="/"||u.search||u.hash)throw Error("Loopback origin only");
const count=Number(process.env.LOAD_REQUESTS||300),concurrency=Number(process.env.LOAD_CONCURRENCY||10);
if(!Number.isInteger(count)||count<1||count>10000||!Number.isInteger(concurrency)||concurrency<1||concurrency>50)throw Error("Invalid bounded test configuration");
let cursor=0,failures=0;const times=[],start=performance.now();
await Promise.all(Array.from({length:concurrency},async()=>{while(cursor<count){cursor++;const t=performance.now();try{const r=await fetch(u.origin+"/health/live",{signal:AbortSignal.timeout(5000)});await r.text();if(!r.ok)failures++;}catch{failures++;}finally{times.push(performance.now()-t);}}}));
times.sort((a,b)=>a-b);const percentile=p=>times[Math.ceil(times.length*p)-1];
const report={requests:count,concurrency,failures,p50Ms:percentile(.5),p95Ms:percentile(.95),p99Ms:percentile(.99),requestsPerSecond:count/((performance.now()-start)/1000)};
console.log(JSON.stringify(report,null,2));
if(failures||report.p95Ms>1000)process.exitCode=1;
