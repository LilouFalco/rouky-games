'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),E=require('../guilde-engine.js');
const clone=x=>JSON.parse(JSON.stringify(x));
const read=text=>{const ctx={};vm.runInNewContext(text,ctx);return clone(ctx.GuildeData)};
// Pin the actually shipped v2 matrix, not a synthetic reduced fixture.
const old=read(execFileSync('git',['show','462e20bba5a82eab34fa5ae8e484e67a3756304d:guilde-data.js'],{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024}));
assert.equal(E.revision(old),'actual-five-themes-final-lol-correction:fb58857b');
const expanded=clone(old),id='compat_test_added',profile=expanded.selectionProfiles.find(p=>p.key==='lol');
expanded.traits.push({id,label:'Compat test',definition:'Test-only append-only trait.'});
// Find a balanced, distinct actual-roster vector without changing any existing cells.
const vectors=new Set(profile.traitIds.map(t=>profile.characterIds.map(cid=>expanded.characters.find(c=>c.id===cid).traitValues[t]?'1':'0').join('')));
const chosen=profile.characterIds.slice(0,3);assert(!vectors.has(profile.characterIds.map(cid=>chosen.includes(cid)?'1':'0').join('')));
for(const c of expanded.characters){const v=chosen.includes(c.id);c.traitValues[id]=v;if(v)c.traits.push(id);c.sources.push({accepted:true,facts:{[id]:v}})}
profile.traitIds.push(id);expanded.dictionarySha256='a'.repeat(64);expanded.selectionProfiles.forEach(p=>p.dictionarySha256=expanded.dictionarySha256);expanded.revision='compat-test-expanded';E.check(expanded);
let assertions=0;
const ok=(value)=>{assert(value);assertions++};
function states(theme){const start=E.create(old,{names:['A','B','C'],themes:theme.split('+'),rng:()=>0});const pending=clone(start);E.ask(old,pending,1,E.eligibility(old,pending.themes).pool[0].id);const wrong=E.eligibility(old,pending.themes).traits.find(t=>t.id!==pending.secrets[2]).id;E.guess(old,pending,2,wrong);const won=clone(pending);E.guess(old,won,0,won.secrets[0]);return[start,pending,won]}
function verifyDataset(next){E.check(next);for(const p of old.selectionProfiles)for(const original of states(p.key)){
 const before=JSON.stringify(original), migrated=E.migrate(next,original);ok(migrated&&E.validate(next,migrated));ok(JSON.stringify(original)===before);ok(migrated.rev===E.revision(next));ok(JSON.stringify(migrated.events)===JSON.stringify(original.events));ok(E.migrate(next,migrated)===migrated);
 if(migrated.stage==='play'){const target=(migrated.turn+1)%migrated.names.length;E.ask(next,migrated,target,E.eligibility(next,migrated.themes).pool[0].id);ok(E.validate(next,migrated))}
}}
verifyDataset(expanded);
const [start,pending,won]=states('lol');
for(const mutate of [s=>s.seal='bad',s=>s.rev='unknown',s=>s.events[0].answer=!s.events[0].answer,s=>s.queries[1][0].answer=!s.queries[1][0].answer,s=>s.events[1].ok=true,s=>s.turn=0,s=>s.last.traitLabel='tampered']){const bad=clone(pending);mutate(bad);ok(E.migrate(expanded,bad)===null)}
const tamperedWin=clone(won);tamperedWin.winner=1;ok(E.migrate(expanded,tamperedWin)===null);
const forged=clone(start);forged.secrets[0]=id;forged.seal=E.seal(forged);ok(E.migrate(expanded,forged)===null);
for(const mutate of [d=>d.traits[0].definition+=' drift',d=>d.characters[0].name+=' drift',d=>d.characters[0].identity.referenceScope+=' drift',d=>d.selectionProfiles[0].characterIds.reverse(),d=>d.selectionProfiles[0].traitIds.reverse(),d=>{const c=d.characters[0],t=old.traits[0].id;c.traitValues[t]=!c.traitValues[t]},d=>d.characters.pop()]){const drift=clone(expanded);mutate(drift);ok(E.migrate(drift,pending)===null)}
const reversed=clone(expanded);reversed.traits.reverse();ok(E.migrate(reversed,pending)===null);
// Optional minMatches changes only explicitly annotated traits, never the default.
const scarce=clone(expanded),t=scarce.traits.find(t=>t.id===id);t.minMatches=2;
for(const c of scarce.characters){const v=chosen.slice(0,2).includes(c.id);c.traitValues[id]=v;c.traits=c.traits.filter(x=>x!==id);if(v)c.traits.push(id);c.sources[c.sources.length-1].facts[id]=v}
ok(E.check(scarce));ok(E.eligibility(scarce,['lol']).ok);delete t.minMatches;ok(!E.eligibility(scarce,['lol']).ok);t.minMatches=2;ok(E.check(scarce));
for(const invalid of [null,undefined,1,0,-1,2.5,'2',NaN,Infinity]){t.minMatches=invalid;assert.throws(()=>E.check(scarce));assertions++}
const live=read(fs.readFileSync(path.join(root,'guilde-data.js'),'utf8'));if(E.revision(live)!==E.revision(old))verifyDataset(live);
console.log(JSON.stringify({ok:true,assertions,profiles:old.selectionProfiles.length,legacyRevision:E.revision(old),liveRevision:E.revision(live)}));
