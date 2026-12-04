import assert from "node:assert/strict";
import {raceId,buildRaceIndex,predictionInputs,raceOverview} from "../extension/race-index.mjs";
const race={date:"2026-12-05",venue:"中山",race:11},source="https://www.jra.go.jp/JRADB/accessD.html";
const rec=(observedAt,extra)=>({source,observedAt,...race,...extra});
const data={
 "schedule:a":rec("2026-12-04T10:00:00Z",{races:[{...race,time:"15:30"}]}),
 "entries:a":rec("2026-12-05T05:00:00Z",{entries:[{number:1,currentWeight:480}]}),
 "entries:b":rec("2026-12-05T06:05:00Z",{entries:[{number:1,currentWeight:999}]}),
 "odds:a":rec("2026-12-05T05:50:00Z",{singles:[{horse:1,winOdds:2}],triples:[]}),
 "odds:b":rec("2026-12-05T06:01:00Z",{singles:[{horse:1,winOdds:3}],triples:[]}),
 "odds:c":rec("2026-12-05T05:55:00Z",{singles:[],triples:[{order:[1,2,3],odds:10}]}),
 "result:a":rec("2026-12-05T07:00:00Z",{entries:[{horse:1,rank:1}]}),
 "odds:bad":rec("invalid",{singles:[{}],triples:[]}),
 "result-index:unused":{}
};
const idx=buildRaceIndex(data);assert.equal(idx.races.length,1);assert.equal(idx.issues.length,1);
const p=predictionInputs(idx.races[0],"2026-12-05T09:00:00Z");
assert.equal(p.cutoff,"2026-12-05T06:00:00.000Z");
assert.equal(p.entries.key,"entries:a");assert.equal(p.singleOdds.key,"odds:a");assert.equal(p.tripleOdds.key,"odds:c");
assert(!Object.hasOwn(p,"result"));assert.equal(p.ready,false);
const early=predictionInputs(idx.races[0],"2026-12-05T05:30:00Z");assert.equal(early.singleOdds,null);
assert.throws(()=>raceId({...race,date:"2026-02-30"}));assert.throws(()=>raceId({...race,race:13}));
const changed=buildRaceIndex({...data,"schedule:b":rec("2026-12-05T06:20:00Z",{races:[{...race,time:"15:40"}]})});
assert.equal(predictionInputs(changed.races[0],"2026-12-05T09:00:00Z").reason,"予測期限後の開催情報変更");
assert.equal(raceOverview(data,Date.parse("2026-12-05T09:00:00Z")).races[0].counts.odds,3);
assert.equal(predictionInputs(buildRaceIndex({"entries:a":data["entries:a"]}).races[0],"2026-12-05T09:00:00Z").reason,"発走時刻未取得");
console.log("Race index, time cutoff, result exclusion and missing schedule checks passed");
