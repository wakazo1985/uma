// Observable mechanics features, NOT an implementation of the physiological ODE.
// References: Mercier & Aftalion (2020), doi:10.1371/journal.pone.0235024;
// JRA horse-card definitions: https://www.jra.go.jp/JRADB/mikata/index.html
export const PHYSICS_VERSION="observable-pacing-v1";
const finite=(x,min,max)=>typeof x==="number"&&Number.isFinite(x)&&x>=min&&x<=max;
const mean=x=>x.length?x.reduce((a,b)=>a+b,0)/x.length:null;
const loadRatio=(body,load)=>finite(body,200,800)&&finite(load,30,80)?load/body:null;
export function raceMechanics(r){
 const distance=r.distance,time=r.seconds;
 const valid=finite(distance,800,5000)&&finite(time,30,500);
 const speed=valid?distance/time:null;
 const split=valid&&distance>600&&finite(r.last3f,25,70)&&time>r.last3f;
 const earlySpeed=split?(distance-600)/(time-r.last3f):null;
 const closingSpeed=split?600/r.last3f:null;
 return {averageSpeedMps:speed,preFinal600SpeedMps:earlySpeed,final600SpeedMps:closingSpeed,
  closingSpeedRatio:split?closingSpeed/earlySpeed:null,
  carriedMassRatio:loadRatio(r.bodyWeight,r.assignedWeight)};
}
export function mechanicsFeatures(entry,history,course){
 const matches=course?history.filter(r=>r.surface===course.surface&&r.distance===course.distance):[];
 const rows=matches.map(raceMechanics),values=k=>rows.map(r=>r[k]).filter(v=>v!==null);
 const last=history[0];
 const currentRatio=loadRatio(entry.currentWeight,entry.assignedWeight);
 const previousRatio=last?loadRatio(last.bodyWeight,last.assignedWeight):null;
 return {
  version:PHYSICS_VERSION,matchedRaceCount:matches.length,splitSampleCount:values("closingSpeedRatio").length,
  matchedMeanSpeedMps:mean(values("averageSpeedMps")),
  matchedMeanFinal600SpeedMps:mean(values("final600SpeedMps")),
  matchedMeanPreFinal600SpeedMps:mean(values("preFinal600SpeedMps")),
  matchedMeanClosingSpeedRatio:mean(values("closingSpeedRatio")),
  currentCarriedMassRatio:currentRatio,
  previousCarriedMassRatio:previousRatio,
  carriedMassRatioChange:currentRatio!==null&&previousRatio!==null?currentRatio-previousRatio:null,
  bodyMassChangeRatio:last&&finite(last.bodyWeight,200,800)&&finite(entry.currentWeight,200,800)?(entry.currentWeight-last.bodyWeight)/last.bodyWeight:null,
  limitations:["公表された区間平均速度のみ","馬場・風・坂・展開未補正","心肺能力・疲労・代謝エネルギーは未測定"]
 };
}
