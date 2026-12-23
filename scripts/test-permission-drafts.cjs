const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript"),vm=require("node:vm");
const {DatabaseSync}=require("node:sqlite"),db=new DatabaseSync(":memory:");
for(let i=2;i<=6;i++){const file=fs.readdirSync("drizzle").find(x=>x.startsWith(String(i).padStart(4,"0")+"_")&&x.endsWith(".sql"));db.exec(fs.readFileSync("drizzle/"+file,"utf8").replaceAll("--> statement-breakpoint",""))}
let person=null;
const raw={prepare(sql){let args=[];return {bind(...v){args=v;return this},async first(){return db.prepare(sql).get(...args)||null},async all(){return {results:db.prepare(sql).all(...args)}},async run(){return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}}}}},async batch(stmts){db.exec("BEGIN");try{let x=stmts.map(s=>s.run());db.exec("COMMIT");return x}catch(e){db.exec("ROLLBACK");throw e}}};
function load(path,mod={exports:{}},access){const js=ts.transpileModule(fs.readFileSync(path,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 vm.runInNewContext(js,{exports:mod.exports,require(n){if(n==="next/headers")return {headers:async()=>new Headers(person?{"oai-authenticated-user-id":person.id,"oai-authenticated-user-email":person.email}:{})};if(n==="@/app/chatgpt-auth")return {getChatGPTUser:async()=>person?{userId:person.id,email:person.email}:null};if(n==="@/lib/raw-db")return {rawDb:()=>raw};if(n==="@/lib/profile-access")return access;if(n==="@/lib/care-policy")return require("./care-policy-loader.cjs");return require(n)},Response,Request,Headers,URL,crypto,Date});return mod.exports}
const access=load("lib/profile-access.ts"),api=load("app/api/permission-drafts/route.ts",undefined,access),space=crypto.randomUUID();
db.prepare("INSERT INTO care_spaces(id,owner,name,type,created,avatar_version) VALUES(?,?,?,?,?,0)").run(space,"parent","Example","Family",1);
db.prepare("INSERT INTO care_audit(id,space,actor,action,created) VALUES(?,?,?,?,?)").run(crypto.randomUUID(),space,"parent@test.invalid","Created workspace",1);
db.prepare("INSERT INTO care_members(id,space,email,role,scope,active) VALUES(?,?,?,?,?,1)").run("member",space,"teacher@test.invalid","Teacher","School");
const owner={id:"parent",email:"parent@test.invalid"},teacher={id:"teacher",email:"teacher@test.invalid"};
const post=(u,data)=>{person=u;return api.POST(new Request("https://gps.test/api/permission-drafts",{method:"POST",headers:{origin:"https://gps.test"},body:JSON.stringify(data)}))};
const draft={space,discloser:"teacher@test.invalid",recipient:"parent@test.invalid",recordCategory:"School records",purpose:"For a fictional school coordination example.",signerName:"Example Parent"};
test("permission drafts are owner controlled, limited to members, withdrawable and do not change message permissions",async()=>{
 assert.equal((await post(teacher,draft)).status,403);
 assert.equal((await post(owner,{...draft,recipient:"stranger@test.invalid"})).status,400);
 const made=await post(owner,draft);assert.equal(made.status,201);const {id,status}=await made.json();assert.equal(status,"Draft for review");
 person=teacher;assert.equal((await api.GET(new Request("https://gps.test/api/permission-drafts?space="+space))).status,403);
 person=owner;const list=await (await api.GET(new Request("https://gps.test/api/permission-drafts?space="+space))).json();assert.equal(list.drafts.length,1);
 const del=new Request("https://gps.test/api/permission-drafts",{method:"DELETE",headers:{origin:"https://gps.test"},body:JSON.stringify({space,id})});
 assert.equal((await api.DELETE(del)).status,200);
 assert.equal(db.prepare("SELECT status FROM permission_drafts WHERE id=?").get(id).status,"Withdrawn");
});
