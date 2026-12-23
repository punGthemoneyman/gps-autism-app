const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const { DatabaseSync } = require("node:sqlite");
const db = new DatabaseSync(":memory:");
for(const file of fs.readdirSync("drizzle").filter(name=>name.endsWith(".sql")).sort()) db.exec(fs.readFileSync("drizzle/"+file,"utf8").replaceAll("--> statement-breakpoint",""));
const raw = { prepare(sql) { let args=[]; return { bind(...values){args=values;return this}, async first(){return db.prepare(sql).get(...args)||null}, async run(){return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}}} }; } };
let delivered="", session=null, configured=true;
const auth={
  emailConfigured:()=>configured,
  emailAccountRemoved:async()=>false,
  digest:async value=>value,
  codeDigest:async(email,code)=>email+":"+code,
  sendLoginCode:async(email,code)=>{delivered=code;return true},
  setEmailSession:async(email,userId)=>{session={email,userId}},
  validReturnTo:value=>value?.startsWith("/join?")?value:"/",
};
function load(file){const output={exports:{}};const js=ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;vm.runInNewContext(js,{exports:output.exports,require(n){if(n==="@/lib/raw-db")return{rawDb:()=>raw};if(n==="@/lib/email-auth")return auth;if(n==="@/lib/app-languages")return{appLanguageCodes:["en","es","zh-CN","tl","vi","ar","fr","ko","ru","de"]};return require(n)},Response,Request,URL,Date,crypto});return output.exports}
const request=load("app/api/auth/email/request/route.ts"),verify=load("app/api/auth/email/verify/route.ts");
const post=(route,data)=>route.POST(new Request("https://gps.test/api/auth/email",{method:"POST",headers:{origin:"https://gps.test","cf-connecting-ip":"192.0.2.1"},body:JSON.stringify(data)}));
test("email login waits for sender, limits requests, links prior profile, and consumes a code once",async()=>{
  configured=false;assert.equal((await post(request,{email:"parent@test.invalid"})).status,503);
  configured=true;db.prepare("INSERT INTO person_profiles(user_id,email,name,connection,bio,avatar_version,preferred_language) VALUES(?,?,'Parent','','',0,'en')").run("prior-chatgpt-id","parent@test.invalid");
  assert.equal((await post(request,{email:"parent@test.invalid"})).status,200);
  assert.match(delivered,/^\d{6}$/);
  assert.equal((await post(request,{email:"parent@test.invalid"})).status,429);
  assert.equal((await post(verify,{email:"parent@test.invalid",code:"999999"})).status,401);
  const success=await post(verify,{email:"parent@test.invalid",code:delivered,returnTo:"/join?invite=demo",preferredLanguage:"es"});
  assert.equal(success.status,200);assert.deepEqual(session,{email:"parent@test.invalid",userId:"prior-chatgpt-id"});
  assert.equal((await success.json()).path,"/join?invite=demo");
  assert.equal(db.prepare("SELECT preferred_language FROM person_profiles WHERE user_id=?").get("prior-chatgpt-id").preferred_language,"en");
  assert.equal((await post(verify,{email:"parent@test.invalid",code:delivered})).status,401);
  assert.equal((await post(request,{email:"caregiver@test.invalid"})).status,200);
  const caregiverCode=delivered;
  const caregiverLogin=await post(verify,{email:"caregiver@test.invalid",code:caregiverCode,preferredLanguage:"es"});
  assert.equal(caregiverLogin.status,200);
  assert.equal(db.prepare("SELECT preferred_language FROM person_profiles WHERE email=?").get("caregiver@test.invalid").preferred_language,"es");
});
