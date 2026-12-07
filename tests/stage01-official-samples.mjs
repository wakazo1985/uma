// Independent transcription of numerical facts from JRA official PDF (p.1)
// and official result HTML, inspected 2026-12-07.
// No PDF files, page markup, narrative or images redistributed.
import assert from "node:assert/strict";
const pdf="https://www.jra.go.jp/datafile/seiseki/report/2025/2025-5tokyo8.pdf";
const samples=[
 {race:1,html:"https://jra.jp/JRADB/accessS.html?CNAME=pw01sde1005202505080120251130%2F7F",
  pdfRows:[[1,522,86.8],[7,478,86.9],[3,446,86.9],[14,458,86.9],[8,498,87.3],[13,464,87.6],[5,460,88],[12,460,88.1],[11,480,88.1],[16,490,88.3],[15,508,88.3],[2,496,88.4],[10,450,88.7],[4,472,89],[9,442,89.1],[6,438,91.7]],
  htmlRows:[[1,522,86.8],[7,478,86.9],[3,446,86.9],[14,458,86.9],[8,498,87.3],[13,464,87.6],[5,460,88],[12,460,88.1],[11,480,88.1],[16,490,88.3],[15,508,88.3],[2,496,88.4],[10,450,88.7],[4,472,89],[9,442,89.1],[6,438,91.7]],pdfStart:"09:30",pdfCorrection:"09:31",htmlStart:"09:31"},
 {race:2,html:"https://jra.jp/JRADB/accessS.html?CNAME=pw01sde0105202505080220251130%2F55",
  pdfRows:[[13,434,94.7],[8,494,94.7],[3,514,95],[1,442,95.7],[12,480,95.8],[4,466,95.9],[11,446,96],[9,434,96.1],[2,470,96.1],[5,438,96.1],[10,426,96.4],[6,480,97.1],[7,448,97.3]],
  htmlRows:[[13,434,94.7],[8,494,94.7],[3,514,95],[1,442,95.7],[12,480,95.8],[4,466,95.9],[11,446,96],[9,434,96.1],[2,470,96.1],[5,438,96.1],[10,426,96.4],[6,480,97.1],[7,448,97.3]],pdfStart:"09:55",pdfCorrection:null,htmlStart:"09:55"}
];
let rows=0;
for(const s of samples){
 assert.deepEqual(s.pdfRows,s.htmlRows);
 assert.equal(new Set(s.pdfRows.map(r=>r[0])).size,s.pdfRows.length);
 assert.equal(s.pdfCorrection??s.pdfStart,s.htmlStart);
 rows+=s.pdfRows.length;
}
assert.equal(rows,29);
console.log(JSON.stringify({source:pdf,date:"2025-11-30",venue:"東京",races:samples.length,rows,numericFieldsPerRow:3,matchedNumericFields:rows*3,startTimeChecks:2,method:"manual_transcription_crosscheck",liveExtraction:false}));
