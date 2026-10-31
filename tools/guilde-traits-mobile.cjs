#!/usr/bin/env node
// Smoke test Guilde on real dataset. Usage: node tools/guilde-traits-mobile.cjs  (env BROWSER=chromium|webkit)
const {chromium,webkit}=require('/opt/hako/lib/node_modules/playwright');const http=require('http'),fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'..');const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/json'};
const srv=http.createServer((q,s)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';const f=path.join(root,p);if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);return s.end()}s.writeHead(200,{'content-type':(T[path.extname(f)]||'application/octet-stream')+'; charset=utf-8'});fs.createReadStream(f).pipe(s)});
let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL',m)}else console.log('ok  ',m)};
const noScroll=async(pg,m)=>{const r=await pg.evaluate(()=>({sh:document.documentElement.scrollHeight,ih:innerHeight,bh:document.body.scrollHeight,sw:document.documentElement.scrollWidth,iw:innerWidth}));ok(r.sh<=r.ih+1&&r.bh<=r.ih+1&&r.sw<=r.iw+1,'no scroll '+m+' '+JSON.stringify(r))};
const tid=(pg,i)=>pg.locator('[data-testid="'+i+'"]');
async function run(bt,name,w,h,count,themes,hard){const b=await bt.launch();const ctx=await b.newContext({viewport:{width:w,height:h},hasTouch:true,isMobile:name!=='webkit-x',deviceScaleFactor:2});const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
 const tag=name+' '+w+'x'+h+' '+count+'p '+(hard?'hardcore':themes.join('+'));
 await pg.goto(base+'/guilde.html');await pg.waitForSelector('[data-testid=start]');await noScroll(pg,'setup '+tag);
 await tid(pg,'count-'+count).click();
 if(hard){await tid(pg,'hardcore').check()}else{for(const th of themes){const c=tid(pg,'theme-'+th);if(!(await c.isChecked()))await c.check()}}
 ok(await tid(pg,'start').isEnabled(),'start enabled '+tag);ok(await tid(pg,'start').isVisible(),'start in viewport '+tag);
 const bb=await tid(pg,'start').boundingBox();ok(bb&&bb.y>=0&&bb.y+bb.height<=h,'start fits '+tag);await noScroll(pg,'setup2 '+tag);
 await tid(pg,'start').click();
 for(let s=0;s<count;s++){await pg.locator('[data-testid=pass-continue]').click();await pg.waitForSelector('[data-testid=secret-trait]');await noScroll(pg,'secret '+s+' '+tag);await tid(pg,'secret-ok').click();}
 await pg.locator('[data-testid=pass-continue]').click();await pg.waitForSelector('[data-testid=turn-seat]');await noScroll(pg,'turn '+tag);
 // query pagination: reach all options for a broad search
 const inp=tid(pg,'query-input');await inp.fill('a');const seen=new Set();let pages=0;
 for(let i=0;i<60;i++){const opts=await tid(pg,'query-option').allInnerTexts();opts.forEach(o=>seen.add(o));pages++;await noScroll(pg,'list page '+i+' '+tag);const nx=tid(pg,'list-next');if(!(await nx.count())||await nx.isDisabled())break;await nx.dispatchEvent('pointerdown');}
 ok(seen.size>=6,'query paginates '+seen.size+' options '+tag);
 // pick one and submit
 await tid(pg,'query-option').first().dispatchEvent('pointerdown');await tid(pg,'query-submit').click();await pg.waitForSelector('[data-testid=result]');await noScroll(pg,'result '+tag);
 // glossary & history overlays
 await pg.locator('button:has-text("Glossaire")').first().click();await noScroll(pg,'glossary '+tag);
 const gl=await pg.evaluate(()=>document.body.innerText);await pg.keyboard.press('Escape');
 await pg.locator('button:has-text("Registre")').first().click();await noScroll(pg,'registre '+tag);await pg.keyboard.press('Escape');
 // appended traits all accessible via guess select & glossary
 await tid(pg,'result-continue').click();await pg.locator('[data-testid=pass-continue]').click();await tid(pg,'guess-open').click();
 const st=await pg.evaluate(()=>{const s=window.GuildeUI.state();return {sec:s.G.secrets,turn:s.G.turn,n:document.querySelectorAll('#gt option').length-1}});
 const D=await pg.evaluate(()=>window.GuildeData.traits.length);ok(st.n>0&&st.n<=D,'guess options '+st.n+'/'+D+' '+tag);await noScroll(pg,'guess '+tag);
 // every eligible trait (el.traits) reachable: guess select, inline glossary list, paginated glossary overlay
 const elIds=await pg.evaluate(()=>{const s=window.GuildeUI.state();return window.GuildeEngine.eligibility(window.GuildeData,s.G.themes).traits.map(t=>t.id)});
 const selIds=await pg.evaluate(()=>[...document.querySelectorAll('#gt option')].map(o=>o.value).filter(Boolean));
 ok(elIds.length>0&&elIds.every(i=>selIds.includes(i))&&selIds.length===elIds.length,'guess select has all '+elIds.length+' eligible traits '+tag);
 await pg.locator('button:has-text("Glossaire")').first().click();await pg.waitForSelector('[data-testid=overlay]');
 const got=new Set();for(let i=0;i<200;i++){(await pg.evaluate(()=>[...document.querySelectorAll('[data-testid^="ov-gloss-"]')].map(e=>e.dataset.testid.slice(9)))).forEach(x=>got.add(x));await noScroll(pg,'ov gloss page '+i+' '+tag);const nx=tid(pg,'ov-next');if(await nx.isDisabled())break;await nx.click();}
 const miss=elIds.filter(i=>!got.has(i));ok(miss.length===0,'overlay pagination reaches all '+elIds.length+' eligible traits (missing '+miss.join(',')+') '+tag);
 const extra=[...got].filter(i=>!elIds.includes(i));ok(extra.length===0,'overlay has no ineligible traits '+extra.join(',')+' '+tag);
 await pg.keyboard.press('Escape');
 // wrong guess then correct guess
 const me=st.turn,target=await pg.evaluate(()=>window.GuildeUI.state().ui.target);const real=st.sec[target];
 await pg.selectOption('#gt',real);await tid(pg,'guess-submit').click();
 await pg.waitForSelector('[data-testid=winner],[data-testid=result]');
 const won=await pg.locator('[data-testid=winner]').count();ok(won===1,'winner screen '+tag);await noScroll(pg,'winner '+tag);
 // reload keeps state
 await pg.reload();await pg.waitForSelector('#app h2');ok(await pg.locator('[data-testid=winner]').count()===1,'reload keeps winner '+tag);
 ok(errs.length===0,'no page errors '+tag+' '+errs.join('|'));await b.close()}
let base;srv.listen(0,'127.0.0.1',async()=>{base='http://127.0.0.1:'+srv.address().port;
 try{const probe=await (async()=>{const b=await chromium.launch();const p=await b.newPage();await p.goto(base+'/guilde.html');const th=await p.evaluate(()=>window.GuildeData.themes.map(t=>t.id));await b.close();return th})();
  console.log('themes',probe.join(','));
  for(const [bn,bt] of [['chromium',chromium],['webkit',webkit]])for(const [w,h] of [[375,667],[390,844]])for(const c of [3,4]){
   await run(bt,bn,w,h,c,[],true);
   if(c===3&&w===375)for(const th of probe)await run(bt,bn,w,h,c,[th],false)}
 }catch(e){fails++;console.log('ERROR',e.stack||e)}
 srv.close();console.log(fails?'FAILED '+fails:'ALL PASS');process.exit(fails?1:0)});
