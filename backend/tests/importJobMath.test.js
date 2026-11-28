const test=require("node:test"),assert=require("node:assert/strict"),{slot,retryDelay,progress}=require("../services/importJobMath");
test("hourly idempotency slot",()=>assert.equal(slot("2026-01-02T12:34:00Z"),"2026-01-02T12"));
test("retry bounded",()=>assert.equal(retryDelay(100),3600000));
test("page cap explicitly incomplete",()=>{const j={pages:0,offset:0,received:0,inserted:0,skipped:0};const p={received:100,inserted:2,skipped:98,nextOffset:100};assert.equal(progress(j,p,1).status,"failed");assert.equal(progress(j,{...p,nextOffset:null},1).status,"done");});
