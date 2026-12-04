import {searchText,isOfficial,captureScheduleDocument,saveSchedule} from "./source.mjs";
import {captureEntriesDocument,saveEntries} from "./entries.mjs";
import {captureOddsDocument,saveOdds} from "./odds.mjs";
import {captureResultsDocument,saveResults} from "./results.mjs";
const $=id=>document.getElementById(id);
async function run(fn){const buttons=[...document.querySelectorAll("button")];buttons.forEach(b=>b.disabled=true);$("status").textContent="";try{await fn()}catch(e){$("status").textContent="エラー: "+e.message}finally{buttons.forEach(b=>b.disabled=false)}}
$("search").addEventListener("click",()=>run(async()=>{await chrome.search.query({text:searchText($("kind").value,Number($("week").value)),disposition:"NEW_TAB"});$("status").textContent="検索を開きました。公式ページを選択してください。"}));
$("capture").addEventListener("click",()=>run(async()=>{const [tab]=await chrome.tabs.query({active:true,currentWindow:true});if(!tab?.id||!isOfficial(tab.url))throw new Error("JRA公式の競馬番組・出馬表・オッズ・レース結果を表示してください");const pathname=new URL(tab.url).pathname;const card=pathname==="/JRADB/accessD.html",odds=pathname==="/JRADB/accessO.html",result=pathname==="/JRADB/accessS.html";const [item]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:result?captureResultsDocument:odds?captureOddsDocument:card?captureEntriesDocument:captureScheduleDocument});const {record}=await (result?saveResults:odds?saveOdds:card?saveEntries:saveSchedule)(item.result,chrome.storage.local);$("status").textContent=result?"着順 "+record.entries.length+"頭・払戻 "+record.payouts.length+"件を保存（完全性未確認）":odds?"オッズを部分保存（単複 "+record.singles.length+"件、3連単 "+record.triples.length+"件）":card?record.entries.length+"頭の出馬表を保存（未発表値は未取得）":record.races.length+"件の暫定番組を保存";$("output").textContent=JSON.stringify(record,null,2)}));

const send=async m=>{const r=await chrome.runtime.sendMessage(m);if(!r?.ok)throw Error(r?.error||"自動更新サービス応答なし");return r.value};
function showAuto(s){$("autoStatus").textContent=s?.active?"更新中："+s.interval+"分間隔／保存 "+s.count+"回／最終参照 "+s.lastObserved:s?"停止："+s.reason:"停止中"}
$("autoStart").addEventListener("click",()=>run(async()=>{
 const granted=await chrome.permissions.request({origins:["https://www.jra.go.jp/*","https://jra.go.jp/*","https://www.jra.jp/*","https://jra.jp/*"]});
 if(!granted)throw Error("JRAページへのアクセス許可が必要です");
 const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
 if(!tab?.id||!isOfficial(tab.url))throw Error("当日のJRA公式オッズページを開いてください");
 showAuto(await send({type:"odds-start",tabId:tab.id,url:tab.url,interval:Number($("interval").value),duration:Number($("duration").value)}));
}));
$("autoStop").addEventListener("click",()=>run(async()=>showAuto(await send({type:"odds-stop"}))));
send({type:"odds-status"}).then(showAuto).catch(e=>{$("autoStatus").textContent=e.message});
chrome.storage.onChanged.addListener((changes,area)=>{if(area==="session"&&changes["uma-odds-session"])showAuto(changes["uma-odds-session"].newValue)});
