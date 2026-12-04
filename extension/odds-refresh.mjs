import {isOfficial} from "./source.mjs";
import {captureOddsDocument,parseOdds} from "./odds.mjs";
export const ALARM="uma-odds-refresh", STATE="uma-odds-session";
export const INTERVALS=[1,3,5], DURATIONS=[30,60];
export function eligibleUrl(value){
 if(!isOfficial(value))return false;
 const u=new URL(value);
 return u.pathname==="/JRADB/accessO.html"&&Boolean(u.searchParams.get("CNAME"));
}
export function identity(r){return [r.date,r.venue,r.race,r.singles.length?"single":"triple"].join(":")}
// Compare JSON values recursively. Storage may reorder object properties.
export function equalStoredValue(a,b){
 if(a===b)return true;
 if(a===null||b===null||typeof a!=="object"||typeof b!=="object")return false;
 if(Array.isArray(a)!==Array.isArray(b))return false;
 if(Array.isArray(a))return a.length===b.length&&a.every((v,i)=>equalStoredValue(v,b[i]));
 const keys=Object.keys(a);
 return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&equalStoredValue(a[k],b[k]));
}
export function createUpdater(api,now=Date.now,records=api.storage.local){
 const session=api.storage.session, local=records;
 const get=async()=>(await session.get(STATE))[STATE]||null;
 const put=async s=>session.set({[STATE]:s});
 let queue=Promise.resolve();
 const serial=fn=>{const p=queue.then(fn);queue=p.catch(()=>{});return p};
 async function stop(reason){
  await api.alarms.clear(ALARM);
  const s=await get();if(s)await put({...s,active:false,pending:false,reason});
  return get();
 }
 async function capture(tabId,url){
  const tab=await api.tabs.get(tabId);
  if(tab.url!==url||tab.status!=="complete")throw Error("対象タブ・表示状態が変化しました");
  const [x]=await api.scripting.executeScript({target:{tabId},func:captureOddsDocument});
  if(x.result.url!==url)throw Error("参照先変更");
  const r=parseOdds(x.result);
  if(!r.singles.some(v=>v.winOdds!==null||v.placeLow!==null)&&!r.triples.length)throw Error("発表済みオッズがありません");
  return {record:r,documentId:x.documentId||null};
 }
 async function store(r){
  // Timestamp alone is not a unique ID; never overwrite an earlier observation.
  const captureId=crypto.randomUUID();
  const key=["odds",r.date,r.venue,r.race,r.observedAt,captureId].join(":");
  const value={...r,captureId};
  await local.set({[key]:value});
  const saved=(await local.get(key))[key];
  if(!equalStoredValue(saved,value)){
   // Diagnostic only; keep failed writes from advancing the successful count.
   console.error("ODDS_STORAGE_MISMATCH",JSON.stringify({key,expected:value,actual:saved??null}));
   throw Error("保存データの読み戻し不一致");
  }
  return key;
 }
 async function start({tabId,url,interval,duration}){
  if(!Number.isInteger(tabId)||!eligibleUrl(url)||!INTERVALS.includes(interval)||!DURATIONS.includes(duration))throw Error("対象ページまたは更新設定が不正です");
  const {record:r,documentId}=await capture(tabId,url);
  const today=new Date(now()+9*3600000).toISOString().slice(0,10);
  if(r.date!==today)throw Error("当日のオッズページだけ更新できます");
  const lastKey=await store(r);
  await api.alarms.clear(ALARM);
  const s={active:true,tabId,url,identity:identity(r),interval,expires:Math.min(now()+duration*60000,Date.parse(today+"T23:59:59+09:00")),pending:false,documentId,lastKey,lastObserved:r.observedAt,count:1,reason:""};
  await put(s);
  try{await api.alarms.create(ALARM,{periodInMinutes:interval});}
  catch(e){await stop("アラーム設定失敗");throw e}
  return s;
 }
 async function tick(){
  const s=await get();
  if(!s?.active){await api.alarms.clear(ALARM);return}
  if(now()>=s.expires)return stop("設定時間終了");
  if(s.pending)return stop("前回の更新が完了しませんでした");
  try{
   const tab=await api.tabs.get(s.tabId);
   if(tab.url!==s.url||tab.status!=="complete")return stop("対象タブが変更されたか読込中です");
   await put({...s,pending:true,startedAt:now()});
   await api.tabs.reload(s.tabId,{bypassCache:false});
  }catch(e){return stop("更新失敗: "+e.message)}
 }
 async function updated(tabId,change,tab){
  const s=await get();if(!s?.active||s.tabId!==tabId)return;
  if(tab.url!==s.url)return stop("別ページへ移動しました");
  if(change.status!=="complete"||!s.pending)return;
  if(now()>=s.expires)return stop("設定時間終了");
  try{
   const {record:r,documentId}=await capture(tabId,s.url);
   // An old load-complete event must not be counted as a fresh observation.
   if(s.documentId&&documentId===s.documentId)return;
   if(identity(r)!==s.identity)return stop("レースまたは券種が変化しました");
   const lastKey=await store(r);
   await put({...s,pending:false,documentId,lastKey,lastObserved:r.observedAt,count:s.count+1,reason:""});
  }catch(e){return stop("読取失敗: "+e.message)}
 }
 return {start:x=>serial(()=>start(x)),stop:r=>serial(()=>stop(r)),tick:()=>serial(tick),updated:(...a)=>serial(()=>updated(...a)),removed:id=>serial(async()=>{const s=await get();if(s?.tabId===id)return stop("対象タブ終了")}),status:()=>serial(get)};
}
