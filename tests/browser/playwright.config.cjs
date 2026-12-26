const {defineConfig}=require("@playwright/test");
module.exports=defineConfig({testDir:".",testMatch:"smoke.spec.cjs",workers:1,retries:0,timeout:30000,use:{browserName:"chromium",headless:true,trace:"retain-on-failure"},reporter:"list"});
