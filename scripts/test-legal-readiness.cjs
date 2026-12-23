const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), ts = require("typescript"), vm = require("node:vm");
const { DatabaseSync } = require("node:sqlite"), db = new DatabaseSync(":memory:");
for (const file of fs.readdirSync("drizzle").filter(name => name.endsWith(".sql")).sort()) db.exec(fs.readFileSync("drizzle/" + file, "utf8").replaceAll("--> statement-breakpoint", ""));
let user = null;
const raw = { prepare(sql) { let args=[]; return { bind(...values) { args=values; return this; }, async all() { return { results: db.prepare(sql).all(...args) }; }, async run() { return { meta: { changes: Number(db.prepare(sql).run(...args).changes) } }; } }; } };
const states = ["AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA","HI","ID","IL","IN","IA","KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ","NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT","VA","WA","WV","WI","WY","DC"].map(code=>[code,code]);
const controls = ["service-scope","health-breach","children","state-privacy","state-breach","data-governance","vendors-security","education-records","accessibility","medical-claims","community-safety","incident-readiness"];
const route = (() => { const out={exports:{}}; const js=ts.transpileModule(fs.readFileSync("app/api/maintenance/legal-readiness/route.ts","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText; vm.runInNewContext(js,{exports:out.exports,require(name){if(name==="@/lib/raw-db")return{rawDb:()=>raw};if(name==="@/lib/profile-access")return{profileJson:(data,status=200)=>Response.json(data,{status})};if(name==="@/lib/support-auth")return{supportIdentity:async()=>user?{id:user.id,staff:user.staff}:null};if(name==="@/lib/us-states")return{usStates:states,isUsStateCode:value=>states.some(([code])=>code===value)};if(name==="@/lib/legal-readiness")return{legalControls:controls.map(key=>({key,label:key,description:"Review."})),isLegalControlKey:value=>controls.includes(value)};return require(name)},Response,Request,URL,Date,crypto}); return out.exports; })();
const origin="https://gps.test",request=(path,method,body,originHeader=origin)=>new Request(origin+path,{method,headers:{origin:originHeader,"content-type":"application/json"},body:JSON.stringify(body)});

test("legal readiness is owner-only, covers 50 states and DC, and retains append-only evidence",async()=>{
 assert.equal((await route.GET()).status,401);
 user={id:"tester",staff:false}; assert.equal((await route.GET()).status,403);
 user={id:"designer",staff:true}; const before=await route.GET(); assert.equal(before.status,200); const view=await before.json(); assert.equal(view.states.length,51); assert.equal(view.reviews.length,0); assert.equal(view.controls.length,12);
 const payload={jurisdiction:"WA",controlKey:"state-privacy",status:"applicable",evidenceUrl:"https://app.leg.wa.gov/RCW/default.aspx?cite=19.373",note:"Counsel reviewed state consumer health data obligations."};
 assert.equal((await route.PUT(request("/api/maintenance/legal-readiness","PUT",payload,"https://attacker.test"))).status,403);
 assert.equal((await route.PUT(request("/api/maintenance/legal-readiness","PUT",{...payload,evidenceUrl:"http://example.org/law"}))).status,400);
 assert.equal((await route.PUT(request("/api/maintenance/legal-readiness","PUT",{...payload,note:"Reviewed"}))).status,400);
 assert.equal((await route.PUT(request("/api/maintenance/legal-readiness","PUT",payload))).status,200);
 const after=await route.GET(), saved=await after.json(); assert.equal(after.status,200); assert.equal(saved.reviews.length,1); assert.equal(saved.reviews[0].jurisdiction,"WA"); assert.equal(saved.reviews[0].status,"applicable");
 assert.equal((await route.PUT(request("/api/maintenance/legal-readiness","PUT",{...payload,controlKey:"unknown"}))).status,400);
 assert.equal(db.prepare("SELECT COUNT(*) AS count FROM legal_readiness_reviews").get().count,1);
});
