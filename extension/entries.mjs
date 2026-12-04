import {parseGoing} from "./going-features.mjs";
import {parseCourse} from "./past-performance.mjs";
// JRA race card parser. Missing current weight and odds remain null.
const norm=s=>String(s??"").normalize("NFKC").replace(/\s+/g," ").trim();
const venues="札幌|函館|福島|新潟|東京|中山|中京|京都|阪神|小倉";
export function captureEntriesDocument(){
  const text=e=>e?.innerText||"";
  const withAlt=e=>{const clone=e.cloneNode(true);for(const img of clone.querySelectorAll("img"))img.replaceWith(document.createTextNode(" "+(img.alt||"")+" "));return clone.textContent};
  const tables=[];
  for(const t of document.querySelectorAll("table")){
    const headers=[...t.querySelectorAll("th")].map(th=>text(th)).join(" ");
    if(!headers.includes("馬番")||!headers.includes("騎手名")||!headers.includes("馬名"))continue;
    const rows=[];let remaining=0,frameText="";
    for(const r of t.rows){
      const cells=[...r.cells];if(cells.some(c=>c.tagName==="TH"))continue;
      if(remaining>0){remaining--;}else{
        const c=cells.shift();if(!c)continue;
        frameText=withAlt(c);remaining=Math.max(0,c.rowSpan-1);
      }
      if(cells.length<3)continue;
      const horseCell=cells[1],jockeyCell=cells[2];
      rows.push({frame:frameText,number:text(cells[0]),horse:text(horseCell.querySelector("a")),horseInfo:text(horseCell),jockey:text(jockeyCell.querySelector("a")),jockeyInfo:text(jockeyCell),previous:cells.slice(3,7).map(text)});
    }
    tables.push(rows);
  }
  const h1=document.querySelector("h1");
  const courseTexts=[...new Set((document.body.innerText||"").normalize("NFKC").match(/コース\s*:\s*[\d,]+\s*メートル\s*\([^)]*\)/g)||[])];
  const courseText=courseTexts.length===1?courseTexts[0]:null;
  // Only the current race header, not historical rows or site-wide navigation.
  const firstTable=[...document.querySelectorAll("table")].find(t=>[...t.querySelectorAll("th")].some(c=>(c.innerText||"").includes("馬番")));
  const goingText=firstTable?[...document.querySelectorAll("div,dl,p,ul")].filter(e=>e.children.length<=12&&!e.querySelector("table")&&(e.compareDocumentPosition(firstTable)&Node.DOCUMENT_POSITION_FOLLOWING)).map(e=>(e.innerText||"").trim()).filter(t=>t.length<=100&&t.includes("天候")&&/(芝|ダート)/.test(t)).join(" "):"";
  return {url:location.href,observedAt:new Date().toISOString(),heading:h1?withAlt(h1):document.title,tables,courseText,goingText};
}
// Interpret only the horse's own information cell, never previous race cells.
// Published forms: 11.9(6番人気) 518kg(初出走), 179.8(11番人気) 418kg(-2).
export function parseCurrentHorseFields(horse,horseInfo){
  const name=norm(horse), info=norm(horseInfo);
  const empty={currentWeight:null,weightChange:null,weightNote:null,winOdds:null,popularity:null};
  if(!name||!info.startsWith(name))return empty;
  let rest=info.slice(name.length).trim();
  const odds=rest.match(/^(\d+(?:\.\d+)?)\s*\(\s*(\d{1,2})番人気\s*\)/);
  if(odds){
    const price=Number(odds[1]),rank=Number(odds[2]);
    if(Number.isFinite(price)&&price>=1&&rank>=1&&rank<=18){empty.winOdds=price;empty.popularity=rank;}
    rest=rest.slice(odds[0].length).trim();
  }else{
    // Missing odds must not prevent extraction of a published current weight.
    rest=rest.replace(/^(?:未発売|発売前|未発表|取消|除外|[-–—ー]+)\s*/,"");
  }
  const body=rest.match(/^(\d{3})\s*kg\s*(?:\(\s*([+-]?\d{1,3}|初出走|前計不|計量不能)\s*\))?/i);
  if(body&&+body[1]>=200&&+body[1]<=800){
    empty.currentWeight=+body[1];
    if(body[2]&&/^[+-]?\d+$/.test(body[2]))empty.weightChange=Number(body[2]);
    else if(body[2])empty.weightNote=body[2];
  }
  return empty;
}
export function parseEntries(snapshot){
  const url=new URL(snapshot.url);
  if(url.protocol!=="https:"||!["www.jra.go.jp","jra.go.jp","www.jra.jp","jra.jp"].includes(url.hostname)||url.port||url.username||url.password||url.pathname!=="/JRADB/accessD.html")throw Error("公式出馬表ではありません");
  if(!Number.isFinite(Date.parse(snapshot.observedAt)))throw Error("参照日時異常");
  const title=norm(snapshot.heading),m=title.match(new RegExp("出馬表\\s*(\\d{4})年\\s*(\\d{1,2})月\\s*(\\d{1,2})日.*?\\d+回\\s*("+venues+")\\s*\\d+日\\s*(\\d{1,2})レース"));
  if(!m||+m[5]<1||+m[5]>12)throw Error("対象レース特定不可");
  const date=m[1]+"-"+m[2].padStart(2,"0")+"-"+m[3].padStart(2,"0");
  const d=new Date(date+"T00:00:00Z");if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==date)throw Error("日付異常");
  if(snapshot.tables.length!==1||!snapshot.tables[0].length)throw Error("出馬表テーブルを特定できません");
  const entries=[],seen=new Set();
  for(const r of snapshot.tables[0]){
    const f=norm(r.frame).match(/^(?:枠\s*)?([1-8])(?:白|黒|赤|青|黄|緑|橙|桃)?$/),n=norm(r.number),horse=norm(r.horse),jockey=norm(r.jockey),info=norm(r.jockeyInfo),hinfo=norm(r.horseInfo);
    if(!f||!/^\d{1,2}$/.test(n)||+n<1||+n>18||!horse||seen.has(+n))throw Error("枠番・馬番・馬名を特定できません");
    seen.add(+n);
    const age=info.match(/(牡|牝|せん|セン)(\d{1,2})\s*\//),weight=info.match(/(\d{2}(?:\.\d+)?)\s*kg/i);
    const current=parseCurrentHorseFields(horse,hinfo);
    entries.push({frame:+f[1],number:+n,horse,jockey:jockey||null,sex:age?.[1]||null,age:age?+age[2]:null,assignedWeight:weight?+weight[1]:null,withdrawn:/取消|除外/.test(hinfo),...current,previous:(r.previous||[]).map(norm).filter(Boolean)});
  }
  entries.sort((a,b)=>a.number-b.number);
  if(entries.some((e,i)=>e.number!==i+1))throw Error("馬番欠損");
  return {source:snapshot.url,observedAt:snapshot.observedAt,date,venue:m[4],race:+m[5],course:parseCourse(snapshot.courseText),going:parseGoing(snapshot.goingText,parseCourse(snapshot.courseText)?.surface),entries,status:"observed_card",missing:["currentWeight","winOdds"].filter(k=>entries.some(e=>!e.withdrawn&&e[k]===null)),oddsTiming:"observed_page_not_guaranteed_live"};
}
export async function saveEntries(snapshot,storage){
  const record=parseEntries(snapshot);
  const key=["entries",record.date,record.venue,record.race,record.observedAt,crypto.randomUUID()].join(":");
  await storage.set({[key]:record});
  return {key,record};
}
