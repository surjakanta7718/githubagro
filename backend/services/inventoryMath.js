const HttpError=require("./httpError");
function grams(kg){
 if(typeof kg!=="number"||!Number.isFinite(kg)||kg<0||kg>1000000)throw new HttpError(422,"Invalid quantity in kilograms");
 const s=String(kg);
 if(!/^\d+(\.\d{1,3})?$/.test(s))throw new HttpError(422,"Quantity must have at most three decimal places");
 const [a,b=""]=s.split(".");
 return Number(a)*1000+Number(b.padEnd(3,"0"));
}
module.exports={grams};
