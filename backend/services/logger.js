function log(level,event,fields={}){
 const record={timestamp:new Date().toISOString(),level,event,...fields};
 (level==="error"?console.error:console.log)(JSON.stringify(record));
}
module.exports={log};
