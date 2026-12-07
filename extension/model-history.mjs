import {FEATURES,VERSION,evaluateModel} from "./ability-learning.mjs";
import {equalStoredValue} from "./odds-refresh.mjs";
export const PREFIX="uma-model-history:";
const finite=v=>typeof v==="number"&&Number.isFinite(v);
export function validModel(model){
 return model?.version===VERSION&&Array.isArray(model.features)&&model.features.length===FEATURES.length&&model.features.every((v,i)=>v===FEATURES[i])&&Array.isArray(model.beta)&&model.beta.length===FEATURES.length*2&&model.beta.every(finite)&&Array.isArray(model.stats)&&model.stats.length===FEATURES.length&&model.stats.every(s=>s&&finite(s.mean)&&finite(s.scale)&&s.scale>0&&Number.isInteger(s.count)&&s.count>=0)&&Number.isInteger(model.trainCount)&&model.trainCount>0;
}
export function validHistory(r){
 return r?.schema==="uma-model-history-v1"&&typeof r.id==="string"&&r.id.length>0&&finite(Date.parse(r.savedAt))&&finite(Date.parse(r.report?.asOf))&&Date.parse(r.report.asOf)<=Date.parse(r.savedAt)&&validModel(r.report.model)&&r.report.status==="research_only";
}
export function compareModels(test,candidate,prior,minCount=10){
 if(!validModel(candidate))throw Error("学習モデル形式異常");
 if(!validHistory(prior))return {status:"unavailable",reason:"比較可能な保存済みモデルなし"};
 const boundary=Math.max(Date.parse(prior.savedAt),Date.parse(prior.report.asOf));
 // A previous model must already have been saved before every comparison race.
 // Both models are scored on exactly the same untouched current holdout rows.
 const common=test.filter(r=>finite(r.cutoff)&&r.cutoff>boundary);
 if(common.length<minCount)return {status:"insufficient",previousId:prior.id,count:common.length,minCount,reason:"前回保存後の共通検証レース不足"};
 const current=evaluateModel(common,candidate),previous=evaluateModel(common,prior.report.model);
 return {status:"compared",previousId:prior.id,count:common.length,previous,current,deltaTop3Nll:current.top3Nll-previous.top3Nll,deltaWinnerBrier:current.winnerBrier-previous.winnerBrier,decision:"research_only_no_automatic_promotion"};
}
export async function listModels(storage){
 const all=await storage.get(null);
 return Object.entries(all).filter(([k,r])=>k.startsWith(PREFIX)&&validHistory(r)&&k===PREFIX+r.id).map(([,r])=>r).sort((a,b)=>Date.parse(b.savedAt)-Date.parse(a.savedAt)||b.id.localeCompare(a.id));
}
export async function saveModel(storage,report,now=()=>new Date().toISOString(),id=()=>crypto.randomUUID()){
 const record={schema:"uma-model-history-v1",id:id(),savedAt:now(),report};
 if(!validHistory(record))throw Error("学習結果の保存形式異常");
 const key=PREFIX+record.id;
 if((await storage.get(key))[key]!==undefined)throw Error("モデル履歴ID重複");
 await storage.set({[key]:record});
 if(!equalStoredValue((await storage.get(key))[key],record))throw Error("モデル履歴の読み戻し不一致");
 return record;
}
