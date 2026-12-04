'use strict';
(()=>{
 const $=id=>document.getElementById(id),E=window.Meowdoku,KEY='rouky-meowdoku-v1';
 const palette=['#f5b8cf','#b9dcca','#c8c0ee','#f6d793','#afd9ea','#edbda5','#dcddaa','#d4b4da','#b7c7ef'];
 let puzzle=null,cells=[],history=[],elapsed=0,won=false,busy=false,last=performance.now(),pending=null,worker=null;
 function stamp(){const seconds=Math.floor(elapsed/1000);return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0')}
 function save(){if(!puzzle)return;try{localStorage.setItem(KEY,JSON.stringify({n:puzzle.n,regions:puzzle.regions,cells,history,elapsed,won}))}catch{}}
 function status(text){$('status').textContent=text}
 function paint(){
  if(!puzzle)return;const bad=E.conflicts(cells,puzzle.regions,puzzle.n);let cats=0;
  [...$('board').children].forEach((b,i)=>{const value=cells[i];if(value===2)cats++;b.textContent=value===2?'🐱':value===1?'×':'';b.classList.toggle('mark',value===1);b.classList.toggle('bad',bad.has(i));b.setAttribute('aria-label',`Ligne ${Math.floor(i/puzzle.n)+1}, colonne ${i%puzzle.n+1}, région ${puzzle.regions[i]+1}, ${value===2?'chat':value===1?'croix':'vide'}${bad.has(i)?', en conflit':''}`);b.setAttribute('aria-pressed',String(value===2))});
  $('count').textContent=cats+' / '+puzzle.n+' chats';$('timer').textContent=stamp();$('undo').disabled=!history.length||busy;$('reset').disabled=busy;
  if(cats===puzzle.n&&!bad.size){if(!won){won=true;status('Bravo, chaque chat a trouvé sa place !');$('win-text').textContent=`${puzzle.n} chats bien installés en ${stamp()}. Rouky approuve ♡`;$('win').showModal()}}
  else {won=false;status(bad.size?'Ces chats se gênent. Les ! montrent les conflits.':'À chacun sa couleur, à toi de jouer ♡')}
  save();
 }
 function build(){
  const n=puzzle.n;$('welcome').hidden=true;$('board').hidden=false;$('board').style.setProperty('--n',n);$('board').replaceChildren();
  puzzle.regions.forEach((region,i)=>{const b=document.createElement('button');b.type='button';b.className='md-cell cell';b.style.setProperty('--region',palette[region]);b.dataset.index=i;
   if(i%n<n-1&&puzzle.regions[i+1]!==region)b.classList.add('edge-right');if(i<n*(n-1)&&puzzle.regions[i+n]!==region)b.classList.add('edge-bottom');
   b.onclick=()=>{if(busy||won)return;history.push([i,cells[i]]);if(history.length>5000)history.shift();cells[i]=(cells[i]+1)%3;paint()};
   b.onkeydown=e=>{let next=i;if(e.key==='ArrowLeft'&&i%n)next--;else if(e.key==='ArrowRight'&&i%n<n-1)next++;else if(e.key==='ArrowUp'&&i>=n)next-=n;else if(e.key==='ArrowDown'&&i<n*(n-1))next+=n;else return;e.preventDefault();$('board').children[next].focus({preventScroll:true})};$('board').append(b)
  });$('start').textContent='Nouvelle';paint();
 }
 function setBusy(value){busy=value;$('loading').hidden=!value;for(const id of ['start','level','undo','reset'])$(id).disabled=value||(['undo','reset'].includes(id)&&!puzzle);if(!value&&puzzle)$('undo').disabled=!history.length}
 function generate(){
  if(busy)return;$('win').close();setBusy(true);status('Une grille à solution unique se prépare…');const n=Number($('level').value);
  const finish=result=>{worker?.terminate();worker=null;setBusy(false);if(result.error){status('La grille n’a pas pu être créée. Réessaie.');return}puzzle=result.puzzle;cells=Array(n*n).fill(0);history=[];elapsed=0;won=false;last=performance.now();build()};
  try{worker=new Worker('meowdoku-worker.js');worker.onmessage=({data})=>finish(data);worker.onerror=()=>{finish({error:true})};worker.postMessage({n})}catch{setTimeout(()=>{try{finish({puzzle:E.generate(n)})}catch{finish({error:true})}},30)}
 }
 function confirm(action,title){if(puzzle&&!won&&cells.some(Boolean)){pending=action;$('confirm-title').textContent=title;$('confirm').showModal()}else action()}
 $('start').onclick=()=>confirm(generate,'Une nouvelle grille ?');$('next').onclick=generate;$('admire').onclick=()=>$('win').close();$('cancel').onclick=()=>$('confirm').close();$('accept').onclick=()=>{const action=pending;pending=null;$('confirm').close();action?.()};
 $('reset').onclick=()=>confirm(()=>{cells.fill(0);history=[];elapsed=0;won=false;last=performance.now();paint()},'Recommencer cette grille ?');
 $('undo').onclick=()=>{const entry=history.pop();if(!entry||busy)return;cells[entry[0]]=entry[1];won=false;$('win').close();last=performance.now();paint()};
 $('help').onclick=()=>$('rules').showModal();$('close-rules').onclick=()=>$('rules').close();
 function theme(){window.RoukyTheme.set(document.documentElement.dataset.theme==='dark'?'light':'dark')}
 $('night').onclick=$('theme').onclick=theme;
 document.addEventListener('rouky:theme',()=>{$('theme').textContent=document.documentElement.dataset.theme==='dark'?'☀ Mode jour':'☾ Mode soir'});
 function restore(){try{const s=JSON.parse(localStorage.getItem(KEY));if(!s)return;const n=s.n;if(!Number.isInteger(n)||n<5||n>9||!Array.isArray(s.regions)||s.regions.length!==n*n||!s.regions.every(v=>Number.isInteger(v)&&v>=0&&v<n)||!Array.isArray(s.cells)||s.cells.length!==n*n||!s.cells.every(v=>[0,1,2].includes(v))||E.solve(s.regions,n).count!==1)return;
   puzzle={n,regions:s.regions};cells=s.cells;history=Array.isArray(s.history)?s.history.filter(x=>Array.isArray(x)&&x.length===2&&Number.isInteger(x[0])&&x[0]>=0&&x[0]<n*n&&[0,1,2].includes(x[1])).slice(-5000):[];elapsed=Number.isFinite(s.elapsed)?Math.max(0,s.elapsed):0;won=cells.filter(x=>x===2).length===n&&!E.conflicts(cells,s.regions,n).size;$('level').value=String(n);build();if(won)status('Bravo, ta grille est terminée ♡')
  }catch{}}
 restore();setInterval(()=>{const now=performance.now();if(puzzle&&!won&&!busy&&!document.hidden&&!document.querySelector('dialog[open]')){elapsed+=now-last;$('timer').textContent=stamp();save()}last=now},1000);
 document.addEventListener('visibilitychange',()=>{last=performance.now();save()});addEventListener('pagehide',save);
})();
