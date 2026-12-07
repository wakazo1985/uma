// Research candidate categories, not a guarantee of a hit or profit.
import {learnedDistribution} from "./learned-distribution.mjs";
import {marketBaseline} from "./market-baseline.mjs";
import {predictionInputs,buildRaceIndex} from "./race-index.mjs";
export const POLICY="probability-two-high-odds-one-v1";
export const LONG_ODDS=100;
const key=a=>a.join("-");
const validOdds=v=>typeof v==="number"&&Number.isFinite(v)&&v>=1;
export function selectCandidates(distribution,quotes=[],market=null,{longOdds=LONG_ODDS}={}){
 if(!Number.isFinite(longOdds)||longOdds<1)throw Error("大穴オッズ基準異常");
 const horses=new Map(distribution.horses.map(h=>[h.horse,h]));
 const allowed=new Set(distribution.triples.map(t=>key(t.order)));
 if(allowed.size!==distribution.triples.length||distribution.triples.length<3||!distribution.triples.every(t=>Array.isArray(t.order)&&t.order.length===3&&new Set(t.order).size===3&&t.order.every(n=>horses.has(n))&&Number.isFinite(t.probability)&&t.probability>0&&t.probability<=1)||Math.abs(distribution.triples.reduce((s,t)=>s+t.probability,0)-1)>1e-10)throw Error("着順確率分布異常");
 const odds=new Map();
 for(const q of quotes){
  if(!Array.isArray(q.order)||q.order.length!==3||!allowed.has(key(q.order))||!validOdds(q.odds)||odds.has(key(q.order)))throw Error("3連単オッズの組番・価格異常");
  odds.set(key(q.order),q.odds);
 }
 const marketMap=new Map((market?.triples||[]).map(t=>[key(t.order),t.probability]));
 const sorted=[...distribution.triples].sort((a,b)=>b.probability-a.probability||a.order[0]-b.order[0]||a.order[1]-b.order[1]||a.order[2]-b.order[2]);
 const describe=(t,category,reason)=>({category,order:t.order,probability:t.probability,observedOdds:odds.get(key(t.order))??null,marketProbability:marketMap.get(key(t.order))??null,reason,horseProbabilities:t.order.map((n,i)=>({horse:n,name:horses.get(n).name??null,position:i+1,positionProbability:horses.get(n)[["win","second","third"][i]]}))});
 const chosen=sorted.slice(0,2).map((t,i)=>describe(t,"higher_probability_"+(i+1),"モデルの組番確率が第"+(i+1)+"位。相対比較であり的中保証ではない。"));
 const excluded=new Set(chosen.map(t=>key(t.order)));
 const eligible=sorted.filter(t=>!excluded.has(key(t.order))&&odds.has(key(t.order))&&odds.get(key(t.order))>=longOdds);
 if(eligible.length)chosen.push(describe(eligible[0],"high_observed_odds","観測済み"+longOdds+"倍以上の未選定組番の中でモデル確率が最大。期待収益・的中率の保証ではない。"));
 return {policy:POLICY,longOdds,selected:chosen,coverage:{observed:odds.size,expected:allowed.size,complete:odds.size===allowed.size},longCandidateStatus:eligible.length?"selected_from_observed":odds.size?"no_eligible_observed_combination":"odds_missing",combinedModelProbability:chosen.reduce((s,t)=>s+t.probability,0),warnings:["未校正の確率","オッズは観測時点の参考値で確定払戻ではない","高オッズ候補は低確率である場合がある","部分取得時は大穴候補の探索範囲が限定される"]};
}
export function candidateReport(race,asOf,history){
 const p=predictionInputs(race,asOf),t=Date.parse(asOf),cutoff=Date.parse(p.cutoff);
 const reject=reason=>({id:race.id,status:"unavailable",reason,cutoff:p.cutoff});
 if(!p.schedule||!p.entries||!Number.isFinite(cutoff))return reject("期限内の開催情報・出馬表が必要");
 const deadline=Date.parse(race.date+"T"+p.schedule.record.time+":00+09:00")-1800000;
 if(race.schedule.some(s=>s.ms<=t&&Date.parse(race.date+"T"+s.record.time+":00+09:00")-1800000<cutoff))return reject("以前の発走予定に基づく期限を超過");
 const learned=learnedDistribution(race,asOf,history),market=marketBaseline(race,asOf);
 const basis=learned.status==="research_only"?learned:market.status==="research_only"?market:null;
 if(!basis)return reject("計算可能な学習モデル・市場基準モデルなし");
 try{
  const card=p.entries.record,active=card.entries.filter(e=>!e.withdrawn);
  if(new Set(card.entries.map(e=>e.number)).size!==card.entries.length||card.entries.some(e=>!Number.isInteger(e.number)||e.number<1||e.number>18||!e.horse)||active.length!==basis.horses.length)throw Error("出走馬情報異常");
  const names=new Map(active.map(e=>[e.number,e.horse]));
  const named={...basis,horses:basis.horses.map(h=>({...h,name:names.get(h.horse)}))};
  const selection=selectCandidates(named,p.tripleOdds?.record.triples||[],market.status==="research_only"?market:null);
  return {id:race.id,status:"research_only",phase:t>deadline?"retrospective_recalculation":"before_deadline",asOf,cutoff:p.cutoff,deadline:new Date(deadline).toISOString(),basis:basis===learned?"learned":"market_baseline",modelId:learned.modelId??null,inputs:{schedule:p.schedule.key,entries:p.entries.key,singleOdds:p.singleOdds?.key??null,tripleOdds:p.tripleOdds?.key??null,tripleOddsObservedAt:p.tripleOdds?.observedAt??null},...selection};
 }catch(e){return reject(e.message)}
}
export function candidatesOverview(data,history,asOf=new Date().toISOString()){
 const idx=buildRaceIndex(data);
 const today=new Date(Date.parse(asOf)+9*3600000).toISOString().slice(0,10);
 const start=new Date(today+"T00:00:00Z"),weekday=(start.getUTCDay()+6)%7;
 const limit=new Date(+start+(14-weekday)*86400000).toISOString().slice(0,10);
 return {asOf,policy:POLICY,issues:idx.issues,races:idx.races.filter(r=>r.date>=today&&r.date<limit).map(r=>candidateReport(r,asOf,history))};
}
