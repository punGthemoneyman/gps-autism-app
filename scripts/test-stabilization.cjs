const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript'),{DatabaseSync}=require('node:sqlite');
const db=new DatabaseSync(':memory:');for(const f of fs.readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())db.exec(fs.readFileSync('drizzle/'+f,'utf8').replaceAll('--> statement-breakpoint',''));
let user=null,broken=false,upstream=async()=>Response.json({results:[]});
const raw={prepare(sql){if(broken)throw Error('offline');let args=[];return{bind(...a){args=a;return this},async first(){return db.prepare(sql).get(...args)||null},async all(){return{results:db.prepare(sql).all(...args)}},async run(){return{meta:{changes:Number(db.prepare(sql).run(...args).changes)}}}}}};
function load(file){const out={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports:out,require(n){if(n==='next/headers')return{headers:async()=>new Headers(user?{'oai-authenticated-user-id':user.id,'oai-authenticated-user-email':user.email}:{})};if(n==='@/lib/us-states')return load('lib/us-states.ts');if(n==='@/lib/raw-db')return{rawDb:()=>raw};if(n==='@/lib/profile-access')return{profileIdentity:async()=>user,profileJson:(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}})};if(n==='@/lib/email-auth')return{emailSession:async()=>null,emailAccountRemoved:async()=>false};if(n==='next/navigation')return{redirect:path=>{throw Error(path)}};return require(n)},Response,Request,Headers,URL,URLSearchParams,Date,AbortSignal,fetch:(...args)=>upstream(...args)});return out}
const safety=load('app/api/safety/route.ts'),story=load('app/api/story/route.ts'),providers=load('app/api/providers/route.ts'),auth=load('app/chatgpt-auth.ts');
const put=(body,origin='https://gps.test')=>new Request('https://gps.test/api/test',{method:'PUT',headers:{origin},body:typeof body==='string'?body:JSON.stringify(body)});
test('safety plan rejects anonymous/cross-origin writes, persists per account and surfaces storage failure',async()=>{
 const plan={contact:'Fictional person',phone:'555',meetingPlace:'Test place',calmSteps:'Quiet room',notes:'Sample'};
 user=null;assert.equal((await safety.GET()).status,401);assert.equal((await safety.PUT(put(plan))).status,401);
 user={id:'a',email:'a@test.invalid'};assert.equal((await safety.PUT(put(plan,'https://other.test'))).status,403);assert.equal((await safety.PUT(put({...plan,extra:true}))).status,400);assert.equal((await safety.PUT(put(plan))).status,200);
 user=null;assert.equal((await safety.GET()).status,401);user={id:'b',email:'b@test.invalid'};assert.equal((await(await safety.GET()).json()).plan,null);user={id:'a',email:'a@test.invalid'};assert.deepEqual((await(await safety.GET()).json()).plan,plan);assert.equal((await safety.GET()).headers.get('cache-control'),'private, no-store');
 broken=true;assert.equal((await safety.GET()).status,503);assert.equal((await safety.PUT(put(plan))).status,503);broken=false;
});
test('story is public but edits require founder identity, valid content and same origin',async()=>{
 user=null;assert.match((await(await story.GET()).json()).text,/GPS Autism began with a search for a better way/);assert.match((await(await story.GET()).json()).text,/Our life has had difficult chapters/);assert.equal((await story.PUT(put('Fictional story of sufficient length.'))).status,403);
 user={id:'other',email:'other@test.invalid'};assert.equal((await story.PUT(put('Fictional story of sufficient length.'))).status,403);
 user={id:'creator',email:'yougotthispun@gmail.com'};assert.equal((await story.PUT(put('Fictional story of sufficient length.','https://other.test'))).status,403);assert.equal((await story.PUT(put('short'))).status,400);assert.equal((await story.PUT(put('Fictional story of sufficient length.'))).status,200);assert.equal((await(await story.GET()).json()).text,'Fictional story of sufficient length.');
});
test('provider search validates input, filters inactive/outside-ZIP entries and reports upstream failures',async()=>{
 const get=q=>providers.GET(new Request('https://gps.test/api/providers'+q));assert.equal((await get('?zip=abc&state=AZ')).status,400);assert.equal((await get('?zip=85032')).status,400);assert.equal((await get('?zip=85032&state=XX')).status,400);assert.equal((await get('?zip=85032&state=AZ&page=-1')).status,400);assert.equal((await get('?zip=85032&state=AZ&specialty=constructor')).status,400);
 const entry={number:1234567890,basic:{status:'A',organization_name:'Fictional provider'},addresses:[{address_purpose:'LOCATION',postal_code:'850321234',address_1:'Sample street',city:'Phoenix',state:'AZ',telephone_number:'555'}]};
 let upstreamUrl;upstream=async url=>{upstreamUrl=new URL(url);return Response.json({results:[entry,{...entry,basic:{...entry.basic,status:'D'}},{...entry,addresses:[{...entry.addresses[0],postal_code:'85001'}]},{...entry,addresses:[{...entry.addresses[0],state:'CA'}]}]})};let result=await(await get('?zip=85032&state=AZ')).json();assert.equal(result.providers.length,1);assert.equal(result.state,'AZ');assert.equal(upstreamUrl.searchParams.get('state'),'AZ');assert.equal(result.source,'CMS NPPES NPI Registry');assert.match(result.coverage,/do not verify/);assert.equal(typeof result.searchedAt,'string');
 upstream=async url=>{upstreamUrl=new URL(url);return Response.json({results:[]})};assert.equal((await get('?zip=10001&state=NY&specialty=developmental')).status,200);assert.equal(upstreamUrl.searchParams.get('taxonomy_description'),'Developmental - Behavioral Pediatrics Physician');assert.equal((await get('?zip=10001&state=NY&specialty=audiology')).status,200);assert.equal(upstreamUrl.searchParams.get('taxonomy_description'),'Audiologist');
 upstream=async url=>{upstreamUrl=new URL(url);return Response.json({results:[entry,{...entry,number:1234567891,addresses:[{...entry.addresses[0],postal_code:'850011234'}]},{...entry,number:1234567892,addresses:[{...entry.addresses[0],postal_code:'900011234',state:'CA'}]}]})};
 result=await(await get('?zip=85032&state=AZ&scope=state')).json();assert.equal(result.scope,'state');assert.equal(result.providers.length,1);assert.match(result.providers[0].address,/85001/);assert.equal(upstreamUrl.searchParams.has('postal_code'),false);assert.match(result.coverage,/Limited sample/);assert.equal((await get('?zip=85032&state=AZ&scope=invalid')).status,400);
 upstream=async()=>new Response('',{status:500});assert.equal((await get('?zip=85032&state=AZ')).status,502);upstream=async()=>{throw Error('offline')};assert.equal((await get('?zip=85032&state=AZ')).status,502);
});
test('auth helpers reject offsite/reserved return paths and require complete platform identity',async()=>{
 for(const path of ['https://evil.test','//evil.test','/\\evil.test','/callback','/signin-with-chatgpt'])assert.equal(auth.chatGPTSignInPath(path),'/signin-with-chatgpt?return_to=%2F');
 assert.equal(auth.chatGPTSignInPath('/join?invite=test'),'/signin-with-chatgpt?return_to=%2Fjoin%3Finvite%3Dtest');user=null;assert.equal(await auth.getChatGPTUser(),null);user={id:'test',email:'test@example.test'};assert.equal((await auth.getChatGPTUser()).userId,'test');
});

