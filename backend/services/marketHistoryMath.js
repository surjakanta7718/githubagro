// Descriptive history, not a forecast or a farm-gate price estimate.
function summarize(rows){
  const days=new Map();
  for(const r of rows){
    if(!r.marketId)continue;
    const price=Number(r.modalPrice)/100;
    if(!Number.isFinite(price)||price<=0)continue;
    const day=new Date(new Date(r.observedAt).getTime()+19800000).toISOString().slice(0,10);
    if(!days.has(day))days.set(day,new Map());
    const markets=days.get(day),key=String(r.marketId._id);
    if(!markets.has(key))markets.set(key,new Set());
    markets.get(key).add(price);
  }
  return [...days].sort(([a],[b])=>a.localeCompare(b)).map(([date,markets])=>{
    let conflicts=0;const prices=[];
    for(const values of markets.values()){if(values.size!==1){conflicts++;continue;}prices.push([...values][0]);}
    prices.sort((a,b)=>a-b);
    const n=prices.length,mid=Math.floor(n/2);
    return {date,marketCount:n,conflictingMarkets:conflicts,median:n?(n%2?prices[mid]:(prices[mid-1]+prices[mid])/2):null,min:n?prices[0]:null,max:n?prices[n-1]:null};
  });
}
module.exports={summarize};
