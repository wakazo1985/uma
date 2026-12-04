import {raceStorage} from "./race-storage.mjs";
import {createUpdater,ALARM} from "./odds-refresh.mjs";
import {createResultArchive} from "./result-archive.mjs";
import {parseResults} from "./results.mjs";
const u=createUpdater(chrome,Date.now,raceStorage), results=createResultArchive(chrome,raceStorage);
chrome.alarms.onAlarm.addListener(a=>{if(a.name===ALARM)void u.tick().catch(console.error)});
chrome.tabs.onUpdated.addListener((...a)=>{void u.updated(...a).catch(console.error);void results.visit(...a).catch(console.error)});
chrome.tabs.onRemoved.addListener(id=>{void u.removed(id).catch(console.error)});
chrome.runtime.onStartup.addListener(()=>{void u.stop("ブラウザ再起動").catch(console.error)});
chrome.runtime.onMessage.addListener((m,sender,send)=>{
 if(sender.id!==chrome.runtime.id||!sender.url?.startsWith(chrome.runtime.getURL("popup.html")))return false;
 const action=m?.type==="odds-start"?()=>u.start(m):m?.type==="odds-stop"?()=>u.stop("手動停止"):m?.type==="odds-status"?()=>u.status():m?.type==="result-enable"?()=>results.setEnabled(m.enabled):m?.type==="result-status"?()=>results.status():m?.type==="result-save"?()=>results.archive(parseResults(m.snapshot)):null;
 if(!action)return false;
 action().then(value=>send({ok:true,value}),e=>send({ok:false,error:e.message}));
 return true;
});
