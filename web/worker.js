import {loadEngine} from './engine.js';

const engine = fetch('./solver.wasm').then(r=>r.arrayBuffer()).then(loadEngine);
self.onmessage = async ({data:{p,flags,version}}) => {
  try {
    const run = await engine;
    for (const method of [1,2,3,4,0]) {
      const start=performance.now();
      const value=run(p,method,flags);
      value.ms=performance.now()-start;
      self.postMessage({version,method,value});
    }
  } catch (error) {
    self.postMessage({version,error:String(error)});
  }
};