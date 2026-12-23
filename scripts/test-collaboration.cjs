const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript"),vm=require("node:vm");
const {DatabaseSync}=require("node:sqlite"),db=new DatabaseSync(":memory:");
for(const file of fs.readdirSync("drizzle").filter(name=>name.endsWith(".sql")).sort())db.exec(fs.readFileSync("drizzle/"+file,"utf8").replaceAll("--> statement-breakpoint",""));
let identity={};
const raw={prepare(sql){let args=[];return {bind(...v){args=v;return this},async all(){return {results:db.prepare(sql).all(...args)}},async first(){return db.prepare(sql).get(...args)||null},run(){return db.prepare(sql).run(...args)}}},async batch(s){db.exec("BEGIN");try{let r=s.map(x=>x.run());db.exec("COMMIT");return r;}catch(e){db.exec("ROLLBACK");throw e;}}};
const exportsObject={};
const js=ts.transpileModule(fs.readFileSync("app/api/collaboration/route.ts","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
vm.runInNewContext(js,{exports:exportsObject,require(n){if(n==="next/headers")return {headers:async()=>new Headers(identity)};if(n==="@/lib/raw-db")return {rawDb:()=>raw};if(n==="@/lib/profile-access")return {profileIdentity:async()=>identity["oai-authenticated-user-id"]?{id:identity["oai-authenticated-user-id"],email:identity["oai-authenticated-user-email"]}:null,profileJson:(data,status=200)=>Response.json(data,{status})};if(n==="@/lib/care-policy")return require("./care-policy-loader.cjs");return require(n)},Response,Request,URL,crypto,Date});
const get=id=>exportsObject.GET(new Request("https://gps.test/api/collaboration"+(id?"?space="+id:"")));
const post=d=>exportsObject.POST(new Request("https://gps.test/api/collaboration",{method:"POST",headers:{origin:"https://gps.test","content-type":"application/json"},body:JSON.stringify(d)}));
async function seedGrant(d){db.prepare("INSERT INTO care_members (id,space,email,role,scope,active) VALUES (?,?,?,?,?,1) ON CONFLICT(space,email) DO UPDATE SET role=excluded.role,scope=excluded.scope,active=1").run(crypto.randomUUID(),d.space,d.email,d.role,d.scope);return {status:200}}
function user(id,email){identity={"oai-authenticated-user-id":id,"oai-authenticated-user-email":email};}
test("workspace isolation, scoped access, progress history, viewer restrictions and revocation",async()=>{
 assert.equal((await get()).status,401);
 user("parent","parent@example.test");
 const made=await post({action:"create",name:"Fictional family",type:"Family"});assert.equal(made.status,201);const {id:space}=await made.json();
 for(const area of ["Home","School","Therapy"])assert.equal((await post({action:"record",space,kind:"Goal",area,title:area+" goal",body:"Fictional observation",progress:0,date:"2026-09-24"})).status,200);
 assert.equal((await seedGrant({space,email:"teacher@example.test",role:"Teacher",scope:"School"})).status,200);
 assert.equal((await post({action:"record",space,kind:"Message",area:"School",title:"General message bypass",body:"Free text",progress:0,date:"2026-09-24"})).status,400);
 user("teacher","teacher@example.test");
 let data=await (await get(space)).json();assert.equal(data.records.length,1);assert.equal(data.records[0].area,"School");assert.equal(data.members.length,0);assert.equal(data.events.length,0);
 assert.equal((await post({action:"progress",space,id:data.records[0].id,progress:60})).status,200);
 assert.equal((await post({action:"record",space,kind:"Session",area:"Therapy",title:"No access",body:"",progress:0,date:"2026-09-24"})).status,403);
 assert.equal((await post({action:"grant",space,email:"other@example.test",role:"Caregiver",scope:"All"})).status,403);
 user("outsider","outsider@example.test");assert.equal((await get(space)).status,403);assert.equal((await (await get()).json()).spaces.length,0);
 user("parent","parent@example.test");
 data=await (await get(space)).json();assert.equal(data.records.find(r=>r.area==="School").progress,60);assert.ok(data.events.some(e=>e.action.includes("progress")));
 const member=data.members[0];assert.equal((await post({action:"revoke",space,id:member.id})).status,200);
 user("teacher","teacher@example.test");assert.equal((await get(space)).status,403);
 user("parent","parent@example.test");assert.equal((await post({action:"grant",space,email:"viewer@example.test",role:"Viewer",scope:"All"})).status,410);assert.equal((await post({action:"grant",space,email:"teacher@example.test",role:"Teacher",scope:"All"})).status,410);assert.equal((await post({action:"grant",space,email:"therapist@example.test",role:"Therapist",scope:"Home"})).status,410);assert.equal((await post({action:"grant",space,email:"caregiver@example.test",role:"Caregiver",scope:"School"})).status,410);await seedGrant({space,email:"viewer@example.test",role:"Viewer",scope:"School"});
 user("viewer","viewer@example.test");assert.equal((await post({action:"progress",space,id:data.records[0].id,progress:50})).status,403);
 assert.equal((await (await get(space)).json()).records.length,1);
});
test("owner-only case assignment and review honor scoped workspace access",async()=>{
 user("owner2","owner2@example.test");const {id:space}=await (await post({action:"create",name:"Sample clinic",type:"Therapy"})).json();
 await seedGrant({space,email:"school@example.test",role:"Teacher",scope:"School"});
 await seedGrant({space,email:"therapist@example.test",role:"Therapist",scope:"Therapy"});
 assert.equal((await post({action:"record",space,kind:"Follow-up",area:"Therapy",title:"Schedule a visit",body:"Sample",progress:0,date:"2026-09-25"})).status,200);
 const record=(await (await get(space)).json()).records[0];
 assert.equal((await post({action:"assign",space,id:record.id,email:"school@example.test"})).status,400);
 assert.equal((await post({action:"assign",space,id:record.id,email:"therapist@example.test"})).status,200);
 user("school","school@example.test");assert.equal((await post({action:"review",space,id:record.id})).status,403);assert.equal((await (await get(space)).json()).records.length,0);
 assert.equal((await post({action:"complete",space,id:record.id})).status,403);
 user("therapist","therapist@example.test");assert.equal((await post({action:"review",space,id:record.id})).status,403);assert.equal((await (await get(space)).json()).records[0].assignee,"therapist@example.test");
 assert.equal((await post({action:"complete",space,id:record.id})).status,200);
 assert.equal((await (await get(space)).json()).records[0].progress,100);
 assert.equal((await post({action:"complete",space,id:record.id})).status,403);
 user("owner2","owner2@example.test");assert.equal((await post({action:"review",space,id:record.id})).status,200);assert.ok((await (await get(space)).json()).records[0].reviewed_at);
});
test("correction, deletion and malformed grants respect server permissions",async()=>{
 user("owner3","owner3@example.test");const {id:space}=await (await post({action:"create",name:"Sample family",type:"Family"})).json();
 await post({action:"record",space,kind:"School update",area:"School",title:"Initial sample",body:"Fictional note",progress:0,date:"2026-09-27"});
 const record=(await (await get(space)).json()).records[0];
 await seedGrant({space,email:"teacher3@example.test",role:"Teacher",scope:"School"});
 await seedGrant({space,email:"invalid@example.test",role:"Teacher",scope:"All"});
 user("invalid","invalid@example.test");assert.equal((await get(space)).status,403);
 user("teacher3","teacher3@example.test");
 assert.equal((await post({action:"correct",space,id:record.id,title:"Corrected sample",body:"Updated fictional note"})).status,403);
 assert.equal((await post({action:"delete-record",space,id:record.id,acknowledged:true})).status,403);
 user("owner3","owner3@example.test");
 assert.equal((await post({action:"correct",space,id:record.id,title:"Corrected sample",body:"Updated fictional note"})).status,200);
 let detail=await (await get(space)).json();assert.equal(detail.records[0].title,"Corrected sample");assert.ok(detail.events.some(e=>e.action==="Corrected record "+record.id));
 assert.equal((await post({action:"delete-record",space,id:record.id,acknowledged:true})).status,200);
 detail=await (await get(space)).json();assert.equal(detail.records.length,0);assert.ok(detail.events.some(e=>e.action==="Deleted record "+record.id));
});
test("owner can permanently remove a collaborator from one workspace without affecting their other patients",async()=>{
 const email="caregiver-multi@example.test";user("family-owner","owner-multi@example.test");
 const spaceA=(await(await post({action:"create",name:"Family A",type:"Family"})).json()).id;
 const spaceB=(await(await post({action:"create",name:"Family B",type:"Family"})).json()).id;
 await seedGrant({space:spaceA,email,role:"Caregiver",scope:"Home"});await seedGrant({space:spaceB,email,role:"Caregiver",scope:"Home"});
 const memberA=db.prepare("SELECT id FROM care_members WHERE space=? AND email=?").get(spaceA,email);
 db.prepare("INSERT INTO care_invitations(id,space,email,role,scope,specialty,invited_by,created,expires) VALUES('invite-remove',?,?,'Caregiver','Home','General support','owner-multi@example.test',1,9999999999999)").run(spaceA,email);
 db.prepare("INSERT INTO care_entries(id,space,author,kind,area,title,body,progress,date,created,assignee) VALUES('record-remove',?,?,'Follow-up','Home','Sample follow-up','Fictional note',0,'2026-09-29',1,?)").run(spaceA,email,email);
 db.prepare("INSERT INTO care_messages(id,space,sender,recipient,template,created) VALUES('message-remove',?,?,'owner-multi@example.test','General coordination',1)").run(spaceA,email);
 db.prepare("INSERT INTO care_audit(id,space,actor,action,created) VALUES('audit-remove',?,?,'Read workspace for '+?,1)").run(spaceA,email,email);
 user("caregiver-multi",email);
 assert.equal((await post({action:"remove-member",space:spaceB,id:db.prepare("SELECT id FROM care_members WHERE space=? AND email=?").get(spaceB,email).id})).status,403);
 user("family-owner","owner-multi@example.test");
 assert.equal((await post({action:"remove-member",space:spaceA,id:memberA.id})).status,200);
 assert.equal(db.prepare("SELECT 1 FROM care_members WHERE space=? AND email=?").get(spaceA,email),undefined);
 assert.ok(db.prepare("SELECT 1 FROM care_members WHERE space=? AND email=? AND active=1").get(spaceB,email));
 assert.equal(db.prepare("SELECT 1 FROM care_invitations WHERE space=? AND email=?").get(spaceA,email),undefined);
 assert.equal(db.prepare("SELECT assignee FROM care_entries WHERE id='record-remove'").get().assignee,null);
 assert.equal(db.prepare("SELECT author FROM care_entries WHERE id='record-remove'").get().author,"Former workspace member");
 assert.equal(db.prepare("SELECT 1 FROM care_messages WHERE id='message-remove'").get(),undefined);
 assert.equal(db.prepare("SELECT actor FROM care_audit WHERE id='audit-remove'").get().actor,"Former workspace member");
 assert.ok((await(await get(spaceB)).json()).people.some(person=>person.email===email));
 assert.ok(!(await(await get(spaceA)).json()).people.some(person=>person.email===email));
});
test("owner can delete every listed team role from one workspace, including nurses",async()=>{
 user("team-owner","team-owner@example.test");
 const space=(await(await post({action:"create",name:"Role removal test",type:"Family"})).json()).id;
 const members=[
  ["teacher-role@example.test","Teacher","School"],
  ["nurse-role@example.test","Nurse","Therapy"],
  ["therapist-role@example.test","Therapist","Therapy"],
  ["counselor-role@example.test","Counselor","Therapy"],
  ["family-role@example.test","Family member","Home"],
 ];
 for(const [email,role,scope] of members){
  await seedGrant({space,email,role,scope});
  const member=db.prepare("SELECT id FROM care_members WHERE space=? AND email=?").get(space,email);
  user(role.toLowerCase().replaceAll(" ","-"),email);
  const shared=await (await get(space)).json();
  assert.ok(shared.people.some(person=>person.email===email&&person.role===role),role+" should have valid role access");
  user("team-owner","team-owner@example.test");
  assert.equal((await post({action:"remove-member",space,id:member.id})).status,200,role);
  assert.equal(db.prepare("SELECT 1 FROM care_members WHERE space=? AND email=?").get(space,email),undefined,role);
 }
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM care_members WHERE space=?").get(space).n,0);
});
test("one professional account can load a 100-person caseload across assigned workspaces",async()=>{
 const email="large-caseload@example.test",owner="caseload-owner@example.test";
 user(owner,"owner-session");
 for(let i=0;i<100;i++){
  const space=crypto.randomUUID();
  db.prepare("INSERT INTO care_spaces(id,owner,owner_email,name,type,created) VALUES(?,?,?,?,?,?)").run(space,"family-"+i,owner,"Student workspace "+i,"Family",i+1);
  await seedGrant({space,email,role:"Teacher",scope:"School"});
  db.prepare("INSERT INTO patient_profiles(id,space,name,overview,communication,strengths,needs,routines,safety,supports,goals,journey,private_notes,updated_at,updated_by) VALUES(?,?,?,'','','','','','','','','','',1,?)").run(crypto.randomUUID(),space,"Student "+i,email);
 }
 user("teacher-account",email);
 const result=await get();assert.equal(result.status,200);
 const data=await result.json();assert.equal(data.spaces.length,100);
 assert.equal(data.spaces.reduce((n,s)=>n+s.profile_count,0),100);
});
test("organization records require and honor person assignment",async()=>{
 const owner="org-owner-records@example.test",teacher="org-teacher-records@example.test",space="f3000000-0000-4000-8000-000000000001",personA="f4000000-0000-4000-8000-000000000001",personB="f4000000-0000-4000-8000-000000000002";
 user("org-owner-records",owner);
 db.prepare("INSERT INTO care_spaces(id,owner,owner_email,name,type,created) VALUES(?,?,?,'Fictional Organization','Organization',1)").run(space,"org-owner-records",owner);
 for(const [id,name] of [[personA,"Assigned Person"],[personB,"Unassigned Person"]])db.prepare("INSERT INTO patient_profiles(id,space,name,overview,communication,strengths,needs,routines,safety,supports,goals,journey,private_notes,updated_at,updated_by) VALUES(?,?,?,'','','','','','','','','','',1,?)").run(id,space,name,owner);
 await seedGrant({space,email:teacher,role:"Teacher",scope:"School"});
 db.prepare("INSERT INTO institution_authorizations(id,space,profile,authorizer_name,authorizer_email,authority_type,recipient_email,scope,purpose,expires_at,status,recorded_by,created) VALUES('org-auth-a',?,?,?,'guardian@example.test','Parent or guardian',?,'School','Fictional authorized school coordination purpose',?,'Active',?,1)").run(space,personA,"Fictional Guardian",teacher,Date.now()+86400000,owner);
 assert.equal((await post({action:"record",space,kind:"School update",area:"School",title:"Missing person",body:"No profile",progress:0,date:"2026-09-30"})).status,403);
 const addA=await post({action:"record",space,profile:personA,kind:"School update",area:"School",title:"Assigned update",body:"Fictional",progress:0,date:"2026-09-30"});assert.equal(addA.status,200);
 const addB=await post({action:"record",space,profile:personB,kind:"School update",area:"School",title:"Unassigned update",body:"Fictional",progress:0,date:"2026-09-30"});assert.equal(addB.status,200);
 db.prepare("INSERT INTO care_profile_access(id,space,profile,email,scope,granted_by,created) VALUES('org-profile-grant',?,?,?,'School',?,1)").run(space,personA,teacher,owner);
 user("org-teacher-records",teacher);
 const response=await get(space);assert.equal(response.status,200);const data=await response.json();assert.equal(data.records.length,1);assert.equal(data.records[0].profile_id,personA);assert.deepEqual(Array.from(data.profiles,p=>p.id),[personA]);
 assert.equal((await post({action:"record",space,profile:personB,kind:"School update",area:"School",title:"Denied",body:"Fictional",progress:0,date:"2026-09-30"})).status,403);
 db.prepare("UPDATE care_profile_access SET revoked_at=2 WHERE id='org-profile-grant'").run();
 const after=await get(space);const hidden=await after.json();assert.equal(hidden.records.length,0);assert.deepEqual(Array.from(hidden.profiles),[]);
});
