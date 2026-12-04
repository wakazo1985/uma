import {validateWeather} from "./weather-observations.mjs";
import {isTrackPage} from "./track-conditions.mjs";
import {equalStoredValue} from "./odds-refresh.mjs";
import {buildRaceIndex} from "./race-index.mjs";
const NAME="uma-racing", STORE="records", META="meta", STAGE="restore-staging";
const isRaceKey=k=>typeof k==="string"&&/^(schedule|entries|odds|result|result-index|track|weather):/.test(k);
function checkTrack(r){
 const d=new Date(r.date+"T00:00:00Z"),t=Date.parse(r.observedAt);
 if(!isTrackPage(r.source)||!Number.isFinite(t)||!Number.isFinite(+d)||d.toISOString().slice(0,10)!==r.date||!["札幌","函館","福島","新潟","東京","中山","中京","京都","阪神","小倉"].includes(r.venue)||!["previous_day","race_day"].includes(r.dayType))throw Error("馬場データの出典・識別子異常");
 for(const m of [r.cushion,r.moisture]){
  if(!m||m.measuredAt!=null&&(!Number.isFinite(Date.parse(m.measuredAt))||Date.parse(m.measuredAt)>t))throw Error("馬場測定時刻異常");
 }
 const num=(v,max)=>typeof v==="number"&&Number.isFinite(v)&&v>=0&&v<=max;
 if(r.cushion.value!==null&&!num(r.cushion.value,30))throw Error("クッション値異常");
 for(const p of [r.moisture.turf,r.moisture.dirt])if(p!==null&&(!p||!num(p.finish,100)||!num(p.corner,100)))throw Error("含水率異常");
}
const req=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error||Error("IndexedDB request failed"))});
const done=t=>new Promise((resolve,reject)=>{t.oncomplete=()=>resolve();t.onabort=()=>reject(t.error||Error("IndexedDB transaction aborted"));t.onerror=()=>{}});
export function createRaceStorage(legacy=chrome.storage.local,factory=indexedDB,name=NAME){
 let opening,initializing;
 function open(){
  if(!opening)opening=new Promise((resolve,reject)=>{
   const r=factory.open(name,2);
   r.onupgradeneeded=()=>{const db=r.result;if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE);if(!db.objectStoreNames.contains(META))db.createObjectStore(META);if(!db.objectStoreNames.contains(STAGE))db.createObjectStore(STAGE)};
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
  for(const [k,v] of entries)if(k.startsWith("track:"))checkTrack(v);else if(k.startsWith("weather:"))validateWeather(v);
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

 // JSONL avoids parsing an entire multi-megabyte backup at once.
 async function count(){await init();return transaction([STORE],"readonly",t=>req(t.objectStore(STORE).count()))}
 async function exportLarge(){
  await init();
  return transaction([STORE],"readonly",async t=>{
   const parts=[JSON.stringify({schema:"uma-racing-jsonl-v2",exportedAt:new Date().toISOString()})+"\n"];
   let batch=[],bytes=0,n=0;
   const r=t.objectStore(STORE).openCursor();
   for(let c=await req(r);c;){
    const line=JSON.stringify({key:c.key,value:c.value})+"\n";
    batch.push(line);bytes+=line.length;n++;
    if(bytes>=1024*1024){parts.push(new Blob(batch));batch=[];bytes=0}
    const next=req(r);c.continue();c=await next;
   }
   if(batch.length)parts.push(new Blob(batch));
   parts.push(JSON.stringify({end:true,count:n})+"\n");
   return {blob:new Blob(parts,{type:"application/x-ndjson"}),count:n};
  });
 }
 async function restoreLarge(file,onProgress=()=>{}){
  await init();
  const id=crypto.randomUUID(),range=IDBKeyRange.bound([id,""],[id,"\uffff"]);
  let header=false,ended=false,n=0,batch=[];
  async function flush(){
   if(!batch.length)return;
   const rows=batch;batch=[];
   await transaction([STAGE],"readwrite",async t=>{
    const store=t.objectStore(STAGE);
    for(const {key,value} of rows)await req(store.add(value,[id,key]));
   });
   onProgress(n);
  }
  async function line(text){
   if(!text.trim())return;
   if(text.length>16*1024*1024)throw Error("1レコードのサイズ上限を超えています");
   const r=JSON.parse(text);
   if(!header){if(r.schema!=="uma-racing-jsonl-v2")throw Error("JSONLヘッダー異常");header=true;return}
   if(ended)throw Error("終了行の後にデータがあります");
   if(r.end===true){if(r.count!==n)throw Error("バックアップ件数不一致");ended=true;return}
   const {key,value}=r;
   if(!isRaceKey(key)||!value||typeof value!=="object"||Array.isArray(value))throw Error("バックアップ対象外データ");
   if(key.startsWith("result-index:")){
    if(!Number.isInteger(value.versions)||value.versions<1||![value.latestKey,value.preferredKey].every(k=>typeof k==="string"&&k.startsWith("result:")))throw Error("結果インデックス異常");
   }else if(key.startsWith("track:"))checkTrack(value);
   else if(key.startsWith("weather:"))validateWeather(value);
   else if(buildRaceIndex({[key]:value}).issues.length)throw Error("バックアップ内のデータ異常: "+key);
   batch.push({key,value});n++;
   if(batch.length>=128)await flush();
  }
  const reader=file.stream().pipeThrough(new TextDecoderStream("utf-8",{fatal:true})).getReader();
  try{
   let pending="";
   while(true){
    const {done,value}=await reader.read();if(done)break;
    pending+=value;
    let start=0,pos;
    while((pos=pending.indexOf("\n",start))>=0){await line(pending.slice(start,pos));start=pos+1}
    pending=pending.slice(start);
    if(pending.length>16*1024*1024)throw Error("1レコードのサイズ上限を超えています");
   }
   if(pending.trim())await line(pending);
   if(!header||!ended)throw Error("バックアップの終了行がありません");
   await flush();
   return await transaction([STORE,STAGE],"readwrite",async t=>{
    const store=t.objectStore(STORE),stage=t.objectStore(STAGE);
    let added=0,unchanged=0;
    const r=stage.openCursor(range);
    for(let c=await req(r);c;){
     const key=c.key[1],value=c.value;
     if(key.startsWith("result-index:")){
      const rid=key.slice("result-index:".length);
      for(const ref of [value.latestKey,value.preferredKey]){
       const v=await req(stage.get([id,ref]))??await req(store.get(ref));
       if(!v||[v.date,v.venue,v.race].join(":")!==rid)throw Error("結果インデックス参照不正");
      }
     }
     const old=await req(store.get(key));
     if(old!==undefined){if(!equalStoredValue(old,value))throw Error("復元競合・全件取消: "+key);unchanged++}
     else{await req(store.add(value,key));added++}
     const next=req(r);c.continue();c=await next;
    }
    if(added+unchanged!==n)throw Error("復元件数不一致");
    await req(stage.delete(range));
    return {added,unchanged};
   });
  }finally{
   await reader.cancel().catch(()=>{});
   await transaction([STAGE],"readwrite",t=>req(t.objectStore(STAGE).delete(range)));
  }
 }
 return {get,set,init,exportBackup,restoreBackup,count,exportLarge,restoreLarge};
}
export const raceStorage=createRaceStorage();
