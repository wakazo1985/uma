import {trainResearch} from "./ability-learning.mjs";
self.onmessage=({data})=>{try{self.postMessage({ok:true,report:trainResearch(data)})}catch(e){self.postMessage({ok:false,error:e.message})}};
