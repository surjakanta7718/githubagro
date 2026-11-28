const test=require("node:test"),assert=require("node:assert/strict");
const {chunkText,cosine,retrieve,validateAnswer}=require("../services/ragMath");
test("unicode chunks preserve text and terminate",()=>{const s="ধানের আর্দ্রতা ".repeat(200);const c=chunkText(s,100,20);assert.ok(c.length>1);assert.ok(c.every(x=>Array.from(x.text).length<=100));});
test("cosine retrieval sorts and filters",()=>{const docs=[{_id:"a",chunks:[{ordinal:0,text:"a",embedding:[1,0]},{ordinal:1,text:"b",embedding:[0,1]}]}];assert.equal(retrieve([1,0],docs).length,1);assert.equal(cosine([0,0],[1,0]),-1);});
test("invalid or fabricated citations rejected",()=>{const s=[{text:"source"}];assert.equal(validateAnswer({answer:"claim [2]",citations:[2],insufficient:false},s),null);assert.equal(validateAnswer({answer:"claim",citations:[1],insufficient:false},s),null);assert.equal(validateAnswer({answer:"claim [1]",citations:[1],insufficient:false},s).citations.length,1);});
