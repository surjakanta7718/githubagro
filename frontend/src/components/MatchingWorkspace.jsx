import React,{useEffect,useState} from "react";
import {matchingVarieties,updateMatchingProfile,recommendMills,createSellOffer} from "../services/api";
import "./PricingWorkspace.css";
const money=n=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"}).format(n);
const err=e=>e.response?.data?.error||"Request failed";
function Form({fields,varieties,submit,busy,confirmUnits=false}){
 const [data,setData]=useState({}),[confirmed,setConfirmed]=useState(false);
 return <form onSubmit={e=>{e.preventDefault();submit({varietyId:data.varietyId,...Object.fromEntries(fields.map(([k])=>[k,Number(data[k])])),...(confirmUnits?{confirmKgAndInr:confirmed}:{})});}}>
 <div className="price-fields"><label>Crop variety<select required value={data.varietyId||""} onChange={e=>setData({...data,varietyId:e.target.value})}><option value="">Select…</option>{varieties.map(v=><option key={v._id} value={v._id}>{v.name}</option>)}</select></label>{fields.map(([k,label,min,max])=><label key={k}>{label}<input required type="number" step="any" min={min} max={max} value={data[k]??""} onChange={e=>setData({...data,[k]:e.target.value})}/></label>)}</div>
 {confirmUnits&&<label><input required type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>I confirm this requirement uses kilograms and INR/kg.</label>}<button disabled={busy}>Submit</button></form>;
}
const coords=[["latitude","Latitude",-90,90],["longitude","Longitude",-180,180]];
export function MillMatchingProfile({requirement}){
 const [varieties,setVarieties]=useState([]),[error,setError]=useState(""),[status,setStatus]=useState(""),[busy,setBusy]=useState(false);
 useEffect(()=>{matchingVarieties().then(r=>setVarieties(r.data.data)).catch(e=>setError(err(e)));},[]);
 return <details className="price-panel"><summary>Configure procurement matching</summary><p>Only explicitly unit-confirmed demands appear in matching.</p><Form varieties={varieties.filter(v=>String(v.cropId)===String(requirement.cropId?._id))} fields={[...coords,["maxMoisturePct","Maximum moisture (%)",0,40],["maxForeignMatterPct","Maximum foreign matter (%)",0,30]]} confirmUnits busy={busy} submit={async d=>{setBusy(true);setError("");setStatus("");try{await updateMatchingProfile(requirement._id,d);setStatus("Matching profile saved");}catch(e){setError(err(e));}finally{setBusy(false);}}}/>{error&&<p role="alert">{error}</p>}{status&&<p role="status">{status}</p>}</details>;
}
export function FarmerMatching({onOffer}){
 const [varieties,setVarieties]=useState([]),[result,setResult]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false),[quantity,setQuantity]=useState(0);
 useEffect(()=>{matchingVarieties().then(r=>setVarieties(r.data.data)).catch(e=>setError(err(e)));},[]);
 return <section className="price-panel"><h3>Find suitable mills</h3><p>Enter estimated crop quality and transport assumptions. No location is collected automatically.</p><Form varieties={varieties} fields={[["quantityKg","Quantity (kg)",0.001,1000000],["moisturePct","Moisture (%)",0,40],["foreignMatterPct","Foreign matter (%)",0,30],...coords,["maxDistanceKm","Maximum distance (km)",1,500],["fixedTransportCost","Fixed transport cost (₹)",0,1000000],["transportCostPerKm","Transport cost (₹/km)",0,100000]]} busy={busy} submit={async d=>{setBusy(true);setResult(null);setError("");try{setResult((await recommendMills(d)).data.data);setQuantity(d.quantityKg);}catch(e){setError(err(e));}finally{setBusy(false);}}}/>
 {error&&<p role="alert">{error}</p>}{result&&<><p>{result.eligibleCount} eligible requirements</p>{result.warnings.map(w=><p key={w}>{w}</p>)}{result.results.map(r=><article className="price-card" key={r.requirementId}><h4>{r.millName} · score {r.score}/100</h4><p>Indicative rate: {money(r.expectedRate)}/kg · {r.distanceKm} km straight-line</p><p>Estimated transport: {money(r.estimatedTransportCost)} · estimated net: <strong>{money(r.estimatedNetProceeds)}</strong></p><p>Available demand: {r.availableQuantityKg} kg · recorded completed proposals: {r.history.completed}</p><button disabled={busy} onClick={async()=>{if(!window.confirm("Submit an offer for "+quantity+" kg? The indicated rate is not guaranteed."))return;setBusy(true);try{await createSellOffer({requirementId:r.requirementId,approxQuantitySell:quantity});onOffer?.();}catch(e){setError(err(e));}finally{setBusy(false);}}}>Submit sell offer</button></article>)}</>}</section>;
}
