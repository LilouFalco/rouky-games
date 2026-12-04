'use strict';
/* Small exhaustive row solver. A puzzle is accepted only after counting exactly one solution. */
(function(root){
function shuffle(a,random=Math.random){for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function solve(regions,n,limit=2){
 let count=0,solution=null;const cols=Array(n).fill(false),colors=Array(n).fill(false),path=[];
 function visit(r){if(count>=limit)return;if(r===n){count++;solution=path.slice();return}
  for(let c=0;c<n;c++){const color=regions[r*n+c];if(cols[c]||colors[color]||(r&&Math.abs(path[r-1]-c)<=1))continue;
   cols[c]=colors[color]=true;path.push(c);visit(r+1);path.pop();cols[c]=colors[color]=false;
  }
 }visit(0);return{count,solution};
}
function permutation(n,random){const p=[],used=new Set();function go(){if(p.length===n)return true;for(const c of shuffle(Array.from({length:n},(_,i)=>i),random)){if(used.has(c)||(p.length&&Math.abs(p[p.length-1]-c)<=1))continue;p.push(c);used.add(c);if(go())return true;used.delete(c);p.pop()}return false}go();return p}
function candidate(n,random){
 const solution=permutation(n,random),regions=Array(n*n).fill(-1),frontier=Array.from({length:n},()=>[]),weights=Array.from({length:n},()=>0.05+Math.pow(random(),3));
 function add(i,color){regions[i]=color;const r=Math.floor(i/n),c=i%n;for(const j of [r?i-n:-1,r<n-1?i+n:-1,c?i-1:-1,c<n-1?i+1:-1])if(j>=0&&regions[j]===-1)frontier[color].push(j)}
 solution.forEach((c,r)=>{regions[r*n+c]=r});solution.forEach((c,r)=>add(r*n+c,r));
 while(frontier.some(a=>a.length)){let total=0;frontier.forEach((a,c)=>{if(a.length)total+=weights[c]});let pick=random()*total,color=0;for(;color<n-1;color++){if(frontier[color].length)pick-=weights[color];if(pick<0)break}if(!frontier[color].length)continue;const list=frontier[color],k=Math.floor(random()*list.length),i=list[k];list[k]=list[list.length-1];list.pop();if(regions[i]===-1)add(i,color)}
 return{n,regions,solution};
}
function generate(n,random=Math.random,maxMs=Infinity){const started=Date.now();if(!Number.isInteger(n)||n<5||n>10)throw new Error('Taille invalide');for(let i=0;i<10000 && Date.now()-started<maxMs;i++){const p=candidate(n,random);if(solve(p.regions,n).count===1)return p}throw new Error('Réessaie de créer une grille.')}
function conflicts(cells,regions,n){const cats=[];cells.forEach((v,i)=>{if(v===2)cats.push(i)});const bad=new Set();for(let a=0;a<cats.length;a++)for(let b=a+1;b<cats.length;b++){const i=cats[a],j=cats[b],r=Math.floor(i/n),s=Math.floor(j/n),c=i%n,d=j%n;if(r===s||c===d||regions[i]===regions[j]||(Math.abs(r-s)<=1&&Math.abs(c-d)<=1)){bad.add(i);bad.add(j)}}return bad}
function fingerprint(regions){const map=new Map();return regions.map(v=>{if(!map.has(v))map.set(v,map.size);return map.get(v)}).join(',')}
function fromPool(n,pool,seen=[]){
 const choices=shuffle(Array.from({length:pool.length*8},(_,i)=>i));
 for(const choice of choices){const source=pool[Math.floor(choice/8)],mode=choice%8,labels=shuffle(Array.from({length:n},(_,i)=>i)),regions=Array(n*n);
  for(let r=0;r<n;r++)for(let c=0;c<n;c++){let y=r,x=c;if(mode&1)[y,x]=[x,y];if(mode&2)y=n-1-y;if(mode&4)x=n-1-x;regions[r*n+c]=labels[source[y*n+x]]}
  if(!seen.includes(fingerprint(regions))){const rating=rate(regions,n);if(rating.hard)return{n,regions,solution:solve(regions,n).solution,rating}}
 }return null;
}
function hint(cells,regions,n,includeDirect=true){
 const index=Array.from({length:n*n},(_,i)=>i),cats=index.filter(i=>cells[i]===2);
 const free=index.filter(i=>cells[i]===0&&!cats.some(j=>Math.floor(i/n)===Math.floor(j/n)||i%n===j%n||regions[i]===regions[j]||(Math.abs(Math.floor(i/n)-Math.floor(j/n))<=1&&Math.abs(i%n-j%n)<=1)));
 if(includeDirect)for(const cat of cats){const r=Math.floor(cat/n),c=cat%n,marks=index.filter(i=>cells[i]===0&&(Math.floor(i/n)===r||i%n===c||regions[i]===regions[cat]||(Math.abs(Math.floor(i/n)-r)<=1&&Math.abs(i%n-c)<=1)));if(marks.length)return{kind:'direct',text:'Ce chat occupe déjà sa ligne, sa colonne et sa couleur. Aucun autre chat ne peut s’y installer, ni toucher ce chat, même en diagonale. Tu peux barrer les cases en pointillés.',focus:[cat],marks}}
 const groups=[];for(let k=0;k<n;k++)for(const type of ['color','row','column']){const all=index.filter(i=>type==='color'?regions[i]===k:type==='row'?Math.floor(i/n)===k:i%n===k);if(all.some(i=>cells[i]===2))continue;groups.push({type,k,all,candidates:all.filter(i=>free.includes(i))})}
 if(groups.some(g=>!g.candidates.length))return{kind:'blocked',text:'Une ligne, une colonne ou une couleur n’a plus de case libre. Une croix est peut-être de trop. Annule ta dernière action pour vérifier.',focus:groups.find(g=>!g.candidates.length).all,marks:[]};
 const single=groups.find(g=>g.candidates.length===1);
 if(single){const name=single.type==='color'?'cette couleur':single.type==='row'?'cette ligne':'cette colonne';return{kind:'single',text:'Il ne reste qu’une case libre dans '+name+'. Toutes les autres sont barrées ou occupées. Tu peux donc y placer toi-même le prochain chat.',focus:single.all,marks:[]}}
 for(const g of groups){
  if(g.type==='color'){for(const axis of ['row','column']){const value=i=>axis==='row'?Math.floor(i/n):i%n,k=value(g.candidates[0]);if(!g.candidates.every(i=>value(i)===k))continue;const marks=free.filter(i=>value(i)===k&&regions[i]!==g.k);if(marks.length)return{kind:'locked',text:'Le chat de cette couleur est forcément dans la même '+(axis==='row'?'ligne':'colonne')+'. Les cases des autres couleurs sur cette '+(axis==='row'?'ligne':'colonne')+' peuvent donc être barrées.',focus:g.all,marks}}}
  else{const color=regions[g.candidates[0]];if(g.candidates.every(i=>regions[i]===color)){const marks=free.filter(i=>regions[i]===color&&!g.all.includes(i));if(marks.length)return{kind:'locked',text:'Toutes les cases libres de cette '+(g.type==='row'?'ligne':'colonne')+' sont de la même couleur. Le chat de cette couleur sera ici, donc tu peux barrer le reste de sa zone.',focus:g.all,marks}}}
 }
 // A candidate that would empty another required group can safely be crossed out.
 for(const i of free){const blocked=j=>i!==j&&(Math.floor(i/n)===Math.floor(j/n)||i%n===j%n||regions[i]===regions[j]||(Math.abs(Math.floor(i/n)-Math.floor(j/n))<=1&&Math.abs(i%n-j%n)<=1));
  const empty=groups.find(g=>!g.candidates.includes(i)&&g.candidates.every(blocked));
  if(empty)return{kind:'blocking',text:'Un chat dans la case en pointillés bloquerait toutes les cases encore possibles de '+(empty.type==='color'?'la couleur surlignée':empty.type==='row'?'la ligne surlignée':'la colonne surlignée')+'. Cette case peut donc être barrée.',focus:empty.all,marks:[i]};
 }
 return{kind:'inspect',text:'Compare les couleurs qui n’ont que deux ou trois cases libres. Imagine un chat dans chacune, puis vérifie qu’il reste une place dans chaque ligne, colonne et couleur. Aucune croix immédiate n’est déduite ici.',focus:groups.sort((a,b)=>a.candidates.length-b.candidates.length)[0]?.all||[],marks:[]};
}
// Human-style steps only. Singles alone do not earn difficulty points.
function rate(regions,n){
 const sizes=Array(n).fill(0);regions.forEach(v=>sizes[v]++);const cells=Array(n*n).fill(0),steps={single:0,locked:0,blocking:0};let solved=false;
 for(let k=0;k<n*n+n;k++){
  if(cells.filter(v=>v===2).length===n){solved=true;break}
  const h=hint(cells,regions,n,false);
  if(h.kind==='single'){const i=h.focus.find(i=>{if(cells[i])return false;const test=cells.slice();test[i]=2;return conflicts(test,regions,n).size===0});if(i===undefined)break;cells[i]=2;steps.single++}
  else if(h.marks.length){h.marks.forEach(i=>cells[i]=1);steps[h.kind]=(steps[h.kind]||0)+1}
  else break;
 }
 const score=steps.locked+2*steps.blocking,minScore=n<=6?5:n===7?6:n===8?7:n===9?8:10;
 return{...steps,score,solved,minRegion:Math.min(...sizes),hard:solved&&Math.min(...sizes)>=2&&score>=minScore};
}
function generateHard(n,random=Math.random,maxMs=450){
 if(!Number.isInteger(n)||n<5||n>10)throw Error('Taille invalide');
 const start=Date.now();
 for(let k=0;k<100000&&Date.now()-start<maxMs;k++){const p=candidate(n,random),sizes=Array(n).fill(0);p.regions.forEach(v=>sizes[v]++);if(sizes.some(v=>v<2)||solve(p.regions,n).count!==1)continue;const rating=rate(p.regions,n);if(rating.hard)return{...p,rating}}
 throw Error('Une grille plus corsée est en préparation.');
}
const api={generate,generateHard,rate,solve,conflicts,fingerprint,fromPool,hint};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Meowdoku=api;
})(typeof self!=='undefined'?self:globalThis);
