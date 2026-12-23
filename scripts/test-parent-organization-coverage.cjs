const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
test('parent organization source data covers every selectable state and cites a CPIR regional source',()=>{
 const source=fs.readFileSync('lib/us-states.ts','utf8'),states=[...source.matchAll(/\["[A-Z]{2}", "([^"]+)"\]/g)].map(x=>x[1]);
 const data=JSON.parse(fs.readFileSync('lib/state-parent-organizations.json','utf8'));
 assert.equal(states.length,51);for(const state of states){assert.ok(data[state]?.names.length,state);assert.match(data[state].source,/^https:\/\/www\.parentcenterhub\.org\/region-[abcd]\/$/);}
});
