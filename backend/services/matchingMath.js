const weights=Object.freeze({net:35,distance:20,quality:20,quantity:15,reliability:10});
function distance(a,b){const rad=x=>x*Math.PI/180;const h=Math.sin(rad(b.latitude-a.latitude)/2)**2+Math.cos(rad(a.latitude))*Math.cos(rad(b.latitude))*Math.sin(rad(b.longitude-a.longitude)/2)**2;return 6371*2*Math.asin(Math.sqrt(Math.min(1,h)));}
function rank(input,candidates){
 const eligible=[];
 for(const c of candidates){
  const p=c.profile;
  if(!p||p.unit!=="kg"||String(p.varietyId)!==input.varietyId||![p.latitude,p.longitude,p.maxMoisturePct,p.maxForeignMatterPct,c.quantity,c.rate].every(Number.isFinite)||c.quantity<input.quantityKg||c.rate<=0||input.moisturePct>p.maxMoisturePct||input.foreignMatterPct>p.maxForeignMatterPct)continue;
  const km=distance(input,p);if(km>input.maxDistanceKm)continue;
  const transport=input.fixedTransportCost+km*input.transportCostPerKm;
  const net=c.rate*input.quantityKg-transport;
  if(net<=0)continue;
  eligible.push({...c,km,transport,net});
 }
 const maxNet=Math.max(1,...eligible.map(c=>c.net));
 return eligible.map(c=>{
  const components={net:c.net/maxNet,distance:1-c.km/input.maxDistanceKm,quality:1,quantity:1,reliability:(c.completed+2)/(c.completed+c.rejected+4)};
  const score=Object.keys(weights).reduce((s,k)=>s+weights[k]*components[k],0);
  const round=n=>Math.round(n*100)/100;
  return {requirementId:c.id,millName:c.name,expectedRate:c.rate,availableQuantityKg:c.quantity,distanceKm:round(c.km),estimatedTransportCost:round(c.transport),estimatedNetProceeds:round(c.net),score:round(score),components,history:{completed:c.completed,rejected:c.rejected}};
 }).sort((a,b)=>b.score-a.score||b.estimatedNetProceeds-a.estimatedNetProceeds||a.requirementId.localeCompare(b.requirementId));
}
module.exports={rank,weights,distance};
