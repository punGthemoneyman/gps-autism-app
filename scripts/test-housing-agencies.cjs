const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const output={},states={isUsStateCode:value=>['AZ','IL'].includes(value)};
let upstream=async()=>Response.json({features:[]}),requested;
vm.runInNewContext(ts.transpileModule(fs.readFileSync('app/api/housing-agencies/route.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports:output,require:name=>name==='@/lib/us-states'?states:require(name),URL,URLSearchParams,Response,AbortSignal,Date,fetch:(...args)=>{requested=args[0];return upstream(...args)}});
const search=q=>output.GET(new Request('https://gps.test/api/housing-agencies?'+q));
test('HUD housing offices are separated by ZIP and state; failures are not mistaken for empty results',async()=>{
 assert.equal((await search('state=AZ&zip=bad')).status,400);
 assert.equal((await search('state=XX&zip=85020')).status,400);
 const item=(state,zip,name)=>({attributes:{PARTICIPANT_CODE:name,FORMAL_PARTICIPANT_NAME:name,STD_ST:state,STD_ZIP5:zip,STD_CITY:'Test city'}});
 upstream=async()=>Response.json({features:[item('AZ','85020','Local'),item('AZ','85201','State'),item('IL','85020','Other state'),item('AZ','bad','Bad ZIP')],exceededTransferLimit:true});
 const result=await(await search('state=AZ&zip=85020')).json();
 assert.equal(result.local.length,1);assert.equal(result.local[0].name,'Local');assert.equal(result.statewide.length,1);assert.equal(result.statewide[0].name,'State');assert.equal(result.partial,true);
 assert.equal(new URL(requested).searchParams.get('where'),"STD_ST='AZ'");
 upstream=async()=>Response.json({error:{message:'failed'}});assert.equal((await search('state=AZ&zip=85020')).status,502);
 upstream=async()=>{throw Error('offline')};assert.equal((await search('state=AZ&zip=85020')).status,502);
});

test('ZIP offices are fetched independently when the state listing is capped',async()=>{
 upstream=async url=>Response.json({features:new URL(url).searchParams.get('where').includes('STD_ZIP5')?[{attributes:{FORMAL_PARTICIPANT_NAME:'Local office',STD_ST:'AZ',STD_ZIP5:'85020'}}]:[{attributes:{FORMAL_PARTICIPANT_NAME:'Other office',STD_ST:'AZ',STD_ZIP5:'85201'}}],exceededTransferLimit:true});
 const result=await(await search('state=AZ&zip=85020')).json();assert.equal(result.local[0].name,'Local office');assert.equal(result.statewide[0].name,'Other office');assert.equal(result.partial,true);
});
