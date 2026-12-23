const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript"),vm=require("node:vm");
const {DatabaseSync}=require("node:sqlite"),db=new DatabaseSync(":memory:");
for(const file of ["0002_faulty_korvac","0003_conscious_ben_grimm","0004_fat_mother_askani","0005"]) {
 const filename=file==="0005"?fs.readdirSync("drizzle").find(x=>x.startsWith("0005_")&&x.endsWith(".sql")):file+".sql";
 db.exec(fs.readFileSync("drizzle/"+filename,"utf8").replaceAll("--> statement-breakpoint",""));
}
db.exec(fs.readFileSync("drizzle/0012_stormy_warbird.sql","utf8").replaceAll("--> statement-breakpoint",""));
db.exec("CREATE TABLE care_profile_access(id TEXT PRIMARY KEY,space TEXT NOT NULL,profile TEXT NOT NULL,email TEXT NOT NULL,scope TEXT NOT NULL,granted_by TEXT NOT NULL,created INTEGER NOT NULL,revoked_at INTEGER,UNIQUE(space,profile,email))");
let person=null;
const raw={prepare(sql){let args=[];return {bind(...a){args=a;return this},async first(){return db.prepare(sql).get(...args)||null},async all(){return {results:db.prepare(sql).all(...args)}},async run(){return db.prepare(sql).run(...args)}}},async batch(stmts){db.exec("BEGIN");try{const result=stmts.map(x=>x.run());db.exec("COMMIT");return result}catch(e){db.exec("ROLLBACK");throw e}}};
const accessExports={exports:{}};
function load(file,mod= {exports:{}}){const js=ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 vm.runInNewContext(js,{exports:mod.exports,require(n){if(n==="next/headers")return {headers:async()=>new Headers(person?{"oai-authenticated-user-id":person.id,"oai-authenticated-user-email":person.email}:{})};if(n==="@/app/chatgpt-auth")return {getChatGPTUser:async()=>person?{userId:person.id,email:person.email}:null};if(n==="@/lib/raw-db")return {rawDb:()=>raw};if(n==="@/lib/profile-access")return accessExports.exports;if(n==="@/lib/care-policy")return require("./care-policy-loader.cjs");return require(n)},Response,Request,Headers,URL,crypto,Date});return mod.exports}
load("lib/profile-access.ts",accessExports);const api=load("app/api/messages/route.ts"),space=crypto.randomUUID(),other=crypto.randomUUID();
db.prepare("INSERT INTO care_spaces (id,owner,owner_email,name,type,created,avatar_version) VALUES (?,?,?,?,?,?,0)").run(space,"parent","parent@test.invalid","Example","Family",1);
db.prepare("INSERT INTO care_spaces (id,owner,name,type,created,avatar_version) VALUES (?,?,?,?,?,0)").run(other,"outsider","Another family","Family",1);
db.prepare("INSERT INTO care_audit (id,space,actor,action,created) VALUES (?,?,?,?,?)").run(crypto.randomUUID(),space,"parent@test.invalid","Created workspace",1);
db.prepare("INSERT INTO care_members (id,space,email,role,scope,active) VALUES (?,?,?,?,?,1)").run("teacher",space,"teacher@test.invalid","Teacher","School");
db.prepare("INSERT INTO care_members (id,space,email,role,scope,active) VALUES (?,?,?,?,?,1)").run("therapist",space,"therapist@test.invalid","Therapist","Therapy");
db.prepare("INSERT INTO care_members (id,space,email,role,scope,active) VALUES (?,?,?,?,?,1)").run("teacher2",space,"teacher2@test.invalid","Teacher","School");
const post=(from,to,body,s=space,origin="https://gps.test",acknowledged=true)=>{person=from;return api.POST(new Request("https://gps.test/api/messages",{method:"POST",headers:{origin},body:JSON.stringify({space:s,to,body,acknowledged})}))};
const read=(from,withEmail,s=space)=>{person=from;return api.GET(new Request("https://gps.test/api/messages?space="+s+"&with="+encodeURIComponent(withEmail)))};
test("direct coordination only: member identity, threading, access and revocation",async()=>{
 const teacher={id:"teacher",email:"teacher@test.invalid"},therapist={id:"therapist",email:"therapist@test.invalid"},outsider={id:"outsider",email:"outsider@test.invalid"};
 person=null;assert.equal((await api.GET(new Request("https://gps.test/api/messages?space="+space))).status,401);
 assert.equal((await post(teacher,therapist.email,"Could we coordinate pickup on Thursday? This is original free text.")).status,403);
 assert.equal((await post(teacher,"teacher2@test.invalid","Could we coordinate pickup on Thursday? This is original free text.")).status,201);
 assert.equal((await post(teacher,therapist.email,"   ")).status,400);
 assert.equal((await post(teacher,therapist.email,"Hi",space,"https://gps.test",false)).status,400);
 assert.equal((await post(teacher,therapist.email,"Hi",space,"https://evil.test")).status,403);
 assert.equal((await post(teacher,therapist.email,"Hi",other)).status,403);
 const peer={id:"teacher2",email:"teacher2@test.invalid"};assert.equal((await read(peer,teacher.email)).status,200);
 let r=await (await read(teacher,peer.email)).json();assert.equal(r.messages.length,1);assert.equal(r.messages[0].body,"Could we coordinate pickup on Thursday? This is original free text.");
 assert.equal((await read(outsider,teacher.email)).status,403);
 db.prepare("UPDATE care_members SET active=0 WHERE id='teacher2'").run();
 assert.equal((await post(teacher,peer.email,"Hi again")).status,403);
 assert.equal((await read(peer,teacher.email)).status,403);
 db.prepare("UPDATE care_spaces SET owner='new-parent',owner_email='newparent@test.invalid' WHERE id=?").run(space);
 assert.equal((await post(teacher,"parent@test.invalid","schedule")).status,403);
 assert.equal((await post(teacher,"newparent@test.invalid","schedule")).status,201);
});
