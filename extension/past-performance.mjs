import {weatherAt} from "./weather-observations.mjs";
import {trackAt} from "./track-conditions.mjs";
import {goingFeatures} from "./going-features.mjs";
import {mechanicsFeatures} from "./race-mechanics.mjs";
import {buildRaceIndex,predictionInputs} from "./race-index.mjs";
// JRA public race-card field definitions: https://www.jra.go.jp/JRADB/mikata/index.html
export const FEATURE_VERSION="past-performance-v3";
const norm=s=>String(s??"").normalize("NFKC").replace(/\s+/g," ").trim();
const venues="札幌|函館|福島|新潟|東京|中山|中京|京都|阪神|小倉";
const dateOk=s=>{const d=new Date(s+"T00:00:00Z");return Number.isFinite(+d)&&d.toISOString().slice(0,10)===s};
const bounded=(n,lo,hi)=>Number.isFinite(n)&&n>=lo&&n<=hi?n:null;
export function parseCourse(raw){
 const s=norm(raw),m=s.match(/コース\s*[:：]\s*([\d,]+)\s*メートル\s*\(\s*(芝|ダート|ダ|障害)([^)]*)\)/);
 if(!m)return null;
 const distance=bounded(Number(m[1].replace(/,/g,"")),800,5000);
 if(distance===null)return null;
 return {distance,surface:m[2]==="ダート"?"ダ":m[2],direction:/右/.test(m[3])?"右":/左/.test(m[3])?"左":/直/.test(m[3])?"直":null};
}
export function parsePastRace(raw,targetDate,observedAt){
 const s=norm(raw);
 if(!s)return {status:"empty"};
 const d=s.match(new RegExp("^(\\d{4})年\\s*(\\d{1,2})月\\s*(\\d{1,2})日\\s*("+venues+")\\s*"));
 if(!d)return {status:"unsupported"};
 const date=d[1]+"-"+d[2].padStart(2,"0")+"-"+d[3].padStart(2,"0");
 const observation=Date.parse(observedAt);
 if(!dateOk(date)||!dateOk(targetDate)||!Number.isFinite(observation)||date>=targetDate||date>=new Date(observation+9*3600000).toISOString().slice(0,10))return {status:"invalid_date"};
 const rest=s.slice(d[0].length);
 const m=rest.match(/^(.+?)\s*(\d{1,2})着\s*(\d{1,2})頭\s*(\d{1,2})番\s*(\d{1,2})番人気\s+(.+?)\s+(\d{2}(?:\.\d)?)\s*kg\s+(\d{3,4})(芝|ダート|ダ)\s+(\d+):([0-5]\d\.\d)\s+(稍重|不良|良|重)(?:\s+(\d{2,3})(?=\s+\d{3}\s*kg))?(?:\s+(\d{3})\s*kg)?(.*)$/i);
 if(!m)return {status:"unsupported"};
 const rank=+m[2],field=+m[3],number=+m[4],popularity=+m[5],distance=+m[8],seconds=+m[10]*60+Number(m[11]);
 if(field<1||field>18||[rank,number,popularity].some(n=>n<1||n>field)||!bounded(distance,800,5000)||!bounded(seconds,30,500))return {status:"invalid_value"};
 const tail=m[15]||"",f=tail.match(/(?:^|\s)3F\s+(\d{2}\.\d)(?:\s|$)/i);
 const kg=bounded(+m[14],200,800),assigned=bounded(+m[7],30,80);
 return {status:"parsed",date,venue:d[4],raceName:m[1].trim(),rank,field,number,popularity,jockey:m[6],assignedWeight:assigned,distance,surface:m[9]==="ダート"?"ダ":m[9],seconds,going:m[12],bodyWeight:kg,last3f:f?bounded(+f[1],25,70):null};
}
const mean=values=>values.length?values.reduce((a,b)=>a+b,0)/values.length:null;
export function horseFeatures(entry,record){
 const parsed=(entry.previous||[]).map(t=>parsePastRace(t,record.date,record.observedAt));
 const valid=parsed.filter(r=>r.status==="parsed").sort((a,b)=>b.date.localeCompare(a.date));
 const unique=valid.filter((r,i)=>i===0||r.date!==valid[i-1].date);
 const course=record.course,matched=course?unique.filter(r=>r.surface===course.surface&&r.distance===course.distance):[];
 const percentile=r=>r.field>1?(r.field-r.rank)/(r.field-1):null;
 const latest=unique[0],days=latest?(Date.parse(record.date)-Date.parse(latest.date))/86400000:null;
 const f={previousCount:unique.length,unparsedCount:parsed.filter(r=>r.status!=="empty"&&r.status!=="parsed").length,duplicateDateCount:valid.length-unique.length,daysSincePrevious:days,meanFinishPercentile:mean(unique.map(percentile).filter(x=>x!==null)),previousWinRate:mean(unique.map(r=>Number(r.rank===1))),previousTop3Rate:mean(unique.map(r=>Number(r.rank<=3))),matchedCourseCount:matched.length,matchedMeanFinishPercentile:mean(matched.map(percentile).filter(x=>x!==null)),matchedMeanSpeed:mean(matched.map(r=>r.distance/r.seconds)),matchedMeanLast3f:mean(matched.map(r=>r.last3f).filter(x=>x!==null)),sameVenueCount:unique.filter(r=>r.venue===record.venue).length,age:entry.age??null,bodyWeight:entry.currentWeight??null,weightChange:entry.weightChange??null,assignedWeight:entry.assignedWeight??null};
 return {horse:entry.number,features:{...f,mechanics:mechanicsFeatures(entry,unique,course),conditions:goingFeatures(unique,course,record.going)},history:unique};
}

export function featureOverview(data,asOf=new Date().toISOString()){
 const idx=buildRaceIndex(data);
 return {version:FEATURE_VERSION,asOf,issues:idx.issues,races:idx.races.map(r=>{
  const p=predictionInputs(r,asOf),record=p.entries?.record;
  if(!record)return {id:r.id,status:"unavailable",reason:p.reason};
  return {id:r.id,status:"research_features",cutoff:p.cutoff,sourceKey:p.entries.key,course:record.course??null,track:trackAt(data,r.date,r.venue,p.cutoff),weather:weatherAt(data,r.date,r.venue,p.cutoff),horses:record.entries.filter(e=>!e.withdrawn).map(e=>({horse:e.number,features:horseFeatures(e,record).features}))};
 })};
}
