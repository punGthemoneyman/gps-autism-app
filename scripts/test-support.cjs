const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const ts=require("typescript");
const vm=require("node:vm");
const {DatabaseSync}=require("node:sqlite");
const db=new DatabaseSync(":memory:");
db.exec(fs.readFileSync("drizzle/0001_wide_flatman.sql","utf8"));
let user=null;
const raw={
 prepare(sql){let args=[];return {bind(...values){args=values;return this},async all(){return {results:db.prepare(sql).all(...args)}},async first(){return db.prepare(sql).get(...args)||null},run(){return db.prepare(sql).run(...args)}}},
 async batch(statements){db.exec("BEGIN");try {const out=statements.map(s=>s.run());db.exec("COMMIT");return out;}catch(e){db.exec("ROLLBACK");throw e;}}
};
const moduleObject={exports:{}};
const js=ts.transpileModule(fs.readFileSync("app/api/support/route.ts","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
vm.runInNewContext(js,{exports:moduleObject.exports,require(name){if(name==="@/lib/support-auth")return {supportIdentity:async()=>user};if(name==="@/lib/raw-db")return {rawDb:()=>raw};return require(name)},Response,Request,URL,crypto,Date});
const route=moduleObject.exports;
function request(method,body,origin="https://gps.test"){return new Request("https://gps.test/api/support",{method,headers:{origin,"content-type":"application/json"},body:JSON.stringify(body)});}
test("support permissions, persistence, validation and audit history",async()=>{
 assert.equal((await route.GET()).status,401);
 user={id:"family-a",staff:false};
 assert.equal((await route.POST(request("POST",{subject:"",lane:"Technical"}))).status,400);
 assert.equal((await route.POST(request("POST",{subject:"A test request",lane:"Technical"},"https://other.test"))).status,403);
 const created=await route.POST(request("POST",{subject:"Fictional login issue",lane:"Technical"}));assert.equal(created.status,201);
 const {id}=await created.json();
 assert.equal((await (await route.GET()).json()).cases.length,1);
 user={id:"family-b",staff:false};
 const isolated=await (await route.GET()).json();assert.equal(isolated.cases.length,0);assert.equal(isolated.events.length,0);
 assert.equal((await route.PATCH(request("PATCH",{id,status:"Resolved",message:"Unauthorized"}))).status,403);
 user={id:"founder",staff:true};
 assert.equal((await route.PATCH(request("PATCH",{id,status:"Resolved",message:"Fictional issue fixed"}))).status,200);
 user={id:"family-a",staff:false};
 const result=await (await route.GET()).json();assert.equal(result.cases[0].status,"Resolved");assert.equal(result.events.length,2);
});
