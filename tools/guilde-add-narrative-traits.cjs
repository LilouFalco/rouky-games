'use strict';
// Append reviewed narrative lore without changing previous character pools or answers.
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const root=path.resolve(__dirname,'..');
const vm=require('vm'),{execFileSync}=require('child_process');
const sandbox={};vm.runInNewContext(execFileSync('git',['show','462e20bba5a82eab34fa5ae8e484e67a3756304d:guilde-data.js'],{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024}),sandbox);
const base=JSON.parse(JSON.stringify(sandbox.GuildeData));
const definitions=JSON.parse(fs.readFileSync(path.join(root,'new-traits.json'),'utf8'));
for(const id of ['vastaya','minor'])definitions.find(t=>t.id===id).minMatches=2;
const all=Object.assign({},...base.themes.map(t=>JSON.parse(fs.readFileSync(path.join(root,'traits-'+t.id+'.json'),'utf8'))));
for(const c of base.characters){
 const row=all[c.id];if(!row)throw Error('Missing character '+c.id);
 const facts={};c.shortReasons=c.shortReasons||{};
 for(const t of definitions){
  if(!Object.prototype.hasOwnProperty.call(row.values,t.id))throw Error('Missing cell '+c.id+' '+t.id);
  const v=row.values[t.id];if(v!==null&&typeof v!=='boolean')throw Error('Invalid cell');
  c.traitValues[t.id]=v;if(v!==null)facts[t.id]=v;
  if(row.reasons&&row.reasons[t.id])c.shortReasons[t.id]=row.reasons[t.id];
 }
 c.sources.push({accepted:true,sourceType:'reviewed_narrative_canon_classification',url:row.sources[0],urls:row.sources,facts,method:'Reviewed canon judgment within identity.referenceScope. Null means unresolved, not a negative. Definitions include story spoilers.'});
 c.traits=base.traits.concat(definitions).filter(t=>c.traitValues[t.id]===true).map(t=>t.id);
}
base.traits.push(...definitions);
base.dictionarySha256=crypto.createHash('sha256').update(JSON.stringify(base.traits)).digest('hex');
for(const p of base.selectionProfiles){
 const pool=p.characterIds.map(id=>base.characters.find(c=>c.id===id));
 const vectors=new Set(p.traitIds.map(id=>pool.map(c=>c.traitValues[id]?'1':'0').join('')));
 for(const t of definitions){
  if(pool.some(c=>typeof c.traitValues[t.id]!=='boolean'))continue;
  const n=pool.filter(c=>c.traitValues[t.id]).length;
  if(n<(t.minMatches||3)||pool.length-n<3)continue;
  const vector=pool.map(c=>c.traitValues[t.id]?'1':'0').join('');
  if(vectors.has(vector))continue;
  vectors.add(vector);p.traitIds.push(t.id);
 }
 p.dictionarySha256=base.dictionarySha256;
}
base.revision='narrative-traits-2026-10-31';
fs.writeFileSync(path.join(root,'guilde-data.js'),"/* Reviewed base matrix plus narrative traits. See new-traits.json and traits-*.json. */\n(function(g){'use strict';g.GuildeData="+JSON.stringify(base)+"})(typeof self!=='undefined'?self:this);\n");
console.log(JSON.stringify({characters:base.characters.length,traits:base.traits.length,profiles:base.selectionProfiles.map(p=>({key:p.key,traits:p.traitIds.length,characters:p.characterIds.length})),newTraits:definitions.map(t=>({id:t.id,yes:base.characters.filter(c=>c.traitValues[t.id]===true).length,unknown:base.characters.filter(c=>c.traitValues[t.id]===null).length,profiles:base.selectionProfiles.filter(p=>p.traitIds.includes(t.id)).length}))},null,2));
