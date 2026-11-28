const {test,expect}=require("@playwright/test");
const base="http://127.0.0.1:8080";
test("protected route redirects and login form is accessible",async({page})=>{
 await page.goto(base+"/farmer");
 await expect(page).toHaveURL(/\/login$/);
 await expect(page.getByRole("heading",{name:"Login"})).toBeVisible();
 await expect(page.getByLabel("Email:")).toBeVisible();
 await expect(page.getByLabel("Password:")).toBeVisible();
});
test("admin can log in, access pricing and knowledge, and logout",async({page})=>{
 await page.goto(base+"/login");
 await page.getByLabel("Email:").fill("admin@example.test");
 await page.getByLabel("Password:").fill("CI-only-password-123!");
 await page.getByRole("button",{name:"Login",exact:true}).click();
 await expect(page).toHaveURL(/\/dashboard$/);
 await page.getByRole("button",{name:"Admin Dashboard",exact:true}).click();
 await expect(page).toHaveURL(/\/admin$/);
 await page.getByRole("button",{name:"Pricing & Settlement",exact:true}).click();
 await expect(page.getByRole("heading",{name:"Pricing administration"})).toBeVisible();
 await page.getByRole("button",{name:"Knowledge assistant",exact:true}).click();
 await expect(page.getByRole("heading",{name:"Reviewed knowledge sources"})).toBeVisible();
 await page.getByRole("button",{name:"Logout",exact:true}).click();
 await expect(page).toHaveURL(/\/login$/);
});
test("invalid locally stored session does not crash page",async({page})=>{
 await page.goto(base+"/login");
 await page.evaluate(()=>{localStorage.setItem("token","invalid");localStorage.setItem("user","{");});
 await page.goto(base+"/farmer");
 await expect(page).toHaveURL(/\/login$/);
});
