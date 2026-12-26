const test=require("node:test"),assert=require("node:assert/strict");
const {summarize}=require("../services/marketHistoryMath");
test("daily median uses distinct markets and excludes conflicts",()=>{
 const r=(id,p)=>({marketId:{_id:id},modalPrice:p,observedAt:"2026-01-01T20:00:00Z"});
 assert.deepEqual(summarize([r("a",2500),r("a",2500),r("b",2700),r("c",3000),r("c",3100)]),[{date:"2026-01-02",marketCount:2,conflictingMarkets:1,median:26,min:25,max:27}]);
});