test('date-only deadlines use the Phoenix calendar across UTC midnight and month boundaries',()=>{
 process.env.TZ='America/Phoenix';const dates=load('lib/task-dates.ts');
 assert.equal(dates.calendarDate(new Date('2026-09-26T01:00:00Z')),'2026-09-25');
 assert.equal(dates.calendarDaysFrom(new Date('2026-09-26T01:00:00Z'),7),'2026-10-02');
});

test('nationwide resource location supports every state and DC with state-specific IDEA links',()=>{
 const stateModule=load('lib/us-states.ts');assert.equal(stateModule.usStates.length,51);assert.equal(stateModule.getUsStateName('AZ'),'Arizona');assert.equal(stateModule.getUsStateName('NY'),'New York');assert.equal(stateModule.stateIdeaUrl('NY'),'https://sites.ed.gov/idea/state/new-york/');assert.equal(stateModule.isUsStateCode('XX'),false);
 const guide=load('lib/condition-guide.ts');assert.equal(guide.generalEvaluationSources.some(source=>source.url.includes('az.gov')),false);assert.equal(guide.conditionGuide.length,10);
});

test('every care-team navigation tab has a matching routable page value',()=>{
 const page=fs.readFileSync('app/sections/care-team/[tab]/page.tsx','utf8');
 const professional=fs.readFileSync('app/professional.tsx','utf8');
 for(const tab of ['overview','patient-profile','people','records','access','my-profile','institution','video']){
  assert.match(professional,new RegExp(`id:\\s*["']${tab}["']`),`${tab} navigation tab`);
  assert.match(page,new RegExp(`["']${tab}["']`),`${tab} route allowlist`);
 }
});
