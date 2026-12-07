import {vector,modelScores} from "./ability-learning.mjs";
import {validHistory} from "./model-history.mjs";
import {rankingDistribution,marketBaseline} from "./market-baseline.mjs";
import {predictionInputs,buildRaceIndex} from "./race-index.mjs";
export function learnedDistribution(race,asOf,history){
 const p=predictionInputs(race,asOf);
 const unavailable=reason=>({id:race.id,status:"unavailable",reason,cutoff:p.cutoff});
 if(!p.schedule||!p.entries)return unavailable("期限内の開催情報・出馬表が必要");
 const cutoff=Date.parse(p.cutoff),now=Date.parse(asOf);
 if(race.schedule.some(s=>s.ms<=now&&Date.parse(race.date+"T"+s.record.time+":00+09:00")-1800000<cutoff))return unavailable("以前の発走予定に基づく期限を超過");
 const model=history.filter(validHistory).filter(r=>Date.parse(r.savedAt)<=cutoff&&Date.parse(r.report.asOf)<=cutoff).sort((a,b)=>Date.parse(b.savedAt)-Date.parse(a.savedAt)||b.id.localeCompare(a.id))[0];
 if(!model)return unavailable("予測期限内に保存された学習モデルなし");
 try{
  const card=p.entries.record,entries=card.entries,active=entries.filter(e=>!e.withdrawn);
  if(active.length<3||active.length>18||new Set(entries.map(e=>e.number)).size!==entries.length||entries.some(e=>!Number.isInteger(e.number)||e.number<1||e.number>18||!e.horse))throw Error("出走馬情報異常");
  const horses=active.map(e=>({horse:e.number,x:vector(e,card)}));
  const scores=modelScores({horses},model.report.model),max=Math.max(...scores.map(s=>s.score));
  if(!scores.every(s=>Number.isFinite(s.score)))throw Error("学習スコア異常");
  const dist=rankingDistribution(scores.map(s=>({horse:s.horse,weight:Math.exp(s.score-max)})));
  const names=new Map(active.map(e=>[e.number,e.horse]));
  return {id:race.id,status:"research_only",asOf,cutoff:p.cutoff,modelId:model.id,modelSavedAt:model.savedAt,inputs:{schedule:p.schedule.key,entries:p.entries.key},horses:dist.horses.map(h=>({...h,name:names.get(h.horse)})),triples:dist.triples,mass:dist.mass,limitations:["未校正のモデル確率","同着をモデル化しない","学習済み特徴量のみ使用","実データでの精度未確認"]};
 }catch(e){return unavailable(e.message)}
}
export function distributionOverview(data,history,asOf=new Date().toISOString()){
 const index=buildRaceIndex(data);
 return {asOf,issues:index.issues,races:index.races.map(r=>{
  const learned=learnedDistribution(r,asOf,history),market=marketBaseline(r,asOf);
  const compact=d=>d.status==="research_only"?{status:d.status,cutoff:d.cutoff,modelId:d.modelId??null,inputs:d.inputs,horses:d.horses,combinationCount:d.triples.length,mass:d.mass}:d;
  return {id:r.id,learned:compact(learned),market:compact(market)};
 })};
}
