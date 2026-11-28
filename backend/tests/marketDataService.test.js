const test=require("node:test");
const assert=require("node:assert/strict");
const {parseRow}=require("../services/marketDataService");
const row={state:"West Bengal",district:"Burdwan",market:"Market A",commodity:"Paddy",variety:"Common",grade:"FAQ",arrival_date:"01/01/2025",modal_price:"2600"};
test("source row normalized and deterministic",()=>{const a=parseRow(row);assert.equal(a.state,"west bengal");assert.equal(a.observedAt.toISOString(),"2024-12-31T18:30:00.000Z");assert.equal(a.sourceDigest,parseRow(row).sourceDigest);});
test("invalid dates and prices rejected",()=>{assert.throws(()=>parseRow({...row,arrival_date:"31/02/2025"}));assert.throws(()=>parseRow({...row,modal_price:"-1"}));});
