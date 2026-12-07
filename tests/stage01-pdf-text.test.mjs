import assert from "node:assert/strict";
import {parseOfficialPdfText} from "../src/official-pdf-text.mjs";
// Actual numeric fragments with nonnumeric columns replaced by placeholders; not a full PDF.
const input="3008511月30日 晴良 （2025年5東京） 第8日 第1競走\n発走 9時30分\n1 1 試験馬 牡2鹿 56 牧場 522＋21：26．8\n4 7 試験馬 牡2鹿 56 牧場 478＋61：26．9\n2 3 試験馬 牡2鹿 56 牧場 446－6 〃\n714 試験馬 牡2鹿 56 牧場 458＋4 〃\n4 8 試験馬 牡2鹿 56 牧場 498＋61：27．3\n713 試験馬 牡2鹿 56 牧場 464＋141：27．6\n3 5 試験馬 牡2鹿 56 \n53 ▲騎手\n牧場 460＋21：28．0\n612 試験馬 牡2鹿 56 牧場 B460＋41：28．1\n611 試験馬 牡2鹿 56 牧場 480＋10 〃\n816 試験馬 牡2鹿 56 牧場 490＋61：28．3\n815 \n 試験馬 牡2鹿 56 牧場 508－4 〃\n1 2 試験馬 牡2鹿 56 牧場 496＋81：28．4\n510 試験馬 牡2鹿 56 牧場 450＋41：28．7\n2 4 試験馬 牡2鹿 56 牧場 472－21：29．0\n5 9 試験馬 牡2鹿 56 牧場 442－21：29．1\n3 6 試験馬 牡2鹿 56 牧場 438＋141：31．7\n（16頭）\n発走時刻を9時31分に変更。\n3008611月30日 晴良 （2025年5東京） 第8日 第2競走\n発走 9時55分\n813 試験馬 牡2鹿 56 牧場 434－41：34．7\n6 8 試験馬 牡2鹿 56 牧場 494＋12 〃\n3 3 試験馬 牡2鹿 56 牧場 514－41：35．0\n1 1 試験馬 牡2鹿 56 牧場 442＋61：35．7\n812 試験馬 牡2鹿 56 牧場 480－41：35．8\n4 4 試験馬 牡2鹿 56 牧場 466－21：35．9\n711 試験馬 牡2鹿 56 \n53 ▲騎手\n牧場 446＋21：36．0\n6 9 試験馬 牡2鹿 56 牧場 B434＋21：36．1\n2 2 試験馬 牡2鹿 56 牧場 470＋2 〃\n4 5 試験馬 牡2鹿 56 牧場 438＋2 〃\n710 \n 試験馬 牡2鹿 56 牧場 426－21：36．4\n5 6 試験馬 牡2鹿 56 牧場 B480±01：37．1\n5 7 試験馬 牡2鹿 56 牧場 448－61：37．3\n（13頭）\n\n";
const expected=[[[1,522,86.8],[7,478,86.9],[3,446,86.9],[14,458,86.9],[8,498,87.3],[13,464,87.6],[5,460,88],[12,460,88.1],[11,480,88.1],[16,490,88.3],[15,508,88.3],[2,496,88.4],[10,450,88.7],[4,472,89],[9,442,89.1],[6,438,91.7]],[[13,434,94.7],[8,494,94.7],[3,514,95],[1,442,95.7],[12,480,95.8],[4,466,95.9],[11,446,96],[9,434,96.1],[2,470,96.1],[5,438,96.1],[10,426,96.4],[6,480,97.1],[7,448,97.3]]];
const r=parseOfficialPdfText(input);
assert.equal(r.issues.length,0);
assert.deepEqual(r.races.map(x=>x.rows.map(h=>[h.horse,h.bodyWeight,h.seconds])),expected);
assert.equal(r.races[0].actualStart,"09:31");
assert.equal(r.races[1].actualStart,"09:55");
assert.equal(r.races[0].rows[2].timeRepeated,true);
assert.equal(r.races[0].rows[0].weightChange,2);
assert.equal(parseOfficialPdfText(input.replace("522＋21：26．8","不明")).issues.length,1);
assert.equal(parseOfficialPdfText(input.replace("（16頭）","（17頭）")).issues.length,1);
console.log("Numeric fragments: 29 rows / 87 values matched; not binary extraction");
