'use strict';
importScripts('meowdoku-engine.js');
self.onmessage=({data})=>{try{self.postMessage({puzzle:Meowdoku.generate(data.n)})}catch(error){self.postMessage({error:error.message})}};
