'use strict';
const assert=require('assert'),fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'..'),E=require(path.join(root,'guilde-engine.js')),D=require(path.join(root,'guilde-data.js')).GuildeData;
const defs=require(path.join(root,'new-traits.json'));let assertions=0;
const ok=(v,m)=>{assert(v,m);assertions++};
ok(E.check(D,true),'production dataset');
ok(D.characters.length===251,'same roster');ok(D.traits.length===51,'30 new traits');
for(const c of D.characters)for(const t of defs)ok(Object.prototype.hasOwnProperty.call(c.traitValues,t.id),'complete row '+c.id+' '+t.id);
const coverage={};
for(const t of defs){const profiles=D.selectionProfiles.filter(p=>p.traitIds.includes(t.id));coverage[t.id]=profiles.length;ok(profiles.length>0,'playable trait '+t.id);}
for(const p of D.selectionProfiles){
 const el=E.eligibility(D,p.themes);ok(el.ok,p.key);
 for(const t of el.traits){
  const state=E.create(D,{names:['A','B','C','D'],themes:p.themes,rng:()=>el.traits.indexOf(t)/el.traits.length+.000001});
  ok(state.secrets.every(x=>x===t.id),'assigned');
  for(const v of [true,false]){
   const c=el.pool.find(c=>c.traitValues[t.id]===v);ok(!!c,'both answers');
   const answer=E.ask(D,state,(state.turn+1)%4,c.id);ok(answer.answer===v,'canonical answer');
   ok(E.validate(D,JSON.parse(JSON.stringify(state))),'save roundtrip');
  }
  const target=(state.turn+1)%4;E.guess(D,state,target,t.id);ok(state.stage==='won','victory');
  ok(E.validate(D,JSON.parse(JSON.stringify(state))),'victory reload');
 }
}
console.log(JSON.stringify({assertions,characters:D.characters.length,traits:D.traits.length,profiles:D.selectionProfiles.length,coverage},null,2));
