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
function generate(n,random=Math.random){if(!Number.isInteger(n)||n<5||n>9)throw new Error('Taille invalide');for(let i=0;i<10000;i++){const p=candidate(n,random);if(solve(p.regions,n).count===1)return p}throw new Error('Réessaie de créer une grille.')}
function conflicts(cells,regions,n){const cats=[];cells.forEach((v,i)=>{if(v===2)cats.push(i)});const bad=new Set();for(let a=0;a<cats.length;a++)for(let b=a+1;b<cats.length;b++){const i=cats[a],j=cats[b],r=Math.floor(i/n),s=Math.floor(j/n),c=i%n,d=j%n;if(r===s||c===d||regions[i]===regions[j]||(Math.abs(r-s)<=1&&Math.abs(c-d)<=1)){bad.add(i);bad.add(j)}}return bad}
const api={generate,solve,conflicts};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Meowdoku=api;
})(typeof self!=='undefined'?self:globalThis);
