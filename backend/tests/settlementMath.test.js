const test=require("node:test");
const assert=require("node:assert/strict");
const {terms}=require("../services/settlementMath");
test("exact paise and gram calculation",()=>assert.deepEqual(terms("1000.125","24.29"),{quantityGrams:1000125,ratePaise:2429,amountPaise:2429304}));
test("rejects excess precision and invalid amounts",()=>{for(const [q,r] of [["1.0001","20"],["1","20.001"],["0","20"],["1","-1"]])assert.throws(()=>terms(q,r));});
test("rounds half paise upward",()=>assert.equal(terms("0.005","1.00").amountPaise,1));
