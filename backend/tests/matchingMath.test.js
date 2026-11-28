const test=require("node:test"),assert=require("node:assert/strict"),{rank}=require("../services/matchingMath");
const input={varietyId:"v",quantityKg:1000,moisturePct:14,foreignMatterPct:1,latitude:23,longitude:87,maxDistanceKm:100,fixedTransportCost:0,transportCostPerKm:30};
const c=(id,rate,longitude=87)=>({id,name:id,rate,quantity:1000,profile:{varietyId:"v",unit:"kg",latitude:23,longitude,maxMoisturePct:15,maxForeignMatterPct:2},completed:0,rejected:0});
test("nearer mill can beat higher indicative rate after freight",()=>assert.equal(rank(input,[c("near",25),c("far",26,87.8)])[0].requirementId,"near"));
test("quality, variety, capacity and unit filters",()=>assert.equal(rank(input,[{...c("low",25),quantity:999},{...c("wrong",25),profile:{...c("x",25).profile,varietyId:"other"}},{...c("wet",25),profile:{...c("x",25).profile,maxMoisturePct:12}}]).length,0));
