import {candidatesOverview} from "./candidate-selection.mjs";
import {distributionOverview} from "./learned-distribution.mjs";
import {listModels} from "./model-history.mjs";
import {fetchWeather} from "./weather-observations.mjs";
import {isTrackPage,captureTrackDocument,saveTrack} from "./track-conditions.mjs";
import {featureOverview} from "./past-performance.mjs";
import {baselineOverview} from "./market-baseline.mjs";
import {auditDataset} from "./data-quality.mjs";
import {raceStorage} from "./race-storage.mjs";
import {raceOverview} from "./race-index.mjs";
import {searchText,isOfficial,captureScheduleDocument,saveSchedule} from "./source.mjs";
import {captureEntriesDocument,saveEntries} from "./entries.mjs";
import {captureOddsDocument,saveOdds} from "./odds.mjs";
import {captureResultsDocument} from "./results.mjs";
const $=id=>document.getElementById(id);
async function run(fn){const buttons=[...document.querySelectorAll("button")];buttons.forEach(b=>b.disabled=true);$("status").textContent="";try{await fn()}catch(e){$("status").textContent="エラー: "+e.message}finally{buttons.forEach(b=>b.disabled=false)}}
$("search").addEventListener("click",()=>run(async()=>{await chrome.search.query({text:searchText($("kind").value,Number($("week").value)),disposition:"NEW_TAB"});$("status").textContent="検索を開きました。公式ページを選択してください。"}));
$("capture").addEventListener("click",()=>run(async()=>{const [tab]=await chrome.tabs.query({active:true,currentWindow:true});if(!tab?.id||!isOfficial(tab.url))throw new Error("JRA公式の競馬番組・出馬表・オッズ・レース結果を表示してください");if(isTrackPage(tab.url)){const [item]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:captureTrackDocument});const {record}=await saveTrack(item.result,raceStorage);$("status").textContent="馬場情報を部分保存（測定時刻・欠損を確認してください）";$("output").textContent=JSON.stringify(record,null,2);return;}const pathname=new URL(tab.url).pathname;const card=pathname==="/JRADB/accessD.html",odds=pathname==="/JRADB/accessO.html",result=pathname==="/JRADB/accessS.html";const [item]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:result?captureResultsDocument:odds?captureOddsDocument:card?captureEntriesDocument:captureScheduleDocument});const {record}=result?await send({type:"result-save",snapshot:item.result}):await (odds?saveOdds:card?saveEntries:saveSchedule)(item.result,raceStorage);$("status").textContent=result?"着順 "+record.entries.length+"頭・払戻 "+record.payouts.length+"件を保存（完全性未確認）":odds?"オッズを部分保存（単複 "+record.singles.length+"件、3連単 "+record.triples.length+"件）":card?record.entries.length+"頭の出馬表を保存（未発表値は未取得）":record.races.length+"件の暫定番組を保存";$("output").textContent=JSON.stringify(record,null,2)}));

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

function showResult(s){$("resultStatus").textContent=(s.enabled?"自動保存ON":"自動保存OFF")+(s.last?"／"+(s.last.ok?(s.last.duplicate?"重複・保存済み":"保存済み")+" "+s.last.race:"読取エラー: "+s.last.error):"")}
$("resultOn").addEventListener("click",()=>run(async()=>{
 const granted=await chrome.permissions.request({origins:["https://www.jra.go.jp/*","https://jra.go.jp/*","https://www.jra.jp/*","https://jra.jp/*"]});
 if(!granted)throw Error("JRAページへのアクセス許可が必要です");
 showResult(await send({type:"result-enable",enabled:true}));
}));
$("resultOff").addEventListener("click",()=>run(async()=>showResult(await send({type:"result-enable",enabled:false}))));
send({type:"result-status"}).then(showResult).catch(e=>{$("resultStatus").textContent=e.message});
chrome.storage.onChanged.addListener((changes,area)=>{if(area==="local"&&(changes["uma-result-autosave"]||changes["uma-result-autosave-info"]))send({type:"result-status"}).then(showResult).catch(console.error)});

$("raceOverview").addEventListener("click",()=>run(async()=>{const summary=raceOverview(await raceStorage.get(null));$("status").textContent="蓄積レース "+summary.races.length+"件／異常レコード "+summary.issues.length+"件（入力候補・予測未実装）";$("output").textContent=JSON.stringify(summary,null,2)}));

