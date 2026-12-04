import {isOfficial} from "./source.mjs";
const venues=new Set(["札幌","函館","福島","新潟","東京","中山","中京","京都","阪神","小倉"]);
export function raceId(r){
 const d=new Date(r?.date+"T00:00:00Z");
 if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==r.date||!venues.has(r.venue)||!Number.isInteger(r.race)||r.race<1||r.race>12)throw Error("レース識別子異常");
 return [r.date,r.venue,r.race].join(":");
}
const kinds=["schedule","entries","odds","result"];
const latest=(rows,cutoff=Infinity)=>rows.filter(r=>r.ms<=cutoff).at(-1)||null;
const finiteTime=s=>typeof s==="string"&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(s)&&Number.isFinite(Date.parse(s));
export function buildRaceIndex(storageData){
 const races=new Map(),issues=[];
 const add=(kind,key,raw,r)=>{
  const id=raceId(r);
  if(!races.has(id))races.set(id,{id,date:r.date,venue:r.venue,race:r.race,schedule:[],entries:[],odds:[],result:[]});
  races.get(id)[kind].push({key,ms:Date.parse(raw.observedAt),record:r,source:raw.source,observedAt:raw.observedAt});
 };
 for(const [key,r] of Object.entries(storageData)){
  const kind=key.split(":")[0];
  if(!kinds.includes(kind))continue;
  try{
   if(!r||!finiteTime(r.observedAt)||!isOfficial(r.source))throw Error("出典・取得時刻異常");
   if(kind==="schedule"){
    if(!Array.isArray(r.races)||!r.races.length)throw Error("開催データ欠損");
    const seen=new Set();
    for(const item of r.races){
     const id=raceId(item);
     if(item.date!==r.date||seen.has(id)||!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(item.time))throw Error("発走時刻・日付・重複異常");
     seen.add(id);
    }
    for(const item of r.races)add(kind,key,r,item);
   }else{
    raceId(r);
    if(kind==="odds"){
     if(!Array.isArray(r.singles)||!Array.isArray(r.triples)||(!r.singles.length&&!r.triples.length))throw Error("オッズ欠損");
    }else if(!Array.isArray(r.entries)||!r.entries.length)throw Error("馬情報欠損");
    add(kind,key,r,r);
   }
  }catch(e){issues.push({key,error:e.message})}
 }
 for(const r of races.values())for(const kind of kinds)r[kind].sort((a,b)=>a.ms-b.ms||a.key.localeCompare(b.key));
 return {races:[...races.values()].sort((a,b)=>a.id.localeCompare(b.id)),issues};
}
export function predictionInputs(race,requestedAt){
 if(!finiteTime(requestedAt))throw Error("予測基準時刻異常");
 const t=Date.parse(requestedAt),schedule=latest(race.schedule,t);
 const start=schedule?Date.parse(race.date+"T"+schedule.record.time+":00+09:00"):null;
 const deadline=start===null?null:start-30*60000;
 // No schedule means no verifiable prediction deadline. Do not build inputs.
 if(deadline===null)return {id:race.id,ready:false,reason:"発走時刻未取得",cutoff:null,entries:null,singleOdds:null,tripleOdds:null};
 const cutoff=Math.min(t,deadline);
 const eligibleSchedule=latest(race.schedule,cutoff);
 if(!eligibleSchedule||eligibleSchedule.key!==schedule.key)return {id:race.id,ready:false,reason:"予測期限後の開催情報変更",cutoff:new Date(cutoff).toISOString(),entries:null,singleOdds:null,tripleOdds:null};
 const entries=latest(race.entries,cutoff);
 const singleOdds=latest(race.odds.filter(r=>r.record.singles.length),cutoff);
 const tripleOdds=latest(race.odds.filter(r=>r.record.triples.length),cutoff);
 return {id:race.id,ready:false,reason:entries?"入力候補のみ・完全性未検証":"出馬表未取得",cutoff:new Date(cutoff).toISOString(),schedule:eligibleSchedule,entries,singleOdds,tripleOdds};
}
export function raceOverview(data,now=Date.now()){
 const idx=buildRaceIndex(data);
 return {issues:idx.issues,races:idx.races.map(r=>{
  const p=predictionInputs(r,new Date(now).toISOString());
  const card=latest(r.entries,now)?.record;
  return {id:r.id,date:r.date,venue:r.venue,race:r.race,time:latest(r.schedule,now)?.record.time||null,counts:Object.fromEntries(kinds.map(k=>[k,r[k].length])),weightCount:card?.entries.filter(e=>!e.withdrawn&&Number.isFinite(e.currentWeight)).length||0,horseCount:card?.entries.filter(e=>!e.withdrawn).length||0,hasResult:!!latest(r.result,now),cutoff:p.cutoff,inputs:p.reason};
 })};
}
