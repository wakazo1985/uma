// JRA: going is a categorical observation, not an automatic moisture threshold.
// https://www.jra.go.jp/keiba/baba/condition/
// https://www.jra.go.jp/keiba/baba/kaisetsu/
export const GOINGS=["良","稍重","重","不良"];
export const CONDITION_VERSION="going-features-v1";
const normalize=s=>String(s??"").normalize("NFKC").replace(/\s+/g," ").trim();
export function parseGoing(raw,surface){
 if(!["芝","ダ","ダート"].includes(surface))return null;
 const label=surface==="芝"?"芝":"ダ(?:ート)?";
 const re=new RegExp("(?:^|\\s|[、,])"+label+"\\s*[:：]?\\s*(稍重|不良|良|重)(?=$|\\s|[、,])","g");
 const values=[...new Set([...normalize(raw).matchAll(re)].map(x=>x[1]))];
 return values.length===1?values[0]:null;
}
const mean=a=>a.length?a.reduce((a,b)=>a+b,0)/a.length:null;
function summarize(rows){
 const finish=rows.filter(r=>Number.isInteger(r.rank)&&Number.isInteger(r.field)&&r.field>1&&r.rank>=1&&r.rank<=r.field).map(r=>(r.field-r.rank)/(r.field-1));
 const speeds=rows.filter(r=>Number.isFinite(r.distance)&&r.distance>0&&Number.isFinite(r.seconds)&&r.seconds>0).map(r=>r.distance/r.seconds);
 const final=rows.filter(r=>Number.isFinite(r.last3f)&&r.last3f>=25&&r.last3f<=70).map(r=>600/r.last3f);
 return {count:rows.length,finishCount:finish.length,meanFinishPercentile:mean(finish),speedCount:speeds.length,meanSpeedMps:mean(speeds),final600Count:final.length,meanFinal600Mps:mean(final)};
}
export function goingFeatures(history,course,currentGoing){
 const same=course&&["芝","ダ"].includes(course.surface)&&Number.isFinite(course.distance)?history.filter(r=>r.surface===course.surface&&r.distance===course.distance):[];
 const byGoing=Object.fromEntries(GOINGS.map(g=>[g,summarize(same.filter(r=>r.going===g))]));
 const known=GOINGS.includes(currentGoing)?currentGoing:null;
 return {version:CONDITION_VERSION,currentGoing:known,byGoing,matched:known?byGoing[known]:null,unknownGoingCount:same.filter(r=>!GOINGS.includes(r.going)).length,limitations:["距離と芝・ダートが一致する過去走のみ","馬場の数値補正や因果効果は未推定","含水率・クッション値・風・坂は未取得"]};
}
