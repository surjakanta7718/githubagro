const test=require("node:test"),assert=require("node:assert/strict"),{grams}=require("../services/inventoryMath");
test("exact decimal quantity conversion",()=>{assert.equal(grams(0.001),1);assert.equal(grams(1000.125),1000125);assert.equal(grams(0),0);});
test("rejects ambiguous precision and invalid quantity",()=>{for(const q of [-1,NaN,0.0001,"100",1000001])assert.throws(()=>grams(q));});
