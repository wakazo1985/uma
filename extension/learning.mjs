import {raceStorage} from "./race-storage.mjs";
import {listModels,saveModel} from "./model-history.mjs";
const $=id=>document.getElementById(id);
const storage=chrome.storage.local;
async function showHistory(){
 const history=await listModels(storage);
 $("history").textContent=JSON.stringify(history.map(r=>({id:r.id,savedAt:r.savedAt,asOf:r.report.asOf,split:r.report.split,evaluation:r.report.evaluation,comparison:r.report.comparison})),null,2);
}
$("learn").addEventListener("click",async()=>{
 $("learn").disabled=true;$("status").textContent="学習・検証中";$("output").textContent="";
 let w;
 const finish=()=>{w?.terminate();$("learn").disabled=false};
 try{
  const [archive,history]=await Promise.all([raceStorage.get(null),listModels(storage)]);
  const asOf=new Date().toISOString();
  w=new Worker(new URL("./learning-worker.mjs",import.meta.url),{type:"module"});
  w.onmessage=async({data})=>{try{
   if(!data.ok)throw Error(data.error);
   const record=await saveModel(storage,data.report);
   $("status").textContent="研究モデルを履歴に保存しました（自動採用なし）";
   $("output").textContent=JSON.stringify(record,null,2);
   await showHistory();
  }catch(e){$("status").textContent="学習・保存エラー: "+e.message}finally{finish()}};
  w.onerror=e=>{$("status").textContent="学習エラー: "+e.message;finish()};
  w.postMessage({archive,asOf,prior:history[0]||null});
 }catch(e){$("status").textContent="読込エラー: "+e.message;finish()}
});
showHistory().catch(e=>{$("history").textContent="履歴読込エラー: "+e.message});
