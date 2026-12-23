const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const output={},states={isUsStateCode:value=>['AZ','IL'].includes(value)};
let upstream=async()=>Response.json({features:[]}),requested=[];
vm.runInNewContext(ts.transpileModule(fs.readFileSync('app/api/health-centers/route.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports:output,require:name=>name==='@/lib/us-states'?states:require(name),URL,URLSearchParams,Response,AbortSignal,Date,fetch:(...args)=>{requested.push(args[0]);return upstream(...args)}});
const search=q=>output.GET(new Request('https://gps.test/api/health-centers?'+q));
test('HRSA results separate ZIP and state, validate input, and report failures',async()=>{
 assert.equal((await search('state=AZ&zip=bad')).status,400);assert.equal((await search('state=XX&zip=85020')).status,400);
 const item=(state,zip,name)=>({attributes:{OBJECTID:1,SITE_NM:name,SITE_STATE_ABBR:state,CMN_ZIP_CD:zip}});
 upstream=async url=>Response.json({features:new URL(url).searchParams.get('where').includes("CMN_ZIP_CD='")?[item('AZ','85020','Local'),item('IL','85020','Other state')]:[item('AZ','85201','State'),item('AZ','85020','Wrong group')],exceededTransferLimit:true});
 const result=await(await search('state=AZ&zip=85020')).json();assert.equal(result.local.length,1);assert.equal(result.local[0].name,'Local');assert.equal(result.statewide.length,1);assert.equal(result.statewide[0].name,'State');assert.equal(result.partial,true);
 assert.equal(requested.length,2);assert.equal(result.localNext,2);assert.equal(result.stateNext,2);
 requested=[];await search('state=AZ&zip=85020&stateOffset=100');assert.equal(new URL(requested[1]).searchParams.get('resultOffset'),'100');assert.equal((await search('state=AZ&zip=85020&stateOffset=-1')).status,400);
 upstream=async()=>Response.json({error:{message:'failed'}});assert.equal((await search('state=AZ&zip=85020')).status,502);
});
