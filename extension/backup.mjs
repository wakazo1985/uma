import {raceStorage} from "./race-storage.mjs";
const $=id=>document.getElementById(id);
async function run(fn){
 const controls=[$("export"),$("restore"),$("file")];
 controls.forEach(e=>e.disabled=true);
 try{await fn()}catch(e){$("status").textContent="エラー: "+e.message}finally{controls.forEach(e=>e.disabled=false)}
}
$("export").addEventListener("click",()=>run(async()=>{
 $("status").textContent="出力処理中";
 const {blob,count}=await raceStorage.exportLarge();
 const url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download="UMA-"+new Date().toISOString().replace(/[:.]/g,"-")+".jsonl";
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
 $("status").textContent="出力要求 "+count+"件／"+blob.size+"バイト（保存先で確認してください）";
}));
$("restore").addEventListener("click",()=>run(async()=>{
 const file=$("file").files[0];if(!file)throw Error("JSONLファイルを選択してください");
 $("status").textContent="復元処理中";
 const result=await raceStorage.restoreLarge(file,n=>{$("status").textContent="検証・一時保存 "+n+"件（まだ本保存されていません）"});
 $("status").textContent="復元追加 "+result.added+"件／同一 "+result.unchanged+"件";
}));
raceStorage.count().then(n=>{$("status").textContent="現在の保存件数 "+n+"件"}).catch(e=>{$("status").textContent=e.message});
