'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),E=require('./meowdoku-engine');
const sandbox={self:{}};vm.runInNewContext(fs.readFileSync('meowdoku-pool.js','utf8'),sandbox);const pool=sandbox.self.MeowdokuPool;
let checked=0,hints=0;for(let n=5;n<=10;n++){
 for(const regions of pool[n]){const s=E.solve(regions,n);assert.equal(s.count,1);const rating=E.rate(regions,n);assert(rating.hard,JSON.stringify(rating));assert(rating.score>=(n<=6?5:n===7?6:n===8?7:n===9?8:10));assert(rating.minRegion>=2);assert(['locked','blocking'].includes(E.hint(Array(n*n).fill(0),regions,n).kind));for(let color=0;color<n;color++){const all=Array.from(regions).flatMap((v,i)=>v===color?[i]:[]),seen=new Set([all[0]]),q=[all[0]];while(q.length){const i=q.pop(),r=Math.floor(i/n),c=i%n;for(const j of [r?i-n:-1,r<n-1?i+n:-1,c?i-1:-1,c<n-1?i+1:-1])if(j>=0&&regions[j]===color&&!seen.has(j)){seen.add(j);q.push(j)}}assert.equal(seen.size,all.length)}
 for(let trial=0;trial<12;trial++){const cells=Array(n*n).fill(0);for(let i=0;i<n*n;i++)if(s.solution[Math.floor(i/n)]!==i%n&&Math.random()<.45)cells[i]=1;const h=E.hint(cells,regions,n);for(const i of h.marks)assert.notEqual(s.solution[Math.floor(i/n)],i%n);hints++}checked++}
 const seen=[];for(let i=0;i<80;i++){const p=E.fromPool(n,pool[n],seen);assert(p);assert.equal(E.solve(p.regions,n).count,1);assert(E.rate(p.regions,n).hard);seen.push(E.fingerprint(p.regions))}assert.equal(new Set(seen).size,80);
}
for(let n=5;n<=10;n++){const p=E.fromPool(n,pool[n]),cells=Array(n*n).fill(0),cat=p.solution[0];cells[cat]=2;const h=E.hint(cells,p.regions,n);assert.equal(h.kind,'direct');assert(h.marks.length);h.marks.forEach(i=>assert.notEqual(p.solution[Math.floor(i/n)],i%n))}
console.log('PASS',checked,'hard-rated unique connected pooled grids (no single-cell regions); 480 fresh transformed layouts;',hints,'logical hints do not exclude any solution');
