const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript"),vm=require("node:vm");
const {DatabaseSync}=require("node:sqlite"),db=new DatabaseSync(":memory:");
for(const file of fs.readdirSync("drizzle").filter(name=>name.endsWith(".sql")).sort())db.exec(fs.readFileSync("drizzle/"+file,"utf8").replaceAll("--> statement-breakpoint",""));
let user=null,env={};
const raw={prepare(sql){let args=[];return{bind(...values){args=values;return this},async first(){return db.prepare(sql).get(...args)||null},async all(){return{results:db.prepare(sql).all(...args)}},async run(){return{meta:{changes:Number(db.prepare(sql).run(...args).changes)}}}}}};
const identity={profileIdentity:async()=>user,profileJson:(data,status=200)=>Response.json(data,{status})};
function states(){return ["AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA","HI","ID","IL","IN","IA","KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ","NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT","VA","WA","WV","WI","WY","DC"].map(code=>[code,code])}
function load(file){const out={exports:{}};const js=ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;vm.runInNewContext(js,{exports:out.exports,require(name){if(name==="cloudflare:workers")return{env};if(name==="@/lib/profile-access")return identity;if(name==="@/lib/raw-db")return{rawDb:()=>raw};if(name==="@/lib/support-auth")return{supportIdentity:async()=>user?{id:user.id,staff:user.staff}:null};if(name==="@/lib/us-states")return{usStates:states()};if(name==="@/lib/maintenance-events")return helper;return require(name)},Response,Request,URL,Date,crypto,AbortSignal,fetch});return out.exports}
const helper=load("lib/maintenance-events.ts"),events=load("app/api/maintenance/events/route.ts"),center=load("app/api/maintenance/center/route.ts");
const origin="https://gps.test",request=(path,method,body,from=origin)=>new Request(from+path,{method,headers:{origin:from,"content-type":"application/json"},body:JSON.stringify(body)});
test("maintenance event intake is authenticated, privacy-minimal, deduplicated, and designer queue is protected",async()=>{
 assert.equal((await events.POST(request("/api/maintenance/events","POST",{code:"ask-gps-unavailable"}))).status,401);
 user={id:"family",email:"family@test.invalid",staff:false};
 assert.equal((await events.POST(new Request(origin+"/api/maintenance/events",{method:"POST",headers:{origin:"https://attacker.test","content-type":"application/json"},body:JSON.stringify({code:"ask-gps-unavailable"})}))).status,403);
 assert.equal((await events.POST(request("/api/maintenance/events","POST",{code:"ask-gps-unavailable",prompt:"sensitive"}))).status,400);
 const saved=await events.POST(request("/api/maintenance/events","POST",{code:"ask-gps-unavailable"}));assert.equal(saved.status,200);assert.equal((await saved.json()).emailAlert,"not-configured");
 const dedup=await events.POST(request("/api/maintenance/events","POST",{code:"ask-gps-unavailable"}));assert.equal((await dedup.json()).deduplicated,true);
 const row=db.prepare("SELECT code,severity,status,summary FROM maintenance_events").get();assert.equal(row.code,"ask-gps-unavailable");assert.equal(row.status,"open");assert.doesNotMatch(row.summary,/sensitive|family@test/);
 assert.equal((await center.GET()).status,403);
 user={id:"designer",email:"yougotthispun@gmail.com",staff:true};const dashboard=await center.GET();assert.equal(dashboard.status,200);assert.equal((await dashboard.json()).stateCoverage,51);
});
