import {transform} from './engine.js';
self.onmessage=async({data})=>{
  const start=performance.now();
  try{
    const value=await transform(data);
    self.postMessage({value,elapsed:Math.max(.1,performance.now()-start)});
  }catch(error){
    self.postMessage({error:error instanceof URIError?'Invalid URL escape sequence. Check for incomplete percent escapes.':error.message.slice(0,260)});
  }
};
