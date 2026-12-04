import {buildRaceIndex,predictionInputs} from "./race-index.mjs";
const validNumber=n=>Number.isInteger(n)&&n>=1&&n<=18;
const validOdds=n=>typeof n==="number"&&Number.isFinite(n)&&n>=1;
export function auditRace(r,asOf){
 const p=predictionInputs(r,asOf),issues=[];
 const add=(severity,code,detail)=>issues.push({severity,code,detail});
 const card=p.entries?.record,active=new Set(),all=new Map();
 if(!p.schedule)add("block","schedule_missing",p.reason);
 if(!card)add("block","card_missing","予測期限内の出馬表がありません");
 for(const e of card?.entries||[]){
  if(!validNumber(e.number)||all.has(e.number)){add("block","horse_number_invalid",String(e.number));continue}
  all.set(e.number,e);
  if(!e.horse)add("block","horse_name_missing",String(e.number));
  if(e.withdrawn)continue;
  active.add(e.number);
  if(e.currentWeight==null)add("missing","weight_missing",String(e.number));
  else if(!Number.isFinite(e.currentWeight)||e.currentWeight<200||e.currentWeight>800)add("block","weight_invalid",String(e.number));
  if(e.assignedWeight==null)add("missing","assigned_weight_missing",String(e.number));
  else if(!Number.isFinite(e.assignedWeight)||e.assignedWeight<=0)add("block","assigned_weight_invalid",String(e.number));
 }
 if(card&&active.size<3)add("block","field_too_small","有効な出走馬が3頭未満");
 const odds=p.singleOdds?.record,seen=new Set();
 for(const o of odds?.singles||[]){
  if(!validNumber(o.horse)||seen.has(o.horse)||card&&!all.has(o.horse)){add("block","odds_horse_invalid",String(o.horse));continue}
  seen.add(o.horse);
  if(o.winOdds!=null&&!validOdds(o.winOdds))add("block","win_odds_invalid",String(o.horse));
  if(o.placeLow!=null||o.placeHigh!=null){
   if(!validOdds(o.placeLow)||!validOdds(o.placeHigh)||o.placeLow>o.placeHigh)add("block","place_odds_invalid",String(o.horse));
  }
 }
 for(const n of active){const o=odds?.singles.find(x=>x.horse===n);if(!validOdds(o?.winOdds))add("missing","win_odds_missing",String(n))}
 const triples=p.tripleOdds?.record?.triples||[],combinations=new Set();
 for(const t of triples){
  if(!Array.isArray(t.order)||t.order.length!==3||new Set(t.order).size!==3||t.order.some(n=>!validNumber(n)||card&&!active.has(n))||!validOdds(t.odds)){add("block","triple_invalid",JSON.stringify(t.order));continue}
  const key=t.order.join("-");
  if(combinations.has(key))add("block","triple_duplicate",key);
  combinations.add(key);
 }
 const expected=active.size>=3?active.size*(active.size-1)*(active.size-2):0;
 if(expected&&combinations.size<expected)add("missing","triple_incomplete",combinations.size+"/"+expected);
 // Results are isolated from prediction quality; only compare for retrospective audit.
 const result=r.result.filter(v=>v.ms<=Date.parse(asOf)).at(-1)?.record;
 const retrospective=[];
 if(card&&result){
  const seenResult=new Set();
  for(const e of result.entries){
   if(seenResult.has(e.horse)||!all.has(e.horse)||all.get(e.horse).horse!==e.name)retrospective.push({code:"result_identity_mismatch",horse:e.horse});
   seenResult.add(e.horse);
  }
  for(const n of all.keys())if(!seenResult.has(n))retrospective.push({code:"result_horse_missing",horse:n});
 }
 return {id:r.id,cutoff:p.cutoff,activeHorses:active.size,tripleObserved:combinations.size,tripleExpected:expected,issues,retrospective,eligible:false,status:issues.some(x=>x.severity==="block")?"blocked":issues.length?"incomplete":"candidate_unverified"};
}
export function auditDataset(data,asOf=new Date().toISOString()){
 const idx=buildRaceIndex(data),races=idx.races.map(r=>auditRace(r,asOf));
 return {asOf,recordsRejected:idx.issues,races,counts:{races:races.length,blocked:races.filter(r=>r.status==="blocked").length,incomplete:races.filter(r=>r.status==="incomplete").length,candidateUnverified:races.filter(r=>r.status==="candidate_unverified").length}};
}
