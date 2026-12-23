const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const exported={};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/local-resource-directories.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports:exported});
test('each help category includes an HTTPS source, with government and nonprofit options',()=>{
 const {resourceTopics,localResourceDirectories}=exported;
 for(const topic of resourceTopics.filter(value=>value!=='All help')) assert.ok(localResourceDirectories.some(item=>item.topics.includes(topic)),`missing ${topic}`);
 assert.ok(localResourceDirectories.some(item=>item.sector==='Government'));
 assert.ok(localResourceDirectories.some(item=>item.sector==='Nonprofit'));
 assert.equal(new Set(localResourceDirectories.map(item=>item.name)).size,localResourceDirectories.length);
 for(const item of localResourceDirectories){assert.equal(new URL(item.url).protocol,'https:');assert.ok(item.organization && item.detail);}
});
