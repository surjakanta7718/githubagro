const test=require("node:test"),assert=require("node:assert/strict"),{validate}=require("../config/runtime");
const env={MONGODB_URI:"mongodb://localhost/test",JWT_SECRET:"x".repeat(32)};
test("configuration defaults and opt-in bootstrap",()=>assert.equal(validate(env).port,5050));
test("rejects weak secret and invalid port",()=>{assert.throws(()=>validate({...env,JWT_SECRET:"weak"}));assert.throws(()=>validate({...env,PORT:"65536"}));});
test("rejects partial provider configuration",()=>assert.throws(()=>validate({...env,OPENAI_API_KEY:"test"})));
test("bootstrap requires separate valid credentials",()=>assert.throws(()=>validate({...env,BOOTSTRAP_ADMIN:"true"})));
