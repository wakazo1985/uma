// Research baseline: Harville (1973), Plackett–Luce sequential choice.
// https://doi.org/10.1080/01621459.1973.10482425
// https://doi.org/10.1007/s00180-020-00959-3
import {buildRaceIndex,predictionInputs} from "./race-index.mjs";
export const MODEL="harville-market-baseline-v1";
const validHorse=n=>Number.isInteger(n)&&n>=1&&n<=18;
const sum=a=>a.reduce((s,x)=>s+x,0);
export function rankingDistribution(weights){
 if(!Array.isArray(weights)||weights.length<3||weights.length>18)throw Error("3〜18頭の重みが必要");
 const seen=new Set();
 for(const w of weights){
  if(!validHorse(w.horse)||seen.has(w.horse)||!Number.isFinite(w.weight)||w.weight<=0)throw Error("馬番・重み異常");
  seen.add(w.horse);
 }
 // Scale first to avoid overflow. Reject underflow instead of inventing values.
 const max=Math.max(...weights.map(w=>w.weight)),a=weights.map(w=>({horse:w.horse,weight:w.weight/max}));
 if(a.some(w=>w.weight<=0))throw Error("重みの数値範囲異常");
 const total=sum(a.map(w=>w.weight)),horses=a.map(w=>({horse:w.horse,win:w.weight/total,second:0,third:0}));
 const byHorse=new Map(horses.map(h=>[h.horse,h]));
 const triples=[];
 for(const i of a){
  const remaining=a.filter(w=>w.horse!==i.horse),s2=sum(remaining.map(w=>w.weight));
  for(const j of remaining){
   const rest=remaining.filter(w=>w.horse!==j.horse),s3=sum(rest.map(w=>w.weight));
   const p2=i.weight/total*(j.weight/s2);
   byHorse.get(j.horse).second+=p2;
   for(const k of rest){
    const probability=p2*(k.weight/s3);
    if(!Number.isFinite(probability)||probability<=0)throw Error("着順確率の数値範囲異常");
    triples.push({order:[i.horse,j.horse,k.horse],probability});
    byHorse.get(k.horse).third+=probability;
   }
  }
 }
 const mass=sum(triples.map(t=>t.probability)),expected=a.length*(a.length-1)*(a.length-2);
 if(triples.length!==expected||Math.abs(mass-1)>1e-10)throw Error("確率分布の正規化異常");
 for(const h of horses)h.top3=h.win+h.second+h.third;
 for(const key of ["win","second","third"])if(Math.abs(sum(horses.map(h=>h[key]))-1)>1e-10)throw Error("周辺確率異常");
 return {horses,triples,mass};
}
export function marketWeights(numbers,quotes){
 if(!Array.isArray(numbers)||!Array.isArray(quotes)||new Set(numbers).size!==numbers.length||numbers.some(n=>!validHorse(n)))throw Error("出走馬集合異常");
 const active=new Set(numbers),map=new Map();
 for(const q of quotes){
  if(!validHorse(q.horse)||map.has(q.horse))throw Error("オッズ馬番異常");
  map.set(q.horse,q.winOdds);
  if(!active.has(q.horse)&&q.winOdds!=null)throw Error("出走馬以外のオッズが混入");
 }
 return numbers.map(horse=>{
  const odds=map.get(horse);
  if(!Number.isFinite(odds)||odds<1)throw Error("単勝オッズ不足・異常: "+horse);
  return {horse,weight:1/odds};
 });
}
export function marketBaseline(race,asOf){
 const p=predictionInputs(race,asOf);
 const abstain=reason=>({id:race.id,model:MODEL,status:"unavailable",reason,cutoff:p.cutoff});
 if(!p.schedule||!p.entries||!p.singleOdds)return abstain("期限内の開催情報・出馬表・単勝オッズが必要");
 try{
  const card=p.entries.record.entries,nums=card.filter(e=>!e.withdrawn).map(e=>e.number);
  const distribution=rankingDistribution(marketWeights(nums,p.singleOdds.record.singles));
  return {id:race.id,model:MODEL,status:"research_only",cutoff:p.cutoff,asOf,inputs:{schedule:p.schedule.key,entries:p.entries.key,odds:p.singleOdds.key,oddsObservedAt:p.singleOdds.observedAt},assumptions:["単勝オッズ逆数の正規化","残存馬の相対重み一定","同着をモデル化しない","市場由来の比較基準・未校正"],...distribution};
 }catch(e){return abstain(e.message)}
}
export function baselineOverview(data,asOf=new Date().toISOString()){
 const idx=buildRaceIndex(data);
 return {asOf,model:MODEL,issues:idx.issues,races:idx.races.map(r=>{
  const b=marketBaseline(r,asOf);
  if(b.status!=="research_only")return b;
  // Compact diagnostic: no betting suggestions or claimed calibrated accuracy.
  return {id:b.id,model:b.model,status:b.status,cutoff:b.cutoff,inputs:b.inputs,assumptions:b.assumptions,horseCount:b.horses.length,combinationCount:b.triples.length,mass:b.mass};
 })};
}
