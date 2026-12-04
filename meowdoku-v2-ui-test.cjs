'use strict';
const {webkit,chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),E=require('./meowdoku-engine');
const bundle={self:{}};vm.runInNewContext(fs.readFileSync('meowdoku-pool.js','utf8'),bundle);const pool=bundle.self.MeowdokuPool;
const base=process.env.BASE||'http://localhost:32688/',KEY='rouky-meowdoku-v2';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function state(p){return p.evaluate(k=>JSON.parse(localStorage.getItem(k)),KEY)}
async function ready(p){await p.waitForFunction(()=>document.querySelector('#loading').hidden&&document.querySelectorAll('.cell').length>=25)}
async function fit(p){const a=await p.evaluate(()=>({h:innerHeight,w:innerWidth,sh:document.documentElement.scrollHeight,bh:document.body.scrollHeight,rects:['header','.hud','.rules','#board','#status','footer'].map(s=>{const r=document.querySelector(s).getBoundingClientRect();return {s,x:r.x,y:r.y,w:r.width,h:r.height}})}));assert(a.sh<=a.h&&a.bh<=a.h,JSON.stringify(a));for(const r of a.rects){assert(r.x>=0&&r.y>=0&&r.x+r.w<=a.w+1&&r.y+r.h<=a.h+1,JSON.stringify(r))}const b=await p.locator('.cell').first().boundingBox();assert(b.width>=31&&b.height>=31,JSON.stringify(b));return a}
async function tap(p,i){await p.locator('.cell').nth(i).click();await p.waitForTimeout(280)}
async function cat(p,i){await p.locator('.cell').nth(i).dblclick({delay:65});await p.waitForTimeout(280)}
async function point(p,i){const b=await p.locator('.cell').nth(i).boundingBox();return {x:b.x+b.width/2,y:b.y+b.height/2}}
async function fixture(p,s){await p.evaluate(({s,KEY})=>localStorage.setItem(KEY,JSON.stringify(s)),{s,KEY});await p.reload();await ready(p)}
(async()=>{
 const report=[];
 for(const [engine,type] of Object.entries({webkit,chromium})){
 const browser=await type.launch({headless:true});
 for(const [width,height] of [[375,667],[390,844]]){
 const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true});const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(base+'meowdoku.html');await ready(p);await fit(p);
 let s=await state(p),n=s.puzzle.n,solution=E.solve(s.puzzle.regions,n).solution,correct=solution[0],wrong=Array.from({length:n*n},(_,i)=>i).find(i=>solution[Math.floor(i/n)]!==i%n);
 assert.equal(n,7);assert(E.rate(s.puzzle.regions,n).hard);
 // Single tap marks; second single tap attempts cat and loses one life if wrong.
 await tap(p,wrong);assert.equal((await state(p)).cells[wrong],1);assert.equal((await state(p)).lives,3);
 await tap(p,wrong);assert.equal((await state(p)).lives,2);
 await p.click('#undo');assert.equal((await state(p)).lives,2);
 await p.click('#reset');await p.click('#accept');assert.equal((await state(p)).lives,3);
 // A rapid double tap on solution never charges an intermediate X mistake.
 await cat(p,correct);s=await state(p);assert.equal(s.lives,3);assert.equal(s.cells[correct],2);
 assert.equal(s.cells.filter(v=>v===2).length,1);assert.equal(s.cells.filter(v=>v===1).length,0); // No automatic crosses.
 await p.click('#hint');assert.match(await p.locator('#hint-text').textContent(),/Ce chat occupe/);assert.equal((await state(p)).cells.filter(v=>v===1).length,0);await p.click('#close-hint');
 await p.click('#undo');assert((await state(p)).cells.every(v=>v===0));
 // A solution cell accepts X without any mistake; another tap places that cat.
 await tap(p,correct);assert.equal((await state(p)).lives,3);assert.equal((await state(p)).cells[correct],1);assert.equal(await p.locator('.error,.flash').count(),0);await tap(p,correct);assert.equal((await state(p)).cells[correct],2);assert.equal((await state(p)).lives,3);
 await p.click('#reset');await p.click('#accept');
 // Hold on a solution cell also places only a white X, without consuming a heart.
 let solPoint=await point(p,correct);await p.mouse.move(solPoint.x,solPoint.y);await p.mouse.down();await p.waitForTimeout(330);await p.mouse.move((await point(p,correct+1<n?correct+1:correct-1)).x,solPoint.y,{steps:2});await p.mouse.up();assert.equal((await state(p)).cells[correct],1);assert.equal((await state(p)).lives,3);assert.equal(await p.locator('.error,.flash').count(),0);await p.click('#undo');
 // Real pointer hold and sweep, one atomic undo, including a skipped-over middle cell.
 const row=Array.from({length:n},(_,i)=>i).filter(i=>i!==correct);let pair=null;for(let i=0;i<n-2;i++)if(![i,i+1,i+2].includes(correct)){pair=[i,i+2];break}if(!pair)pair=[n,n+1];
 let a=await point(p,pair[0]),b=await point(p,pair[1]);await p.mouse.move(a.x,a.y);await p.mouse.down();await p.waitForTimeout(330);await p.mouse.move(b.x,b.y,{steps:2});await p.mouse.up();s=await state(p);assert.equal(s.cells[pair[0]],1);assert.equal(s.cells[pair[1]],1);assert.equal(s.history.length,1);assert.equal(s.lives,3);await p.click('#undo');assert((await state(p)).cells.every(v=>v===0));
 // Touch pointer events and cancellation cannot manufacture a cat or a trailing tap.
 a=await point(p,wrong);await p.mouse.move(a.x,a.y);await p.mouse.down();await p.waitForTimeout(330);await p.dispatchEvent('#board','pointercancel',{pointerId:1,pointerType:'mouse',isPrimary:true});await p.mouse.up();await p.waitForTimeout(300);assert.equal((await state(p)).cells[wrong],1);assert.equal((await state(p)).cells.filter(v=>v===2).length,0);
 await p.click('#reset');await p.click('#accept');a=await point(p,wrong);await p.touchscreen.tap(a.x,a.y);await p.waitForTimeout(300);assert.equal((await state(p)).cells[wrong],1);await p.click('#undo');
 // Logical hint contains no solution or auto cat; applying marks is undoable.
 s=await state(p);await p.click('#hint');assert.equal(await p.locator('#hint-panel').isVisible(),true);assert.equal((await state(p)).cells.filter(v=>v===2).length,0);if(await p.locator('#apply-hint').isVisible()){await p.click('#apply-hint');const after=await state(p);assert.equal(after.cells.filter(v=>v===2).length,0);after.cells.forEach((v,i)=>{if(v===1)assert.notEqual(solution[Math.floor(i/n)],i%n)});await p.click('#undo')}else await p.click('#close-hint');
 // Three mistakes trigger defeat; retry restores the exact grid and all lives.
 await tap(p,correct);await tap(p,wrong);await tap(p,wrong);assert.equal((await state(p)).lives,2);await tap(p,wrong);assert.equal((await state(p)).lives,1);await tap(p,wrong);await p.waitForSelector('#result[open]');assert.equal((await state(p)).lives,0);await p.click('#next');assert.equal((await state(p)).lives,3);assert.deepEqual((await state(p)).puzzle,s.puzzle);
 // Win through actual double taps, next level persistence and distinct layout.
 for(let r=0;r<n;r++)await cat(p,r*n+solution[r]);await p.waitForSelector('#result[open]');assert.equal((await state(p)).phase,'won');await p.click('#admire');await fit(p);await p.reload();await ready(p);assert.equal((await state(p)).phase,'won');await p.evaluate(()=>document.querySelector('#result').showModal());await p.click('#next');await ready(p);assert.equal((await state(p)).level,2);assert.notEqual(E.fingerprint((await state(p)).puzzle.regions),E.fingerprint(s.puzzle.regions));
 // Sizes 5 through 10, random fresh board per game, all mobile bounds.
 for(const [level,size] of [[23,5],[13,6],[1,7],[2,8],[4,9],[6,10]]){
  await p.goto(base);await p.evaluate(({KEY,level})=>{localStorage.removeItem(KEY);localStorage.setItem('rouky-meowdoku-level',JSON.stringify(level))},{KEY,level});const t=Date.now();await p.goto(base+'meowdoku.html');await ready(p);const elapsed=Date.now()-t;s=await state(p);assert.equal(s.puzzle.n,size);assert.equal(E.solve(s.puzzle.regions,size).count,1);assert(E.rate(s.puzzle.regions,size).hard);await fit(p);
  if(size===10||size===5)await p.screenshot({path:'/tmp/meowdoku-v2-'+engine+'-'+width+'-'+size+'.png'});
  report.push({engine,width,height,size,elapsed});
 }
 // Exercise an applicable logical hint, not only the explanatory single-cell case.
 const current=await state(p);let hinted=null;
 for(let t=0;t<3000&&!hinted;t++){const hp=E.fromPool(8,pool[8]),hc=Array(64).fill(0);for(let i=0;i<64;i++)if(hp.solution[Math.floor(i/8)]!==i%8&&Math.random()<.18)hc[i]=1;const h=E.hint(hc,hp.regions,8);if(h.marks.length)hinted={puzzle:hp,cells:hc,history:[],lives:3,level:8,phase:'playing'}}
 assert(hinted);await p.goto(base);await p.evaluate(({KEY,hinted})=>localStorage.setItem(KEY,JSON.stringify(hinted)),{KEY,hinted});await p.goto(base+'meowdoku.html');await ready(p);await p.click('#hint');await p.screenshot({path:'/tmp/meowdoku-v2-'+engine+'-'+width+'-hint.png'});await p.click('#apply-hint');const applied=await state(p);assert.equal(applied.cells.filter(v=>v===2).length,0);assert(applied.cells.filter(v=>v===1).length>hinted.cells.filter(v=>v===1).length);applied.cells.forEach((v,i)=>{if(v===1)assert.notEqual(hinted.puzzle.solution[Math.floor(i/8)],i%8)});await p.click('#undo');assert.deepEqual((await state(p)).cells,hinted.cells);
 await p.goto(base);await p.evaluate(({KEY,current})=>localStorage.setItem(KEY,JSON.stringify(current)),{KEY,current});await p.goto(base+'meowdoku.html');await ready(p);
 // Reload recovers board, level and hearts without regenerating; hint never adds cats.
 s=await state(p);await p.reload();await ready(p);assert.deepEqual((await state(p)).puzzle,s.puzzle);
 await p.evaluate(async()=>{await navigator.serviceWorker.ready});await p.reload();await ready(p);await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await ctx.setOffline(true);await p.reload();await ready(p);await fit(p);
 await p.goto(base);await p.evaluate(KEY=>localStorage.removeItem(KEY),KEY);await p.goto(base+'meowdoku.html');await ready(p);assert.equal((await state(p)).puzzle.n,10);assert.notEqual(E.fingerprint((await state(p)).puzzle.regions),E.fingerprint(s.puzzle.regions));await fit(p);
 const cache=await p.evaluate(async()=>({keys:await caches.keys(),font:document.fonts.check('16px Fredoka')}));assert(cache.keys.includes('rouky-games-v57'));assert(cache.font);assert.deepEqual(errors,[]);console.log('PASS',engine,width,height,'input, hold sweep, cancel, undo, lives, manual X only, hard ratings, hints, victory, all 6 sizes, persistence, offline',JSON.stringify(cache));await ctx.close();
 }
 await browser.close();
 }
 fs.writeFileSync('/tmp/meowdoku-v2-report.json',JSON.stringify(report,null,2));
})().catch(e=>{console.error(e);process.exit(1)});
