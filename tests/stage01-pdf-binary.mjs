import assert from "node:assert/strict";
import fs from "node:fs";
import {parseOfficialPdfText} from "../src/official-pdf-text.mjs";
const text=fs.readFileSync(process.argv[2],"utf8");
const reference=fs.readFileSync(new URL("./stage01-official-samples.mjs",import.meta.url),"utf8");
const expected=[...reference.matchAll(/htmlRows:(\[\[[^\n]+?\]\]),pdfStart/g)].map(m=>JSON.parse(m[1]));
assert.equal(expected.length,2);
const report=parseOfficialPdfText(text);
console.log("PDF_EXTRACTION",JSON.stringify({parsed:report.races.map(r=>({race:r.race,rows:r.rows.length,actualStart:r.actualStart})),issues:report.issues}));
for(let i=0;i<2;i++){
 const r=report.races.find(r=>r.race===i+1&&r.date==="2025-11-30"&&r.venue==="東京");
 assert(r,"Missing race "+(i+1));
 assert.deepEqual(r.rows.map(h=>[h.horse,h.bodyWeight,h.seconds]),expected[i]);
 assert.equal(r.actualStart,["09:31","09:55"][i]);
}
console.log("Binary PDF: first two races matched 29 rows / 87 values; two start times matched");
assert.equal(report.issues.length,0,"Remaining unsupported race formats");
assert.deepEqual(report.races.map(r=>r.race).sort((a,b)=>a-b),Array.from({length:12},(_,i)=>i+1));
console.log("All 12 race headers parsed; independent numeric crosscheck limited to first two races");
