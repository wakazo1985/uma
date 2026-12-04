import {isOfficial} from "./source.mjs";
import {captureResultsDocument,parseResults} from "./results.mjs";
import {equalStoredValue} from "./odds-refresh.mjs";
export const PREF="uma-result-autosave", INFO="uma-result-autosave-info";
export function eligibleResult(url){return isOfficial(url)&&new URL(url).pathname==="/JRADB/accessS.html"}
const identity=r=>[r.date,r.venue,r.race].join(":");
const canonical=r=>({entries:[...r.entries].sort((a,b)=>a.horse-b.horse),payouts:[...r.payouts].sort((a,b)=>(a.kind+":"+a.order.join("-")).localeCompare(b.kind+":"+b.order.join("-"))),issues:[...r.issues].sort(),status:r.status,payoutComplete:r.payoutComplete});
export function createResultArchive(api,records=api.storage.local){
 const storage=records;
 let queue=Promise.resolve();
 const serial=fn=>{const p=queue.then(fn);queue=p.catch(()=>{});return p};
 const get=async k=>(await storage.get(k))[k];
 async function status(){return {enabled:(await get(PREF))===true,last:(await get(INFO))||null}}
 async function setEnabled(enabled){
  await storage.set({[PREF]:enabled===true});return status();
 }
 async function archive(record){
  const id=identity(record), index="result-index:"+id;
  const prior=await get(index);
  const previous=prior?.latestKey?await get(prior.latestKey):null;
  if(previous&&equalStoredValue(canonical(previous),canonical(record)))return {record:previous,key:prior.latestKey,duplicate:true};
  const key=["result",id,record.observedAt,crypto.randomUUID()].join(":");
  await storage.set({[key]:record});
  if(!equalStoredValue(await get(key),record))throw Error("結果保存の読み戻し不一致");
  // Preserve all revisions. A later partial extraction must not replace the
  // best previously observed version as a prediction evaluation candidate.
  const prevPreferred=prior?.preferredKey?await get(prior.preferredKey):null;
  const quality=r=>r?((r.status==="observed_result"?100000:0)+r.entries.length*100+r.payouts.length):0;
  const preferredKey=quality(record)>=quality(prevPreferred)?key:prior.preferredKey;
  await storage.set({[index]:{latestKey:key,preferredKey,versions:(prior?.versions||0)+1}});
  return {record,key,duplicate:false};
 }
 async function visit(tabId,change,tab){
  if(change.status!=="complete"||!eligibleResult(tab.url)||(await get(PREF))!==true)return null;
  try{
   const current=await api.tabs.get(tabId);
   if(current.url!==tab.url||current.status!=="complete")return null;
   const [x]=await api.scripting.executeScript({target:{tabId},func:captureResultsDocument});
   if(x?.result?.url!==tab.url)throw Error("結果参照先が変化");
   const r=parseResults(x.result),out=await archive(r);
   await storage.set({[INFO]:{ok:true,race:identity(r),observedAt:r.observedAt,duplicate:out.duplicate,key:out.key}});
   return out;
  }catch(e){
   await storage.set({[INFO]:{ok:false,source:tab.url,observedAt:new Date().toISOString(),error:e.message}});
   return null;
  }
 }
 return {status:()=>serial(status),setEnabled:v=>serial(()=>setEnabled(v)),visit:(...a)=>serial(()=>visit(...a)),archive:r=>serial(()=>archive(r))};
}
