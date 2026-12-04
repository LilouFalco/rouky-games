'use strict';
(()=>{
 const $=id=>document.getElementById(id),E=window.Meowdoku,KEY='rouky-meowdoku-v2',PROGRESS='rouky-meowdoku-level',SEEN='rouky-meowdoku-seen';
 let puzzle=null,cells=[],history=[],lives=3,level=1,phase='loading',worker=null,job=0,hint=null,seen=[],gesture=null,tap=null,tapTimer=null;
 const colors=['#568373','#b3cba0','#dc8a83','#7eb6da','#ac94c9','#dfbd60','#e99c70','#d8a2bb','#7d6497','#829ec9'];
 function read(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
 const storedLevel=read(PROGRESS,1);level=Number.isInteger(storedLevel)&&storedLevel>0?Math.min(storedLevel,999999):1;
 seen=read(SEEN,[]);if(!Array.isArray(seen))seen=[];seen=seen.filter(s=>typeof s==='string').slice(-240);
 function write(key,value){try{localStorage.setItem(key,JSON.stringify(value))}catch{}}
 function save(){if(puzzle)write(KEY,{puzzle:{n:puzzle.n,regions:puzzle.regions},cells,history,lives,level,phase})}
 function status(text){$('status').textContent=text}
 function sizeFor(l){if(l<=3)return [5,5,6][l-1];if(l<=8)return [6,7,5,7,8][l-4];if(l<=14)return [7,8,6,8,9,7][l-9];return [8,9,6,10,7,9,10,5,8,10][(l-15)%10]}
 function heading(){if(!puzzle)return;$('level').textContent=level;$('difficulty').textContent=puzzle.n<=6?'FACILE':puzzle.n===7?'MOYEN':puzzle.n===8?'DIFFICILE':puzzle.n===9?'TRÈS DIFFICILE':'ULTRA DIFFICILE'}
 function flushTap(){if(!tap)return;clearTimeout(tapTimer);const index=tap.i;tap=null;tapTimer=null;cycle(index)}
 function cancelTap(){clearTimeout(tapTimer);tapTimer=null;tap=null}
 function closeHint(){hint=null;$('hint-panel').hidden=true;document.querySelectorAll('.hint-focus,.hint-mark').forEach(e=>e.classList.remove('hint-focus','hint-mark'))}
 function snapshot(){history.push(cells.slice());if(history.length>100)history.shift()}
 function draw(){
  if(!puzzle)return;const n=puzzle.n;let cats=0;
  [...$('board').children].forEach((b,i)=>{
   const v=cells[i];cats+=v===2?1:0;b.classList.toggle('mark',v===1);b.classList.toggle('error',v===1&&puzzle.solution[Math.floor(i/n)]===i%n);
   if(v===2&&!b.firstChild){const img=document.createElement('img');img.src='meowdoku-cat.svg';img.alt='';img.draggable=false;b.append(img)}else if(v!==2)b.replaceChildren();
   b.setAttribute('aria-label','Ligne '+(Math.floor(i/n)+1)+', colonne '+(i%n+1)+', couleur '+(puzzle.regions[i]+1)+', '+(v===2?'chat':v===1?'croix':'vide'));b.setAttribute('aria-pressed',String(v===2));
  });
  $('count').textContent=cats+'/'+n;[...$('hearts').children].forEach((h,i)=>h.classList.toggle('lost',i>=lives));$('hearts').setAttribute('aria-label',lives+' vies restantes');
  $('undo').disabled=!history.length||phase!=='playing';$('hint').disabled=phase!=='playing';$('reset').disabled=phase==='loading';
  if(phase==='playing'&&cats===n){phase='won';$('undo').disabled=true;$('hint').disabled=true;write(PROGRESS,Math.max(level+1,read(PROGRESS,1)||1));result(true)}
  save();
 }
 function result(win){
  $('result-tag').textContent=win?'TOUT LE MONDE A SA PLACE':'UNE AUTRE CHANCE ?';$('result-title').textContent=win?'Miaougnifique !':'Oh, petit chat…';
  $('result-text').textContent=win?puzzle.n+' chats bien installés. Le niveau '+(level+1)+' t’attend !':'Plus de cœurs. Reprends cette grille avec trois nouvelles vies.';
  $('next').textContent=win?'Niveau suivant':'Réessayer';$('admire').hidden=!win;if(!$('result').open)$('result').showModal();
  status(win?'Bravo, chaque chat a trouvé sa place !':'Plus de vies. Tu peux réessayer.');
 }
 function error(i){lives=Math.max(0,lives-1);const b=$('board').children[i];b.classList.remove('flash');void b.offsetWidth;b.classList.add('flash');setTimeout(()=>b.classList.remove('flash'),500);status('Oups, cette case ne convient pas. '+lives+' cœur'+(lives>1?'s':'')+' restant'+(lives>1?'s':'')+'.');if(!lives){phase='lost';cancelTap();result(false)}}
 function isSolution(i){return puzzle.solution[Math.floor(i/puzzle.n)]===i%puzzle.n}
 function mark(i){if(phase!=='playing'||cells[i]!==0)return false;cells[i]=1;if(isSolution(i))error(i);return true}
 function putCat(i){
  if(!isSolution(i)){error(i);return}
  const n=puzzle.n,r=Math.floor(i/n),c=i%n;for(let j=0;j<n*n;j++){if(j===i||cells[j]===2)continue;const y=Math.floor(j/n),x=j%n;if(y===r||x===c||puzzle.regions[j]===puzzle.regions[i]||(Math.abs(y-r)<=1&&Math.abs(x-c)<=1))cells[j]=1}
  cells[i]=2;status('Bien placé ! Les croix se remplissent autour.');
 }
 function cycle(i,cat=false){
  if(phase!=='playing')return;closeHint();snapshot();
  if(cat||cells[i]===1)putCat(i);else if(cells[i]===2){history.pop();return}else mark(i);
  draw();
 }
 function build(){
  const n=puzzle.n;heading();$('board').style.setProperty('--n',n);$('board').replaceChildren();
  puzzle.regions.forEach((region,i)=>{const b=document.createElement('button');b.className='cell';b.type='button';b.dataset.index=i;b.style.setProperty('--region',colors[region]);b.addEventListener('click',e=>{if(e.detail===0){cancelTap();cycle(i)}});b.addEventListener('keydown',e=>{let k=i;if(e.key==='ArrowLeft'&&i%n)k--;else if(e.key==='ArrowRight'&&i%n<n-1)k++;else if(e.key==='ArrowUp'&&i>=n)k-=n;else if(e.key==='ArrowDown'&&i<n*(n-1))k+=n;else return;e.preventDefault();$('board').children[k].focus({preventScroll:true})});$('board').append(b)});
  $('loading').hidden=true;draw();
 }
 function start(){
  cancelTap();closeHint();gesture=null;worker?.terminate();const id=++job,n=sizeFor(level);phase='loading';$('loading').hidden=false;$('reset').disabled=true;$('hint').disabled=true;$('undo').disabled=true;$('result').close();status('Une nouvelle grille à solution unique…');
  function finish(p){if(id!==job)return;worker?.terminate();worker=null;clearTimeout(watchdog);puzzle=p;cells=Array(n*n).fill(0);history=[];lives=3;phase='playing';seen.push(E.fingerprint(p.regions));seen=seen.slice(-240);write(SEEN,seen);status('Touche pour × · deux touches pour un chat');build()}
  function fallback(){const p=E.fromPool(n,window.MeowdokuPool[n],seen);if(p)finish(p);else{phase='lost';$('loading').textContent='Réessaie dans un instant.';$('reset').disabled=false}}
  const watchdog=setTimeout(fallback,800);
  try{worker=new Worker('meowdoku-worker.js');worker.onmessage=({data})=>data.puzzle?finish(data.puzzle):fallback();worker.onerror=fallback;worker.postMessage({n,seen})}catch{fallback()}
 }
 function retry(){cancelTap();closeHint();gesture=null;$('result').close();cells.fill(0);history=[];lives=3;phase='playing';status('Trois nouveaux cœurs. À toi de jouer !');draw()}
 function at(x,y){const b=document.elementFromPoint(x,y)?.closest('.cell');return b&&$('board').contains(b)?Number(b.dataset.index):null}
 function dragCell(i){if(i===null||!gesture||gesture.visited.has(i)||phase!=='playing')return;gesture.visited.add(i);if(mark(i))gesture.changed=true;draw()}
 function beginDrag(){if(!gesture||gesture.drag||phase!=='playing')return;gesture.drag=true;cancelTap();closeHint();snapshot();dragCell(gesture.start)}
 const board=$('board');
 board.addEventListener('contextmenu',e=>e.preventDefault());
 board.addEventListener('pointerdown',e=>{
  if(phase!=='playing'||gesture||e.isPrimary===false||e.button>0)return;const i=at(e.clientX,e.clientY);if(i===null)return;e.preventDefault();
  // An outstanding tap on a different cell is a single tap, never part of this double tap.
  if(tap&&tap.i!==i)flushTap();
  if(phase!=='playing')return;board.setPointerCapture(e.pointerId);
  gesture={id:e.pointerId,start:i,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,drag:false,changed:false,visited:new Set(),timer:setTimeout(beginDrag,280)};
 });
 board.addEventListener('pointermove',e=>{
  if(!gesture||gesture.id!==e.pointerId)return;e.preventDefault();const g=gesture,distance=Math.hypot(e.clientX-g.x,e.clientY-g.y);
  if(distance>8&&!g.drag){clearTimeout(g.timer);beginDrag()}
  if(g.drag){const dx=e.clientX-g.lastX,dy=e.clientY-g.lastY,steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/8));for(let s=1;s<=steps;s++)dragCell(at(g.lastX+dx*s/steps,g.lastY+dy*s/steps))}
  g.lastX=e.clientX;g.lastY=e.clientY;
 });
 function endPointer(e,cancelled=false){
  if(!gesture||gesture.id!==e.pointerId)return;const g=gesture;clearTimeout(g.timer);gesture=null;if(board.hasPointerCapture(e.pointerId))board.releasePointerCapture(e.pointerId);
  if(g.drag){if(!g.changed)history.pop();draw();return}
  if(cancelled||phase!=='playing')return;
  if(tap&&tap.i===g.start){cancelTap();cycle(g.start,true)}
  else{tap={i:g.start};tapTimer=setTimeout(flushTap,250)}
 }
 board.addEventListener('pointerup',e=>endPointer(e));
 board.addEventListener('pointercancel',e=>endPointer(e,true));
 board.addEventListener('lostpointercapture',e=>{if(gesture?.id===e.pointerId)endPointer(e,true)});
 $('undo').onclick=()=>{cancelTap();closeHint();if(phase!=='playing'||!history.length)return;cells=history.pop();status('Dernière action annulée. Les cœurs ne sont pas restaurés.');draw()};
 $('reset').onclick=()=>{cancelTap();if(!puzzle){start();return}if(phase==='lost'){retry();return}$('confirm').showModal()};
 $('accept').onclick=()=>{$('confirm').close();retry()};$('cancel').onclick=()=>$('confirm').close();
 $('next').onclick=()=>{if(phase==='won'){level++;write(PROGRESS,level);start()}else retry()};
 $('admire').onclick=()=>$('result').close();
 $('rules-open').onclick=()=>{flushTap();$('rules-dialog').showModal()};$('close-rules').onclick=()=>$('rules-dialog').close();
 $('hint').onclick=()=>{
  flushTap();if(phase!=='playing')return;closeHint();hint=E.hint(cells,puzzle.regions,puzzle.n);$('hint-text').textContent=hint.text;$('apply-hint').hidden=!hint.marks.length;
  hint.focus.forEach(i=>board.children[i].classList.add('hint-focus'));hint.marks.forEach(i=>board.children[i].classList.add('hint-mark'));$('hint-panel').hidden=false;
 };
 $('close-hint').onclick=closeHint;
 $('apply-hint').onclick=()=>{if(!hint||phase!=='playing')return;const marks=hint.marks.slice();closeHint();if(!marks.length)return;snapshot();marks.forEach(i=>{if(cells[i]===0)cells[i]=1});status('Ces croix suivent la déduction. À toi pour les chats !');draw()};
 function restore(){
  const s=read(KEY,null);if(!s||!s.puzzle||!Number.isInteger(s.level)||s.level<1||s.level>999999||!Number.isInteger(s.lives)||s.lives<0||s.lives>3||!['playing','won','lost'].includes(s.phase))return false;
  const {n,regions}=s.puzzle;if(!Number.isInteger(n)||n<5||n>10||!Array.isArray(regions)||regions.length!==n*n||!regions.every(v=>Number.isInteger(v)&&v>=0&&v<n)||!Array.isArray(s.cells)||s.cells.length!==n*n||!s.cells.every(v=>[0,1,2].includes(v)))return false;
  const solved=E.solve(regions,n);if(solved.count!==1)return false;if(s.cells.some((v,i)=>v===2&&solved.solution[Math.floor(i/n)]!==i%n))return false;
  puzzle={n,regions,solution:solved.solution};cells=s.cells;level=s.level;lives=s.lives;phase=s.phase;
  if(phase==='won'&&cells.filter(v=>v===2).length!==n)return false;if(phase==='lost'&&lives!==0)return false;if(phase==='playing'&&!lives)return false;
  history=Array.isArray(s.history)?s.history.filter(a=>Array.isArray(a)&&a.length===n*n&&a.every(v=>[0,1,2].includes(v))).slice(-100):[];
  build();if(phase==='lost')result(false);else status(phase==='won'?'Bravo, chaque chat a trouvé sa place !':'Ta partie t’attend.');return true;
 }
 if(!restore())start();
 addEventListener('pagehide',()=>{flushTap();save()});
 if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js',{scope:'./'}).catch(()=>{});
})();
