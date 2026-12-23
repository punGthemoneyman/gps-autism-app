const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const ts=require("typescript");
const vm=require("node:vm");

function load(file){
 const out={};
 const code=ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 vm.runInNewContext(code,{exports:out,require(name){if(name==="@/lib/us-states")return load("lib/us-states.ts");return require(name)},URL,URLSearchParams});
 return out;
}

test("housing and disability legal resources cover every state and DC with secure, relevant directories",()=>{
 const {usStates}=load("lib/us-states.ts");
 const {getStateSupportResources}=load("lib/state-support-resources.ts");
 assert.equal(usStates.length,51);
 for(const [code,name] of usStates){
  const resources=getStateSupportResources(code);
  assert.equal(resources.length,9,`${name} resource count`);
  assert.ok(resources.some(item=>item.group==="Legal help & disability advocacy"&&item.name.includes(name)),`${name} legal path`);
  assert.ok(resources.some(item=>item.group==="Housing & homeownership"&&item.url===`https://www.hud.gov/states/${name.toLowerCase().replaceAll(" ","-")}`),`${name} HUD state page`);
  assert.ok(resources.some(item=>item.name==="Public housing, vouchers, and local housing authorities"&&item.url==="https://www.hud.gov/contactus/public-housing-contacts"),`${name} canonical HUD PHA directory`);
  assert.ok(resources.some(item=>item.name==="HUD-approved housing counselor"&&item.url==="https://www.hud.gov/hud-partners/single-family-about-housing-counseling"),`${name} current HUD housing counseling guide`);
  for(const item of resources){assert.equal(new URL(item.url).protocol,"https:",`${name}: ${item.name}`)}
  const ndrn=resources[0].url;
  if(code==="DC")assert.equal(ndrn,"https://www.ndrn.org/about/ndrn-member-agencies/");
  else assert.equal(new URL(ndrn).searchParams.get("agency_location"),name.toLowerCase());
 }
});
