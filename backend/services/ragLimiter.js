// Per-process pilot limit; replace with shared Redis quota before horizontal scaling.
function createLimiter({max=10,windowMs=60000,capacity=10000,clock=Date.now}={}){
 const users=new Map();
 return (req,res,next)=>{
  const now=clock(),id=req.user.id;
  for(const [key,v] of users)if(v.until<=now)users.delete(key);
  let v=users.get(id);
  if(!v){if(users.size>=capacity)return res.status(429).json({error:"AI capacity reached"});v={count:0,until:now+windowMs};users.set(id,v);}
  if(v.count>=max)return res.status(429).json({error:"AI request limit reached"});
  v.count++;next();
 };
}
module.exports={createLimiter};
