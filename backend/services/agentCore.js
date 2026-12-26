// Bounded read-only orchestration. Model chooses tools, never supplies identity or writes.
const HttpError=require("./httpError");
const ALL=["farmer","mill_owner","inspector","admin"];
const defs={
 list_proposals:{roles:ALL,description:"List the user's recent authorized settlement proposals",params:{}},
 explain_quote:{roles:ALL,description:"Read the specific user-selected quotation and its mathematical quality adjustments",params:{}},
 find_mills:{roles:["farmer"],description:"Rank mills using the structured matching inputs provided by the user",params:{}},
 search_knowledge:{roles:ALL,description:"Answer the original question using reviewed agricultural knowledge and citations",params:{}},
 market_history:{roles:["admin"],description:"Retrieve descriptive historical market prices for the user-selected variety and grade",params:{}},
 economic_scenario:{roles:["admin"],description:"Calculate hypothetical milling economics for the selected quotation and supplied assumptions",params:{}}
};
function toolsFor(role,context){
 return Object.entries(defs).filter(([name,d])=>d.roles.includes(role)&&
 (name!=="explain_quote"||context.quoteId)&&
 (name!=="find_mills"||context.matching)&&
 (name!=="market_history"||context.history)&&
 (name!=="economic_scenario"||(context.quoteId&&context.economics)))
 .map(([name,d])=>({type:"function",function:{name,description:d.description,parameters:{type:"object",properties:d.params,additionalProperties:false}}}));
}
async function runAgent({question,language,user,context={},choose,execute,clock=Date.now}){
 const allowed=toolsFor(user.role,context),names=new Set(allowed.map(t=>t.function.name));
 const started=clock(),results=[],used=new Set();
 // Planner gets only original question, language, role, available tool descriptions and completion statuses.
 // No private quote/matching result is transmitted to the planner.
 for(let step=0;step<3;step++){
   if(clock()-started>=45000)break;
   const available=allowed.filter(t=>!used.has(t.function.name));
   if(!available.length)break;
   const pick=await choose({question,language,tools:available,completed:results.map(r=>({tool:r.tool,status:r.status}))});
   if(pick===null)break;
   if(!pick||typeof pick.name!=="string"||!names.has(pick.name)||used.has(pick.name)||typeof pick.args!=="object"||pick.args===null||Array.isArray(pick.args)||Object.keys(pick.args).length)throw new HttpError(422,"Invalid or unauthorized AI tool selection");
   if(clock()-started>=45000)break;
   used.add(pick.name);
   try{const data=await execute(pick.name,context,user,question,language);results.push({tool:pick.name,status:"ok",data});}
   catch(e){results.push({tool:pick.name,status:"unavailable",message:[400,403,404,409,422].includes(e.status)?"Required authorized data or valid inputs unavailable":"Service unavailable"});}
 }
 return {version:"1.0.0",readOnly:true,results,insufficient:!results.some(r=>r.status==="ok"),elapsedMs:clock()-started};
}
module.exports={toolsFor,runAgent};
