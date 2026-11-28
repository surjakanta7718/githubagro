const {createSharedLimiter}=require("./sharedLimiter");
function createLimiter({max=10,windowMs=60000}={}){
 return createSharedLimiter({scope:max===3?"agent":"knowledge",max,windowMs});
}
module.exports={createLimiter};
