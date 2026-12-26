function slot(now){return new Date(now).toISOString().slice(0,13);}
function retryDelay(attempt){return Math.min(3600000,60000*2**Math.max(0,attempt-1));}
function progress(job,page,maxPages){
 const pages=job.pages+1;
 return {pages,offset:page.nextOffset??job.offset,received:job.received+page.received,inserted:job.inserted+page.inserted,skipped:job.skipped+page.skipped,status:page.nextOffset===null?"done":pages>=maxPages?"failed":"queued",reason:page.nextOffset!==null&&pages>=maxPages?"Page cap reached; import incomplete":""};
}
module.exports={slot,retryDelay,progress};
