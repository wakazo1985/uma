import {trainResearch} from "./ability-learning.mjs";
import {compareModels} from "./model-history.mjs";
self.onmessage=({data})=>{try{
 const report=trainResearch(data.archive,data.asOf,(rows,model)=>compareModels(rows,model,data.prior));
 self.postMessage({ok:true,report});
}catch(e){self.postMessage({ok:false,error:e.message})}};
