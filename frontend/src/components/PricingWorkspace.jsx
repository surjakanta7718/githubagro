import React,{useEffect,useState} from "react";
import * as api from "../services/api";
import "./PricingWorkspace.css";
import {EconomicPricingLab,MarketHistoryPanel} from "./EconomicPricingLab";
const money=n=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"}).format(Number(n));
const errorText=e=>e.response?.data?.error||"Request failed. Please retry.";
const alive=p=>p.active&&!p.settledAt&&new Date(p.expiresAt)>new Date();
function Fields({spec,submit,title,disabled=false}) {
  const [data,setData]=useState({});
  return <form className="price-form" onSubmit={e=>{e.preventDefault();submit(Object.fromEntries(spec.map(([k,l,t])=>[k,t==="number"?Number(data[k]):data[k]])));}}>
    <h4>{title}</h4><div className="price-fields">{spec.map(([k,label,type,options])=><label key={k}>{label}{options?<select required value={data[k]??""} onChange={e=>setData({...data,[k]:e.target.value})}><option value="">Select…</option>{options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select>:<input required type={type||"text"} step={type==="number"?"any":undefined} value={data[k]??""} onChange={e=>setData({...data,[k]:e.target.value})}/>}</label>)}</div>
    <button disabled={disabled} type="submit">Submit</button>
  </form>;
}
export function ProposalPanel({role,inspectionId,onSettled}) {
  const [items,setItems]=useState([]),[error,setError]=useState(""),[busy,setBusy]=useState(false),[detail,setDetail]=useState(null),[code,setCode]=useState(null),[otp,setOtp]=useState({});
  async function refresh(){const r=await api.listSettlementProposals();setItems(r.data.data);}
  useEffect(()=>{let active=true;api.listSettlementProposals().then(r=>{if(active)setItems(r.data.data);}).catch(e=>{if(active)setError(errorText(e));});return()=>{active=false;};},[]);
  async function act(fn){if(busy)return;setBusy(true);setError("");try{await fn();await refresh();}catch(e){setError(errorText(e));}finally{setBusy(false);}}
  const rows=items.filter(p=>!inspectionId||String(p.inspectionId)===String(inspectionId));
  return <section className="price-panel"><div className="price-heading"><h3>Settlement proposals</h3><button disabled={busy} onClick={()=>act(async()=>{})}>Refresh</button></div>
    {error&&<p role="alert" className="error-message">{error}</p>}
    {!rows.length&&<p>No proposals yet. Await a reviewed quotation.</p>}
    {rows.map(p=><article className="price-card" key={p._id}><div className="price-heading"><strong>{money(p.ratePaise/100)}/kg</strong><span>{p.settledAt?"Completed":alive(p)?"Active":"Expired or superseded"}</span></div>
      <p>Quantity: {p.quantityGrams/1000} kg · Gross amount: <strong>{money(p.amountPaise/100)}</strong></p>
      <p>Farmer: {p.farmerApprovedAt?"Approved":"Pending"} · Mill: {p.buyerApprovedAt?"Approved":"Pending"}</p><p>Expires: {new Date(p.expiresAt).toLocaleString()}</p>
      <button disabled={busy} onClick={()=>act(async()=>{const r=await api.getPriceQuote(p.quoteId);setDetail({id:p._id,q:r.data.data});})}>View calculation</button>
      {detail?.id===p._id&&<QuoteDetails quote={detail.q}/>}
      {alive(p)&&["farmer","mill_owner"].includes(role)&&!(role==="farmer"?p.farmerApprovedAt:p.buyerApprovedAt)&&<button disabled={busy} onClick={()=>{if(window.confirm("Approve these exact quantity, rate and gross amount terms?"))act(()=>api.approveSettlementProposal(p._id));}}>Approve terms</button>}
      {alive(p)&&role==="farmer"&&p.farmerApprovedAt&&p.buyerApprovedAt&&<button disabled={busy} onClick={()=>act(async()=>{const r=await api.issueInspectionOtp(p.offerId);setCode({id:p._id,...r.data});})}>Generate verification code</button>}
      {alive(p)&&code?.id===p._id&&<p role="status">Code: <strong>{code.otp}</strong> · expires {new Date(code.expiresAt).toLocaleTimeString()}. Share only with your assigned inspector after checking the terms. <button onClick={()=>setCode(null)}>Hide</button></p>}
      {alive(p)&&role==="inspector"&&p.farmerApprovedAt&&p.buyerApprovedAt&&<form onSubmit={e=>{e.preventDefault();if(window.confirm("Complete this approved transaction?"))act(async()=>{await api.completeInspection(p.inspectionId,{transactionStatus:"accept",proposalId:p._id,otpFromFarmer:otp[p._id]});setOtp({});onSettled?.();});}}><label>Farmer verification code <input required pattern="[0-9]{6}" inputMode="numeric" maxLength={6} autoComplete="off" value={otp[p._id]||""} onChange={e=>setOtp({...otp,[p._id]:e.target.value})}/></label><button disabled={busy}>Complete approved transaction</button></form>}
    </article>)}
  </section>;
}
function QuoteDetails({quote}){const r=quote.result||{};return <div className="price-detail"><p>Market reference: {money(r.marketReferenceRate)}/kg · Normalized rate: {money(r.normalizedRate)}/kg</p><p>Reference-quality weight: {r.normalizedWeightKg} kg · Markets: {r.marketCount} · Policy: {quote.inputs?.policyVersion}</p><p>Physical adjustment: {((Number(r.physicalFactor)-1)*100).toFixed(2)}% · Observed spread: {money(r.referenceSpread?.min)}–{money(r.referenceSpread?.max)}/kg</p><p>Flagged markets: {(r.flaggedMarkets||[]).length} · Engine: {r.engineVersion}</p>{(r.warnings||[]).map(w=><p key={w}>{w}</p>)}</div>;}
export function QualityReportPanel({inspection}) {
  const [catalog,setCatalog]=useState([]),[reports,setReports]=useState([]),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  const id=inspection._id,crop=inspection.offerId?.requirementId?.cropId?._id;
  useEffect(()=>{let active=true;Promise.all([api.getPricingCatalog(),api.listQualityReports(id)]).then(([a,b])=>{if(active){setCatalog(a.data.data.varieties);setReports(b.data.data);}}).catch(e=>{if(active)setError(errorText(e));});return()=>{active=false;};},[id]);
  return <section className="price-panel"><h3>Measured crop quality</h3>{error&&<p role="alert">{error}</p>}<p>Use measured values and a genuine evidence reference. Coordinates are reported, not independently verified.</p>
    <Fields title="New quality report" disabled={busy} spec={[["varietyId","Crop variety","text",catalog.filter(v=>String(v.cropId)===String(crop)).map(v=>({value:v._id,label:v.name}))],["quantityKg","Weight (kg)","number"],["actualMoisturePct","Moisture (%)","number"],["actualForeignMatterPct","Foreign matter (%)","number"],["latitude","Latitude","number"],["longitude","Longitude","number"],["evidenceReference","Evidence reference"]]} submit={async data=>{setBusy(true);setError("");try{await api.createQualityReport(id,data);setReports((await api.listQualityReports(id)).data.data);}catch(e){setError(errorText(e));}finally{setBusy(false);}}}/>
    {reports.map(r=><p key={r._id}>{r.quantityKg} kg · moisture {r.actualMoisturePct}% · foreign matter {r.actualForeignMatterPct}% · {new Date(r.createdAt).toLocaleString()}</p>)}
  </section>;
}
export function AdminPricingPanel(){
  const [catalog,setCatalog]=useState({varieties:[],policies:[]}),[crops,setCrops]=useState([]),[inspections,setInspections]=useState([]),[reports,setReports]=useState([]),[selected,setSelected]=useState(""),[quote,setQuote]=useState(null),[error,setError]=useState(""),[status,setStatus]=useState(""),[busy,setBusy]=useState(false),[offset,setOffset]=useState(0);
  async function refresh(){const [a,b,c]=await Promise.all([api.getPricingCatalog(),api.getAllCrops(),api.getAllInspections()]);setCatalog(a.data.data);setCrops(b.data);setInspections(c.data);}
  useEffect(()=>{refresh().catch(e=>setError(errorText(e)));},[]);
  async function act(fn,refreshCatalog=false){if(busy)return;setBusy(true);setError("");setStatus("");try{await fn();if(refreshCatalog)await refresh();}catch(e){setError(errorText(e));}finally{setBusy(false);}}
  const opts=catalog.varieties.map(v=>({value:v._id,label:v.name+" / "+v.commodityLabel+" / "+v.varietyLabel}));
  return <section className="price-panel"><h3>Pricing administration</h3><p>Review comparable market data and approved quality specifications before publishing a proposal. No live data is fabricated.</p>{error&&<p role="alert" className="error-message">{error}</p>}{status&&<p role="status">{status}</p>}
    <button disabled={busy} onClick={()=>act(refresh)}>Refresh catalog</button>
    <Fields title="Register crop variety" disabled={busy} spec={[["cropId","Crop","text",crops.map(c=>({value:c._id,label:c.name}))],["name","Display name"],["commodityLabel","Exact source commodity"],["varietyLabel","Exact source variety"]]} submit={d=>act(async()=>{await api.createVariety(d);setStatus("Variety saved");},true)}/>
    <Fields title="Register verified market coordinates" disabled={busy} spec={[["state","Source state"],["district","Source district"],["name","Source market name"],["latitude","Latitude","number"],["longitude","Longitude","number"]]} submit={d=>act(async()=>{await api.createPricingMarket(d);setStatus("Market saved");})}/>
    <Fields title="Versioned quality policy" disabled={busy} spec={[["varietyId","Variety","text",opts],["grade","Exact source grade"],["version","Policy version"],["sourceReference","Reviewed standards reference"],["referenceMoisturePct","Reference moisture (%)","number"],["referenceForeignMatterPct","Reference foreign matter (%)","number"],["maxMoisturePct","Maximum moisture (%)","number"],["maxForeignMatterPct","Maximum foreign matter (%)","number"]]} submit={d=>act(async()=>{await api.createQualityPolicy(d);setStatus("Policy saved");},true)}/>
    <div className="price-form"><h4>Market data import</h4><label>Page offset <input type="number" min="0" step="100" value={offset} onChange={e=>setOffset(e.target.value)}/></label><button disabled={busy} onClick={()=>act(async()=>{const r=(await api.importMarketPage(Number(offset))).data.data;setStatus("Received "+r.received+", inserted "+r.inserted+", skipped "+r.skipped);if(r.nextOffset!==null)setOffset(r.nextOffset);})}>Import page</button></div>
    <MarketHistoryPanel catalog={catalog}/>
    <Fields title="Provision inspector" disabled={busy} spec={[["name","Name"],["email","Email","email"],["phone","Phone"],["address","Address"],["password","Initial password","password"]]} submit={d=>act(async()=>{await api.provisionInspector(d);setStatus("Inspector created; share credentials securely.");})}/>
    <div className="price-form"><h4>Generate independent quotation</h4><label>Inspection <select value={selected} disabled={busy} onChange={e=>{const id=e.target.value;setSelected(id);setReports([]);setQuote(null);if(id)act(async()=>setReports((await api.listQualityReports(id)).data.data));}}><option value="">Select…</option>{inspections.filter(i=>!i.isTransactionCompleted).map(i=><option key={i._id} value={i._id}>{i._id} / {i.inspectorId?.name}</option>)}</select></label>
      {selected&&<Fields key={selected} title="Select report and reviewed policy" disabled={busy} spec={[["reportId","Report","text",reports.map(r=>({value:r._id,label:r.quantityKg+" kg / "+r.actualMoisturePct+"% moisture / "+r._id}))],["policyId","Policy","text",catalog.policies.map(p=>({value:p._id,label:p.grade+" / "+p.version+" / "+p.varietyId}))]]} submit={d=>act(async()=>{setQuote((await api.createPriceQuote(d)).data.data);})}/>}
      {quote&&<><QuoteDetails quote={quote}/><EconomicPricingLab key={quote._id} quote={quote}/><p>Gross amount: {money(quote.result.grossAmount)} · Expires: {new Date(quote.expiresAt).toLocaleString()}</p><button disabled={busy} onClick={()=>{if(window.confirm("Publish this reviewed independent valuation for both parties to approve? This supersedes earlier proposals."))act(async()=>{await api.createSettlementProposal(quote._id);setStatus("Proposal published. Refresh proposals below.");setQuote(null);});}}>Publish settlement proposal</button></>}
    </div><ProposalPanel role="admin"/>
  </section>;
}
