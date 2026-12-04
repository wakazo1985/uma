import {raceStorage} from "./race-storage.mjs";
const $=id=>document.getElementById(id);
$("learn").addEventListener("click",()=>{
 $("learn").disabled=true;$("status").textContent="学習・検証中";$("output").textContent="";
 const w=new Worker(new URL("./learning-worker.mjs",import.meta.url),{type:"module"});
 const finish=()=>{w.terminate();$("learn").disabled=false};
 w.onmessage=async({data})=>{try{
  if(!data.ok)throw Error(data.error);
  const report=data.report;
  await chrome.storage.local.set({"uma-research-model":report});
  $("status").textContent="研究モデルと検証結果を保存しました（精度保証なし）";
  $("output").textContent=JSON.stringify(report,null,2);
 }catch(e){$("status").textContent="学習不可: "+e.message}finally{finish()}};
 w.onerror=e=>{$("status").textContent="学習エラー: "+e.message;finish()};
 raceStorage.get(null).then(data=>w.postMessage(data)).catch(e=>{$("status").textContent="読込エラー: "+e.message;finish()});
});