$("dbStatus").addEventListener("click",()=>run(async()=>{const migrated=await raceStorage.init();const count=await raceStorage.count();$("status").textContent="IndexedDB: "+count+"件／旧データ移行 "+migrated.count+"件（原本保持）";$("output").textContent=JSON.stringify(migrated,null,2)}));
$("backupExport").addEventListener("click",()=>run(async()=>{
 const backup=await raceStorage.exportBackup();
 const blob=new Blob([JSON.stringify(backup)],{type:"application/json"});
 const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="UMA-backup-"+backup.exportedAt.replace(/[:.]/g,"-")+".json";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
 $("status").textContent="バックアップ出力要求: "+Object.keys(backup.data).length+"件（保存先で確認してください）";
}));
$("backupRestore").addEventListener("click",()=>run(async()=>{
 const file=$("backupFile").files[0];if(!file)throw Error("バックアップJSONを選択してください");
 if(file.size>25*1024*1024)throw Error("試作版の復元上限25MBを超えています");
 const result=await raceStorage.restoreBackup(JSON.parse(await file.text()));
 $("status").textContent="復元追加 "+result.added+"件／同一 "+result.unchanged+"件";
 $("output").textContent=JSON.stringify(result,null,2);
}));

$("largeBackup").addEventListener("click",()=>run(async()=>{await chrome.tabs.create({url:chrome.runtime.getURL("backup.html")})}));

$("qualityAudit").addEventListener("click",()=>run(async()=>{const report=auditDataset(await raceStorage.get(null));$("status").textContent="品質検査：対象 "+report.counts.races+"件／異常 "+report.counts.blocked+"件／欠損 "+report.counts.incomplete+"件／完全性未検証 "+report.counts.candidateUnverified+"件";$("output").textContent=JSON.stringify(report,null,2)}));

$("baselineCheck").addEventListener("click",()=>run(async()=>{const report=baselineOverview(await raceStorage.get(null));$("status").textContent="統計基準モデル：計算可能 "+report.races.filter(r=>r.status==="research_only").length+"件／未校正・研究用";$("output").textContent=JSON.stringify(report,null,2)}));

$("featureCheck").addEventListener("click",()=>run(async()=>{const report=featureOverview(await raceStorage.get(null));$("status").textContent="過去成績の数値化：対象 "+report.races.filter(r=>r.status==="research_features").length+"件／学習・精度検証前";$("output").textContent=JSON.stringify(report,null,2)}));

$("weatherCapture").addEventListener("click",()=>run(async()=>{const granted=await chrome.permissions.request({origins:["https://www.jma.go.jp/*"]});if(!granted)throw Error("気象庁へのアクセス許可が必要です");const r=await fetchWeather($("weatherVenue").value,$("stationId").value.trim());const key=["weather",r.date,r.venue,r.stationId,r.observedAt,crypto.randomUUID()].join(":");await raceStorage.set({[key]:r});$("status").textContent=r.stationName+"の観測値を保存（観測所の代理値）";$("output").textContent=JSON.stringify(r,null,2)}));

$("learningOpen").addEventListener("click",()=>run(async()=>{await chrome.tabs.create({url:chrome.runtime.getURL("learning.html")})}));

$("distributionCheck").addEventListener("click",()=>run(async()=>{const [archive,models]=await Promise.all([raceStorage.get(null),listModels(chrome.storage.local)]);const report=distributionOverview(archive,models);$("status").textContent="学習モデルの計算可能レース "+report.races.filter(r=>r.learned.status==="research_only").length+"件／市場基準 "+report.races.filter(r=>r.market.status==="research_only").length+"件（研究用・未校正）";$("output").textContent=JSON.stringify(report,null,2)}));

$("candidateCheck").addEventListener("click",()=>run(async()=>{const [archive,models]=await Promise.all([raceStorage.get(null),listModels(chrome.storage.local)]);const report=candidatesOverview(archive,models);const available=report.races.filter(r=>r.status==="research_only");$("status").textContent="研究候補 "+available.length+"レース／3候補取得 "+available.filter(r=>r.selected.length===3).length+"件（未校正・的中保証なし）";$("output").textContent=JSON.stringify(report,null,2)}));
