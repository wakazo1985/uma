import {equalStoredValue} from "./odds-refresh.mjs";
import {buildRaceIndex} from "./race-index.mjs";
const NAME="uma-racing", STORE="records", META="meta";
const isRaceKey=k=>typeof k==="string"&&/^(schedule|entries|odds|result|result-index):/.test(k);
const req=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error||Error("IndexedDB request failed"))});
const done=t=>new Promise((resolve,reject)=>{t.oncomplete=()=>resolve();t.onabort=()=>reject(t.error||Error("IndexedDB transaction aborted"));t.onerror=()=>{}});
export function createRaceStorage(legacy=chrome.storage.local,factory=indexedDB,name=NAME){
 let opening,initializing;
 function open(){
  if(!opening)opening=new Promise((resolve,reject)=>{
   const r=factory.open(name,1);
   r.onupgradeneeded=()=>{const db=r.result;db.createObjectStore(STORE);db.createObjectStore(META)};
   r.onerror=()=>reject(r.error);
   r.onblocked=()=>reject(Error("他の画面がデータベースを使用中です"));
   r.onsuccess=()=>{const db=r.result;db.onversionchange=()=>{db.close();opening=null;initializing=null};resolve(db)};
  }).catch(e=>{opening=null;throw e});
  return opening;
 }
 async function transaction(names,mode,fn){
  const db=await open(),t=db.transaction(names,mode),completion=done(t);
  completion.catch(()=>{});
  try{const value=await fn(t);await completion;return value}
  catch(e){try{t.abort()}catch{}await completion.catch(()=>{});throw e}
 }
 async function init(){
  if(!initializing)initializing=(async()=>{
   const migrated=await transaction([META],"readonly",t=>req(t.objectStore(META).get("legacy-v1")));
   if(migrated)return migrated;
   const old=await legacy.get(null),pairs=Object.entries(old).filter(([k])=>isRaceKey(k));
   return transaction([STORE,META],"readwrite",async t=>{
    const store=t.objectStore(STORE),meta=t.objectStore(META);
    const prior=await req(meta.get("legacy-v1"));if(prior)return prior;
    for(const [k,v] of pairs){
     const existing=await req(store.get(k));
     if(existing===undefined)await req(store.add(v,k));
     else if(!equalStoredValue(existing,v))throw Error("移行時の保存キー競合: "+k);
     if(!equalStoredValue(await req(store.get(k)),v))throw Error("移行照合不一致: "+k);
    }
    const report={count:pairs.length,at:new Date().toISOString(),legacyRetained:true};
    await req(meta.add(report,"legacy-v1"));return report;
   });
  })().catch(e=>{initializing=null;throw e});
  return initializing;
 }
 async function get(keys){
  if(keys!==null&&typeof keys!=="string"&&!Array.isArray(keys))throw Error("未対応の取得形式");
  const list=keys===null?null:(Array.isArray(keys)?keys:[keys]);
  const raceKeys=list?.filter(isRaceKey),other=list?.filter(k=>!isRaceKey(k));
  const settings=other?.length?await legacy.get(other):{};
  if(list&&!raceKeys.length)return settings;
  await init();
  const rows=await transaction([STORE],"readonly",async t=>{
   const store=t.objectStore(STORE);
   if(list){
    const result={};
    for(const key of raceKeys){const v=await req(store.get(key));if(v!==undefined)result[key]=v}
    return result;
   }
   const [keys,values]=await Promise.all([req(store.getAllKeys()),req(store.getAll())]);
   return Object.fromEntries(keys.map((key,i)=>[key,values[i]]));
  });
  return {...settings,...rows};
 }
 async function set(values){
  const pairs=Object.entries(values),race=pairs.filter(([k])=>isRaceKey(k)),prefs=pairs.filter(([k])=>!isRaceKey(k));
  if(race.length&&prefs.length)throw Error("設定と競馬データの混合保存は不可");
  if(prefs.length)return legacy.set(Object.fromEntries(prefs));
  if(!race.length)return;
  await init();
  await transaction([STORE],"readwrite",async t=>{
   const store=t.objectStore(STORE);
   for(const [k,v] of race){
    if(k.startsWith("result-index:"))await req(store.put(v,k));
    else{
     const old=await req(store.get(k));
     if(old===undefined)await req(store.add(v,k));
     else if(!equalStoredValue(old,v))throw Error("履歴上書き禁止: "+k);
    }
   }
  });
 }
 async function exportBackup(){
  const data=await get(null);
  return {schema:"uma-racing-v1",exportedAt:new Date().toISOString(),data};
 }
 async function restoreBackup(backup){
  if(backup?.schema!=="uma-racing-v1"||!backup.data||typeof backup.data!=="object"||Array.isArray(backup.data))throw Error("バックアップ形式異常");
  const entries=Object.entries(backup.data);
  if(entries.some(([k,v])=>!isRaceKey(k)||!v||typeof v!=="object"||Array.isArray(v)))throw Error("バックアップ対象外データ");
  const checked=buildRaceIndex(backup.data);
  if(checked.issues.length)throw Error("バックアップ内のデータ異常: "+checked.issues[0].key);
  for(const [k,v] of entries.filter(([k])=>k.startsWith("result-index:"))){
   const id=k.slice("result-index:".length);
   for(const key of [v.latestKey,v.preferredKey]){
    const record=backup.data[key];
    if(!key?.startsWith("result:")||!record||[record.date,record.venue,record.race].join(":")!==id)throw Error("結果インデックス参照不正");
   }
   if(!Number.isInteger(v.versions)||v.versions<1)throw Error("結果インデックス件数不正");
  }
  await init();
  return transaction([STORE],"readwrite",async t=>{
   const store=t.objectStore(STORE);let added=0,unchanged=0;
   for(const [k,v] of entries){
    const existing=await req(store.get(k));
    if(existing!==undefined){if(!equalStoredValue(existing,v))throw Error("復元競合・全件取消: "+k);unchanged++}
    else{await req(store.add(v,k));added++}
   }
   return {added,unchanged};
  });
 }
 return {get,set,init,exportBackup,restoreBackup};
}
export const raceStorage=createRaceStorage();
