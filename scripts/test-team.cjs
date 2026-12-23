const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript'),{DatabaseSync}=require('node:sqlite');
const db=new DatabaseSync(':memory:');for(const f of fs.readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())db.exec(fs.readFileSync('drizzle/'+f,'utf8').replaceAll('--> statement-breakpoint',''));
let user=null;
const raw={prepare(sql){let args=[];return{bind(...a){args=a;return this},async first(){return db.prepare(sql).get(...args)||null},async all(){return{results:db.prepare(sql).all(...args)}},run(){return{meta:{changes:Number(db.prepare(sql).run(...args).changes)}}}}},async batch(stmts){db.exec('BEGIN');try{const r=stmts.map(s=>s.run());db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}};
const cache={};function load(file){if(cache[file])return cache[file];const out={};cache[file]=out;vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports:out,require(n){if(n==='next/headers')return{headers:async()=>new Headers(user?{'oai-authenticated-user-id':user.id,'oai-authenticated-user-email':user.email}:{})};if(n==='@/app/chatgpt-auth')return{getChatGPTUser:async()=>user?{userId:user.id,email:user.email}:null};if(n==='@/lib/invitation-email')return{sendInvitationEmail:async()=>false};if(n==='cloudflare:workers')return{env:{}};if(n==='@/lib/raw-db')return{rawDb:()=>raw};if(n.startsWith('@/lib/'))return load(n.replace('@/','')+'.ts');return require(n)},Response,Request,Headers,URL,Date,crypto});return out}
const team=load('app/api/team/route.ts'),care=load('app/api/collaboration/route.ts'),access=load('lib/profile-access.ts');
const messages=load('app/api/messages/route.ts');
const parent={id:'parent',email:'parent@example.test'},nancy={id:'nancy',email:'nancy@example.test'};
const post=(api,data,origin='https://gps.test')=>api.POST(new Request('https://gps.test/api/test',{method:'POST',headers:{origin},body:JSON.stringify(data)}));
const get=(api,q='')=>api.GET(new Request('https://gps.test/api/test'+q));
async function invite(space,email,role='Caregiver',scope='Home'){user=parent;const r=await post(team,{action:'invite',space,email,role,scope,specialty:'General support',acknowledged:true});assert.equal(r.status,201,JSON.stringify(await r.clone().json()));return(await r.json()).id}
test('invitations bind email, expire, are single use, isolate records, and cannot elevate a self-selected role',async()=>{
 assert.equal((await get(team)).status,401);user=parent;
 const space=(await(await post(care,{action:'create',name:'Sample Christina',type:'Family'})).json()).id;
 for(const area of ['Home','School','Therapy'])await post(care,{action:'record',space,kind:'Goal',area,title:area,body:'Fictional',progress:0,date:'2026-09-25'});
 const id=await invite(space,nancy.email);
 user=nancy;assert.equal((await get(care,'?space='+space)).status,403);assert.equal((await(await get(team)).json()).invitations.length,1);
 assert.equal((await post(team,{action:'preference',role:'Administrator',specialty:'General support'})).status,200);assert.equal((await(await get(team)).json()).spaces.length,0);
 user={id:'wrong',email:'wrong@example.test'};assert.equal((await get(team,'?invite='+id)).status,404);assert.equal((await post(team,{action:'accept',id})).status,409);
 user=nancy;assert.equal((await post(team,{action:'accept',id},'https://evil.test')).status,403);
 assert.equal((await post(team,{action:'accept',id})).status,200);assert.equal((await post(team,{action:'accept',id})).status,409);
 let home=await(await get(team)).json();assert.equal(home.spaces[0].role,'Caregiver');assert.equal(home.spaces[0].records,1);assert.equal(home.spaces[0].goals,1);
 let detail=await(await get(care,'?space='+space)).json();assert.deepEqual(detail.records.map(x=>x.area),['Home']);
 assert.equal((await post(care,{action:'record',space,kind:'Session',area:'School',title:'Denied',body:'',progress:0,date:'2026-09-25'})).status,403);
 assert.equal((await post(team,{action:'invite',space,email:'another@example.test',role:'Caregiver',scope:'Home',specialty:'General support',acknowledged:true})).status,403);
 user=parent;assert.equal((await post(team,{action:'invite',space,email:'bad@example.test',role:'Teacher',scope:'Home',specialty:'General support',acknowledged:true})).status,400);
 const mid=(await(await get(care,'?space='+space)).json()).members[0].id;assert.equal((await post(care,{action:'revoke',space,id:mid})).status,200);
 user=nancy;assert.equal((await get(care,'?space='+space)).status,403);assert.equal(await access.spaceAccess(space,nancy),null);assert.equal((await post(team,{action:'accept',id})).status,409);
 const exp=await invite(space,nancy.email);db.prepare('UPDATE care_invitations SET expires=1 WHERE id=?').run(exp);user=nancy;assert.equal((await post(team,{action:'accept',id:exp})).status,409);
 const canceled=await invite(space,nancy.email);await post(team,{action:'cancel',space,id:canceled});user=nancy;assert.equal((await post(team,{action:'accept',id:canceled})).status,409);
 const old=await invite(space,nancy.email),fresh=await invite(space,nancy.email);user=nancy;assert.equal((await post(team,{action:'accept',id:old})).status,409);assert.equal((await post(team,{action:'accept',id:fresh})).status,200);
 const adminId=await invite(space,'boss@example.test','Administrator','Home');user={id:'boss',email:'boss@example.test'};assert.equal((await post(team,{action:'accept',id:adminId})).status,200);assert.equal((await post(care,{action:'progress',space,id:detail.records[0].id,progress:99})).status,403);assert.equal((await(await get(team)).json()).spaces[0].records,1);
 const familyId=await invite(space,'family@example.test','Family member','Home');user={id:'family',email:'family@example.test'};assert.equal((await post(team,{action:'accept',id:familyId})).status,200);assert.equal((await post(care,{action:'progress',space,id:detail.records[0].id,progress:99})).status,403);
 const counselorId=await invite(space,'counselor@example.test','Counselor','Therapy');user={id:'counselor',email:'counselor@example.test'};assert.equal((await post(team,{action:'accept',id:counselorId})).status,200);assert.equal((await(await get(care,'?space='+space)).json()).records[0].area,'Therapy');
 user=parent;const other=(await(await post(care,{action:'create',name:'Other person',type:'Family'})).json()).id;user=nancy;assert.equal((await get(care,'?space='+other)).status,403);
});
test('invited parent sees all shared areas while original owner retains control until explicit transfer',async()=>{
 user=parent;const space=(await(await post(care,{action:'create',name:'Fictional Christina',type:'Family'})).json()).id;
 for(const area of ['Home','School','Therapy'])assert.equal((await post(care,{action:'record',space,kind:'Goal',area,title:area+' goal',body:'Fictional',progress:0,date:'2026-09-26'})).status,200);
 const id=await invite(space,nancy.email,'Parent / guardian','All');user=nancy;
 assert.equal((await post(team,{action:'accept',id})).status,200);
 const detail=await(await get(care,'?space='+space)).json();assert.equal(detail.records.length,3);assert.equal(detail.access.role,'Parent / guardian');assert.equal(detail.access.owner,false);
 assert.equal((await post(care,{action:'record',space,kind:'Goal',area:'School',title:'Shared parent goal',body:'Fictional',progress:0,date:'2026-09-26'})).status,200);
 const memberId=(await(await get(care,'?space='+space)).json()).members?.[0]?.id;
 assert.equal(memberId,undefined);
 assert.equal((await post(care,{action:'transfer-owner',space,id:crypto.randomUUID(),acknowledged:true})).status,403);
 user=parent;const ownerDetail=await(await get(care,'?space='+space)).json();assert.equal(ownerDetail.access.owner,true);
 const parentMember=ownerDetail.members.find(m=>m.email===nancy.email);
 assert.ok(parentMember);
 assert.equal((await post(care,{action:'transfer-owner',space,id:parentMember.id,acknowledged:true})).status,200);
 assert.equal((await get(care,'?space='+space)).status,403);
 user=nancy;assert.equal((await(await get(care,'?space='+space)).json()).access.owner,true);
});
test('fictional family journey across parent, caregiver, teacher, records, messages and revocation',async()=>{
 const denisse={id:'fictional-denisse',email:'denisse@fiction.test'},caregiver={id:'fictional-nancy',email:'nancy@fiction.test'},teacher={id:'fictional-teacher',email:'teacher@fiction.test'};
 user=denisse;
 const created=await post(care,{action:'create',name:'Sample child for journey test',type:'Family'});assert.equal(created.status,201);const {id:space}=await created.json();
 for(const area of ['Home','School','Therapy'])assert.equal((await post(care,{action:'record',space,kind:'Goal',area,title:area+' sample goal',body:'Only fictional details',progress:0,date:'2026-09-27'})).status,200);
 async function join(person,role,scope){user=denisse;const r=await post(team,{action:'invite',space,email:person.email,role,scope,specialty:'General support',acknowledged:true});assert.equal(r.status,201);const {id}=await r.json();user=person;assert.equal((await post(team,{action:'accept',id})).status,200);}
 await join(caregiver,'Caregiver','Home');await join(teacher,'Teacher','School');
 const others=[
  [{id:'fictional-parent',email:'parent@fiction.test'},'Parent / guardian','All',3],
  [{id:'fictional-therapist',email:'therapist@fiction.test'},'Therapist','Therapy',1],
  [{id:'fictional-counselor',email:'counselor@fiction.test'},'Counselor','Therapy',1],
  [{id:'fictional-family',email:'family@fiction.test'},'Family member','Home',1],
  [{id:'fictional-admin',email:'admin@fiction.test'},'Administrator','School',1],
  [{id:'fictional-viewer',email:'viewer@fiction.test'},'Viewer','Home',1],
 ];
 for(const [person,role,scope,count] of others){await join(person,role,scope);const detail=await (await get(care,'?space='+space)).json();assert.equal(detail.records.length,count,role);assert.ok(detail.records.every(r=>scope==='All'||r.area===scope),role);if(['Administrator','Family member','Viewer'].includes(role))assert.equal((await post(care,{action:'record',space,kind:'Goal',area:scope,title:'Not allowed',body:'',progress:0,date:'2026-09-27'})).status,403,role);}
 user=caregiver;let view=await (await get(care,'?space='+space)).json();assert.deepEqual(view.records.map(r=>r.area),['Home']);
 const homeId=view.records[0].id;assert.equal((await post(care,{action:'progress',space,id:homeId,progress:40})).status,200);
 assert.equal((await post(care,{action:'record',space,kind:'Session',area:'School',title:'Blocked',body:'',progress:0,date:'2026-09-27'})).status,403);
 assert.equal((await post(messages,{space,to:denisse.email,body:'Could we coordinate pickup on Thursday?',acknowledged:true})).status,201);
 user=teacher;view=await (await get(care,'?space='+space)).json();assert.deepEqual(view.records.map(r=>r.area),['School']);
 assert.equal((await post(care,{action:'correct',space,id:homeId,title:'Wrong area',body:''})).status,403);
 const originalSchoolId=view.records[0].id;assert.equal((await post(care,{action:'correct',space,id:originalSchoolId,title:'Not my record',body:''})).status,403);
 assert.equal((await post(care,{action:'record',space,kind:'School update',area:'School',title:'Teacher fictional update',body:'Sample',progress:0,date:'2026-09-27'})).status,200);
 view=await (await get(care,'?space='+space)).json();const schoolId=view.records.find(r=>r.author===teacher.email).id;
 assert.equal((await post(care,{action:'correct',space,id:schoolId,title:'Corrected fictional school update',body:'Updated sample'})).status,200);
 user=denisse;view=await (await get(care,'?space='+space)).json();assert.equal(view.records.length,4);assert.equal(view.records.find(r=>r.id===homeId).progress,40);assert.equal(view.records.find(r=>r.id===schoolId).title,'Corrected fictional school update');
 const thread=await messages.GET(new Request('https://gps.test/api/messages?space='+space+'&with='+caregiver.email));assert.equal(thread.status,200);assert.equal((await thread.json()).messages.length,1);
 assert.equal((await post(care,{action:'delete-record',space,id:schoolId,acknowledged:true})).status,200);
 const member=view.members.find(m=>m.email===caregiver.email);assert.equal((await post(care,{action:'revoke',space,id:member.id})).status,200);
 user=caregiver;assert.equal((await get(care,'?space='+space)).status,403);assert.equal((await messages.GET(new Request('https://gps.test/api/messages?space='+space+'&with='+denisse.email))).status,403);
 user=teacher;assert.equal((await (await get(care,'?space='+space)).json()).records.length,1);
 user=denisse;view=await (await get(care,'?space='+space)).json();assert.equal(view.records.length,3);assert.ok(view.events.some(e=>e.action==='Deleted record '+schoolId));
 const selfAdvocate={id:'fictional-self',email:'self@fiction.test'};user=selfAdvocate;
 assert.equal((await post(team,{action:'preference',role:'Self advocate',specialty:'General support'})).status,200);
 assert.equal((await get(care,'?space='+space)).status,403);
 const own=await post(care,{action:'create',name:'Self advocate fictional workspace',type:'Family'});assert.equal(own.status,201);
 assert.equal((await (await get(team)).json()).spaces.length,1);
});
test('only the workspace owner can remove another owner profile and cannot remove their own owner identity',async()=>{
 const primary=parent,duplicate={id:'duplicate-owner',email:'old-owner@example.test'},parentUser={id:'full-parent',email:'full-parent@example.test'};
 user=primary;const space=(await(await post(care,{action:'create',name:'Fictional Owner Cleanup',type:'Family'})).json()).id;
 const duplicateMemberId='6f3c3a10-0000-4000-8000-000000000001';
 db.prepare("INSERT INTO care_members(id,space,email,role,scope,active) VALUES(? ,?,'old-owner@example.test','Owner','All',1)").run(duplicateMemberId,space);
 const parentInvite=await invite(space,parentUser.email,'Parent / guardian','All');user=parentUser;assert.equal((await post(team,{action:'accept',id:parentInvite})).status,200);
 user=primary;const ownerProfile=(await(await get(care,'?space='+space)).json()).members.find(m=>m.email===duplicate.email);assert.ok(ownerProfile);
 user=parentUser;assert.equal((await post(care,{action:'remove-member',space,id:ownerProfile.id})).status,403);
 assert.ok(db.prepare("SELECT 1 FROM care_members WHERE id=?").get(duplicateMemberId));
 user=primary;assert.equal((await post(care,{action:'remove-member',space,id:ownerProfile.id})).status,200);
 assert.equal(db.prepare("SELECT 1 FROM care_members WHERE id=?").get(duplicateMemberId),undefined);
 const selfMemberId='6f3c3a10-0000-4000-8000-000000000002';
 db.prepare("INSERT INTO care_members(id,space,email,role,scope,active) VALUES(?,?,'parent@example.test','Owner','All',1)").run(selfMemberId,space);
 assert.equal((await post(care,{action:'remove-member',space,id:selfMemberId})).status,409);
 assert.ok(db.prepare("SELECT 1 FROM care_members WHERE id=?").get(selfMemberId));
});
test('only an organization owner delegates an administrator; admins manage staff but cannot read unassigned records',async()=>{
 const orgOwner={id:'org-owner-role',email:'org-owner-role@example.test'},orgAdmin={id:'org-admin-role',email:'org-admin-role@example.test'},staff={id:'org-staff-role',email:'org-staff-role@example.test'};
 user=orgOwner;const space=(await(await post(care,{action:'create',name:'Fictional District',type:'Organization'})).json()).id;
 const profileId=crypto.randomUUID();db.prepare("INSERT INTO patient_profiles(id,space,name,overview,communication,strengths,needs,routines,safety,supports,goals,journey,private_notes,updated_at,updated_by) VALUES(?,?,?,'','','','','','','','','','',1,?)").run(profileId,space,'Fictional student',orgOwner.email);
 await post(care,{action:'record',space,profile:profileId,kind:'School update',area:'School',title:'Fictional record',body:'Private',progress:0,date:'2026-09-30'});
 const adminInvite=await post(team,{action:'invite',space,email:orgAdmin.email,role:'Organization administrator',scope:'All',specialty:'General support',acknowledged:true});assert.equal(adminInvite.status,201);const {id:inviteId}=await adminInvite.json();
 user=orgAdmin;assert.equal((await post(team,{action:'accept',id:inviteId})).status,200);
 const managerView=await(await get(care,'?space='+space)).json();assert.equal(managerView.access.manager,true);assert.equal(managerView.records.length,0);assert.equal(managerView.profiles.length,0);
 const deniedDelegate=await post(team,{action:'invite',space,email:'other-admin@example.test',role:'Organization administrator',scope:'All',specialty:'General support',acknowledged:true});assert.equal(deniedDelegate.status,403);
 const staffInvite=await post(team,{action:'invite',space,email:staff.email,role:'Teacher',scope:'School',specialty:'General support',acknowledged:true});assert.equal(staffInvite.status,201);
 const {id:staffInviteId}=await staffInvite.json();user=staff;assert.equal((await post(team,{action:'accept',id:staffInviteId})).status,200);
 user=orgAdmin;const members=(await(await get(care,'?space='+space)).json()).members;assert.ok(members.some(m=>m.email===staff.email&&m.active));
 assert.equal((await post(care,{action:'remove-member',space,id:members.find(m=>m.email===staff.email).id})).status,403);
 user=orgOwner;assert.equal((await post(care,{action:'remove-member',space,id:members.find(m=>m.email===staff.email).id})).status,200);
});
