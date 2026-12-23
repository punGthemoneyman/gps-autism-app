const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript"),vm=require("node:vm");
const {DatabaseSync}=require("node:sqlite"),db=new DatabaseSync(":memory:");
db.exec(fs.readFileSync("drizzle/0008_married_mastermind.sql","utf8").replaceAll("--> statement-breakpoint",""));
let user=null,key="",calls=0;
const raw={prepare(sql){let a=[];return {bind(...args){a=args;return this},async run(){return {meta:{changes:Number(db.prepare(sql).run(...a).changes)}}}}}};
const mod={exports:{}};
const source=ts.transpileModule(fs.readFileSync("app/api/ask/route.ts","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
vm.runInNewContext(source,{exports:mod.exports,require(n){if(n==="cloudflare:workers")return {env:{get OPENAI_API_KEY(){return key}}};if(n==="@/lib/profile-access")return {profileIdentity:async()=>user,profileJson:(data,status=200)=>Response.json(data,{status})};if(n==="@/lib/raw-db")return {rawDb:()=>raw};if(n==="@/lib/us-states")return {usStates:["AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA","HI","ID","IL","IN","IA","KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ","NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT","VA","WA","WV","WI","WY","DC"].map(code=>[code,code])};return require(n)},Response,Request,URL,Date,AbortSignal,fetch:async()=>{calls++;return Response.json({output:[{type:"message",content:[{type:"output_text",text:"Check the official DDD site."}]}]})}});
const post=(messages,origin="https://gps.test")=>mod.exports.POST(new Request("https://gps.test/api/ask",{method:"POST",headers:{origin,"content-type":"application/json"},body:JSON.stringify({messages})}));
test("AI key is server-side and missing key or anonymous users never reach provider",async()=>{
 assert.equal((await post([{who:"user",text:"Hello"}])).status,401);
 user={id:"tester",email:"tester@test.invalid"};assert.equal((await post([{who:"user",text:"Hello"}])).status,503);assert.equal(calls,0);
 key="server-only-test";assert.equal((await post([{who:"user",text:"Hello"}],"https://evil.test")).status,403);
 assert.equal((await post([{who:"user",text:"How do I apply?"}])).status,200);assert.equal(calls,1);
 const answer=await mod.exports.GET();assert.equal((await answer.json()).configured,true);
});
