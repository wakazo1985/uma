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
  return {url:location.href,observedAt:new Date().toISOString(),heading:h1?withAlt(h1):document.title,tables};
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
    entries.push({frame:+f[1],number:+n,horse,jockey:jockey||null,sex:age?.[1]||null,age:age?+age[2]:null,assignedWeight:weight?+weight[1]:null,withdrawn:/取消|除外/.test(hinfo),currentWeight:null,winOdds:null,previous:(r.previous||[]).map(norm).filter(Boolean)});
  }
  entries.sort((a,b)=>a.number-b.number);
  if(entries.some((e,i)=>e.number!==i+1))throw Error("馬番欠損");
  return {source:snapshot.url,observedAt:snapshot.observedAt,date,venue:m[4],race:+m[5],entries,status:"observed_card",missing:["currentWeight","winOdds"]};
}
export async function saveEntries(snapshot,storage){
  const record=parseEntries(snapshot);
  const key=["entries",record.date,record.venue,record.race,record.observedAt].join(":");
  await storage.set({[key]:record});
  return {key,record};
}
