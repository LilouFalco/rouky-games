'use strict';
importScripts('meowdoku-engine.js','meowdoku-pool.js');
self.onmessage=({data})=>{
 try{
  const seen=data.seen||[];let puzzle;
  try{puzzle=Meowdoku.generateHard(data.n,Math.random,450);if(seen.includes(Meowdoku.fingerprint(puzzle.regions)))puzzle=null}catch{}
  puzzle=puzzle||Meowdoku.fromPool(data.n,MeowdokuPool[data.n],seen);
  if(!puzzle)throw Error('Aucune nouvelle grille disponible.');
  self.postMessage({puzzle});
 }catch(error){self.postMessage({error:error.message})}
};
