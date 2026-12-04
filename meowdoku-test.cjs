'use strict';
const assert=require('node:assert/strict'),E=require('./meowdoku-engine');
let checked=0;
// Independent permutation enumeration checks the generator rather than trusting its solver.
function count(p){let count=0;const used=new Set(),path=[];function go(){const r=path.length;if(r===p.n){const colors=new Set(path.map((c,row)=>p.regions[row*p.n+c]));if(colors.size===p.n)count++;return}for(let c=0;c<p.n;c++){if(used.has(c)||(r&&Math.abs(c-path[r-1])<2))continue;used.add(c);path.push(c);go();path.pop();used.delete(c)}}go();return count}
for(let n=5;n<=9;n++)for(let trial=0;trial<80;trial++){
 const p=E.generate(n);assert.equal(count(p),1);assert.equal(E.solve(p.regions,n).count,1);
 for(let color=0;color<n;color++){const indices=p.regions.flatMap((v,i)=>v===color?[i]:[]),seen=new Set([indices[0]]),queue=[indices[0]];while(queue.length){const i=queue.pop(),r=Math.floor(i/n),c=i%n;for(const j of [r?i-n:-1,r<n-1?i+n:-1,c?i-1:-1,c<n-1?i+1:-1])if(j>=0&&p.regions[j]===color&&!seen.has(j)){seen.add(j);queue.push(j)}}assert.equal(seen.size,indices.length)}
 const cells=Array(n*n).fill(0);p.solution.forEach((c,r)=>cells[r*n+c]=2);assert.equal(E.conflicts(cells,p.regions,n).size,0);checked++;
}
for(const [a,b] of [[0,1],[0,5],[0,6],[0,2]]){let cells=Array(25).fill(0);cells[a]=cells[b]=2;assert.equal(E.conflicts(cells,Array(25).fill(0),5).size,2)}
console.log('PASS',checked,'unique connected puzzles, independent exhaustive solver, conflicts');
