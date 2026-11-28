const HttpError=require("./httpError");
function scaled(value,places,label){
  const s=String(value);
  if(!new RegExp("^\\d{1,9}(\\.\\d{1,"+places+"})?$").test(s)) throw new HttpError(422,"Invalid "+label+" precision");
  const [whole,fraction=""]=s.split(".");
  const n=Number(whole)*10**places+Number(fraction.padEnd(places,"0"));
  if(!Number.isSafeInteger(n)||n<=0)throw new HttpError(422,"Invalid "+label);
  return n;
}
function terms(quantity,rate){
  const quantityGrams=scaled(quantity,3,"quantity"),ratePaise=scaled(rate,2,"rate");
  const amount=(BigInt(quantityGrams)*BigInt(ratePaise)+500n)/1000n;
  if(amount<=0n||amount>BigInt(Number.MAX_SAFE_INTEGER))throw new HttpError(422,"Invalid settlement amount");
  return {quantityGrams,ratePaise,amountPaise:Number(amount)};
}
module.exports={terms};
