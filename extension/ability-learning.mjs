// Covariate Plackett-Luce likelihood; independent of market odds.
// https://doi.org/10.1007/s00180-020-00959-3
// https://academic.oup.com/jrsssb/article/88/1/221/8230325
import {buildRaceIndex,predictionInputs} from "./race-index.mjs";
import {horseFeatures} from "./past-performance.mjs";
export const VERSION="pl-linear-l2-v1";
const fields=["previousCount","daysSincePrevious","meanFinishPercentile","previousWinRate","previousTop3Rate","matchedCourseCount","matchedMeanFinishPercentile","matchedMeanSpeed","matchedMeanLast3f","sameVenueCount","age","bodyWeight","weightChange","assignedWeight"];
export const FEATURES=[...fields,"closingSpeedRatio","carriedMassRatio","bodyMassChangeRatio","goingMatchedFinish","goingMatchedSpeed"];
const finite=v=>typeof v==="number"&&Number.isFinite(v);
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
export function vector(entry,card){
 const f=horseFeatures(entry,card).features;
 return [...fields.map(k=>f[k]),f.mechanics.matchedMeanClosingSpeedRatio,f.mechanics.currentCarriedMassRatio,f.mechanics.bodyMassChangeRatio,f.conditions.matched?.meanFinishPercentile??null,f.conditions.matched?.meanSpeedMps??null].map(v=>finite(v)?v:null);
}
export function trainingExamples(data,asOf=new Date().toISOString()){
 const index=buildRaceIndex(data),rows=[],rejected=[];
 if(!finite(Date.parse(asOf)))throw Error("学習基準時刻異常");
 for(const r of index.races){
  const p=predictionInputs(r,asOf),cutoff=Date.parse(p.cutoff);
  const reject=reason=>rejected.push({id:r.id,reason});
  if(!p.entries||!p.schedule||!finite(cutoff)){reject("期限内出馬表なし");continue}
  const start=Date.parse(r.date+"T"+p.schedule.record.time+":00+09:00");
  if(cutoff!==start-1800000){reject("最終予測期限未到達");continue}
  // Fail closed if a later schedule revision extended the original cutoff.
  if(r.schedule.some(s=>s.ms<=Date.parse(asOf)&&Date.parse(r.date+"T"+s.record.time+":00+09:00")-1800000<cutoff)){reject("発走時刻変更");continue}
  const result=r.result.filter(s=>s.ms>=start&&s.ms<=Date.parse(asOf)).at(-1);
  if(!result||result.record.status!=="observed_result"){reject("確定候補の結果なし");continue}
  const card=p.entries.record,active=card.entries.filter(e=>!e.withdrawn),all=card.entries;
  if(active.length<3||active.length>18||new Set(all.map(e=>e.number)).size!==all.length||all.some(e=>!Number.isInteger(e.number)||e.number<1||e.number>18||!e.horse)){reject("出走馬異常");continue}
  const res=result.record.entries,byNum=new Map(res.map(e=>[e.horse,e]));
  if(byNum.size!==res.length||res.length!==all.length||all.some(e=>byNum.get(e.number)?.name!==e.horse)||active.some(e=>!Number.isInteger(byNum.get(e.number)?.rank)||byNum.get(e.number).rank<1||byNum.get(e.number).rank>active.length)||all.some(e=>e.withdrawn&&byNum.get(e.number)?.rank!==null)){reject("着順・出走馬不一致／取消・中止");continue}
  const order=[1,2,3].map(rank=>active.filter(e=>byNum.get(e.number).rank===rank));
  if(order.some(g=>g.length!==1)){reject("同着・上位着順欠損");continue}
  rows.push({id:r.id,date:r.date,cutoff,labelAt:result.ms,cardKey:p.entries.key,resultKey:result.key,horses:active.map(e=>({horse:e.number,x:vector(e,card)})),top3:order.map(g=>g[0].number)});
 }
 return {rows,rejected,sourceIssues:index.issues};
}
export function splitChronological(rows,{minTrain=30,minTest=10,testFraction=.2}={}){
 const days=[...new Set(rows.map(r=>r.date))].sort();
 if(days.length<2)throw Error("異なる開催日の教師データが不足");
 const day=days[Math.max(1,Math.min(days.length-1,Math.floor(days.length*(1-testFraction))))];
 const test=rows.filter(r=>r.date>=day),first=Math.min(...test.map(r=>r.cutoff));
 const train=rows.filter(r=>r.date<day&&r.labelAt<first);
 if(train.length<minTrain||test.length<minTest)throw Error("教師データ不足: 学習 "+train.length+"／検証 "+test.length+"（最低 "+minTrain+"／"+minTest+"）");
 return {train,test,testStart:day,purged:rows.length-train.length-test.length};
}
export function standardizer(rows){
 return FEATURES.map((_,j)=>{
  const a=rows.flatMap(r=>r.horses.map(h=>h.x[j])).filter(finite);
  const mu=a.length?mean(a):0,sd=a.length?Math.sqrt(mean(a.map(x=>(x-mu)**2))):1;
  return {mean:mu,scale:sd>1e-9?sd:1,count:a.length};
 });
}
function design(row,stats){
 return row.horses.map(h=>({horse:h.horse,x:[...stats.map((s,j)=>finite(h.x[j])&&s.count?Math.max(-8,Math.min(8,(h.x[j]-s.mean)/s.scale)):0),...stats.map((s,j)=>s.count&&!finite(h.x[j])?1:0)]}));
}
const dot=(a,b)=>a.reduce((s,v,j)=>s+v*b[j],0);
export function lossGradient(rows,beta){
 const g=beta.map(()=>0);let loss=0;
 for(const row of rows){
  let pool=row.horses.map(h=>({...h,score:dot(h.x,beta)}));
  for(const n of row.top3){
   const hit=pool.find(h=>h.horse===n);if(!hit)throw Error("教師ラベル異常");
   const max=Math.max(...pool.map(h=>h.score)),exps=pool.map(h=>Math.exp(h.score-max)),z=exps.reduce((a,b)=>a+b,0);
   loss+=max+Math.log(z)-hit.score;
   for(let j=0;j<g.length;j++)g[j]+=pool.reduce((s,h,i)=>s+exps[i]/z*h.x[j],0)-hit.x[j];
   pool=pool.filter(h=>h.horse!==n);
  }
 }
 return {loss:loss/rows.length,gradient:g.map(x=>x/rows.length)};
}
export function trainModel(rows,{iterations=100,lambda=.05}={}){
 if(!rows.length||!Number.isInteger(iterations)||iterations<1||iterations>300||!finite(lambda)||lambda<=0)throw Error("学習設定異常");
 const stats=standardizer(rows),ds=rows.map(r=>({...r,horses:design(r,stats)}));
 let beta=Array(FEATURES.length*2).fill(0);
 const objective=b=>{const a=lossGradient(ds,b);return {loss:a.loss+lambda*dot(b,b)/2,gradient:a.gradient.map((v,j)=>v+lambda*b[j])}};
 const initial=objective(beta).loss;let cur=objective(beta),steps=0;
 for(let i=0;i<iterations;i++){
  const norm2=dot(cur.gradient,cur.gradient);if(norm2<1e-12)break;
  let rate=1,accepted=false;
  for(let k=0;k<30;k++,rate*=.5){
   const candidate=beta.map((v,j)=>v-rate*cur.gradient[j]),next=objective(candidate);
   if(finite(next.loss)&&next.loss<=cur.loss-1e-4*rate*norm2){beta=candidate;cur=next;steps++;accepted=true;break}
  }
  if(!accepted)break;
 }
 return {version:VERSION,features:FEATURES,stats,beta,lambda,steps,initialLoss:initial,finalLoss:cur.loss,trainCount:rows.length};
}
export function modelScores(row,model){
 return design(row,model.stats).map(h=>({horse:h.horse,score:dot(h.x,model.beta)}));
}
export function evaluateModel(rows,model){
 const ds=rows.map(r=>({...r,horses:design(r,model.stats)}));
 const nll=lossGradient(ds,model.beta).loss,uniform=lossGradient(ds,model.beta.map(()=>0)).loss;
 let brier=0;
 for(const row of ds){
  const scores=row.horses.map(h=>dot(h.x,model.beta)),m=Math.max(...scores),e=scores.map(s=>Math.exp(s-m)),z=e.reduce((a,b)=>a+b,0);
  brier+=row.horses.reduce((s,h,i)=>s+(e[i]/z-Number(h.horse===row.top3[0]))**2,0);
 }
 return {count:rows.length,top3Nll:nll,uniformTop3Nll:uniform,winnerBrier:brier/rows.length};
}
export function trainResearch(data,asOf=new Date().toISOString(),compare=null){
 const d=trainingExamples(data,asOf),s=splitChronological(d.rows),model=trainModel(s.train),evaluation=evaluateModel(s.test,model);
 return {status:"research_only",asOf,model,evaluation,comparison:compare?compare(s.test,model):null,split:{testStart:s.testStart,train:s.train.length,test:s.test.length,purged:s.purged},rejected:d.rejected.length,sourceIssues:d.sourceIssues.length,limitations:["検証用データで学習しない","市場オッズを特徴量に含めない","気象・馬場計測値との交互作用は未学習","実データでの有効性・校正未確認"]};
}
