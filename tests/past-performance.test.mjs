import assert from "node:assert/strict";
import {parseCourse,parsePastRace,horseFeatures} from "../extension/past-performance.mjs";
const date="2026-12-05",obs="2026-12-04T05:00:00Z";
const raw="2026年11月7日 東京 未勝利 5着 16頭14番7番人気 テスト騎手 56.0 kg 1400芝 1:23.1 良 476 kg 4 3 3F 34.8 テスト馬(0.6)";
const r=parsePastRace(raw,date,obs);assert.equal(r.status,"parsed");assert.equal(r.seconds,83.1);assert.equal(r.bodyWeight,476);assert.equal(r.last3f,34.8);assert.equal(r.rank,5);assert.equal(r.field,16);
const open=parsePastRace(raw.replace("良 476","良 74 476"),date,obs);assert.equal(open.bodyWeight,476);
assert.equal(parsePastRace(raw.replace("11月7日","12月5日"),date,obs).status,"invalid_date");
assert.equal(parsePastRace(raw.replace("11月7日","12月4日"),date,obs).status,"invalid_date");
assert.equal(parsePastRace(raw.replace("5着","17着"),date,obs).status,"invalid_value");
assert.equal(parsePastRace("競走中止",date,obs).status,"unsupported");
assert.deepEqual(parseCourse("コース：1,400メートル（芝・左）"),{distance:1400,surface:"芝",direction:"左"});
const e=horseFeatures({number:1,previous:[raw,raw,"未対応"]},{date,observedAt:obs,venue:"東京",course:parseCourse("コース：1,400メートル（芝・左）")});
assert.equal(e.features.previousCount,1);assert.equal(e.features.duplicateDateCount,1);assert.equal(e.features.unparsedCount,1);assert.equal(e.features.matchedCourseCount,1);assert.equal(e.features.daysSincePrevious,28);
assert.equal(horseFeatures({number:2,previous:[]},{date,observedAt:obs}).features.meanFinishPercentile,null);
console.log("Past performance: JRA-format fields, temporal guards, missing values, matched distance and speed checks passed");

for(const rating of ["74","104","74   "]) {
 const row=parsePastRace(raw.replace("良 476","良 "+rating+" 476"),date,obs);
 assert.equal(row.bodyWeight,476);
 assert.equal(row.last3f,34.8);
}
const absent=parsePastRace(raw.replace("476 kg",""),date,obs);
assert.equal(absent.bodyWeight,null);
assert.equal(absent.last3f,34.8);
console.log("Rating separator regression and genuinely absent body weight passed");
