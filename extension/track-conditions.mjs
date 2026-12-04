import {isOfficial} from "./source.mjs";
const norm=s=>String(s??"").normalize("NFKC").replace(/\s+/g," ").trim();
const venues="札幌|函館|福島|新潟|東京|中山|中京|京都|阪神|小倉";
export function isTrackPage(url){return isOfficial(url)&&/^\/keiba\/baba\/(?:index[0-9]*\.html)?$/.test(new URL(url).pathname)}
export function captureTrackDocument(){
 const headings=[...document.querySelectorAll("h2,h3,h4")];
 const section=label=>{
  const h=headings.find(e=>e.tagName==="H3"&&e.innerText.trim().startsWith(label));if(!h)return null;
  const text=[],selects=[],tables=[];
  const collect=e=>{
   text.push(e.innerText||"");
   for(const s of [e,...e.querySelectorAll("select")].filter(x=>x.tagName==="SELECT"))selects.push(s.selectedOptions[0]?.textContent||"");
   for(const t of [e,...e.querySelectorAll("table")].filter(x=>x.tagName==="TABLE"))tables.push([...t.rows].map(r=>[...r.cells].map(c=>c.innerText)));
  };
  let node=h;
  for(let depth=0;node&&depth<4;depth++,node=node.parentElement){
   for(let e=node.nextElementSibling;e;e=e.nextElementSibling){
    if(e.matches("h2,h3")||e.querySelector("h2,h3"))return {text:text.join("\n"),selects,tables};
    collect(e);
   }
   if(text.length)return {text:text.join("\n"),selects,tables};
  }
  return {text:text.join("\n"),selects,tables};
 };
 return {url:location.href,observedAt:new Date().toISOString(),heading:headings.find(e=>/第\d+回.*競馬第\d+日/.test(e.innerText.normalize("NFKC")))?.innerText||"",state:section("馬場状態"),cushion:section("芝のクッション値"),moisture:section("含水率")};
}
const unique=a=>{const s=[...new Set(a)];return s.length===1?s[0]:null};
const numeric=(s,min,max)=>{s=norm(s).replace(/%$/,"").trim();return /^\d+(?:\.\d+)?$/.test(s)&&+s>=min&&+s<=max?+s:null};
function measuredAt(section,date,observedAt){
 const times=(section?.selects||[]).map(norm).map(s=>s.match(/^(?:(\d{1,2})月(\d{1,2})日(?:\s*\([^)]*\))?\s*)?(\d{1,2})(?:時|:)(\d{2})(?:分)?$/)).filter(Boolean);
 const parsed=times.filter(m=>+m[3]<24&&+m[4]<60&&(!m[1]||(+m[1]===+date.slice(5,7)&&+m[2]===+date.slice(8,10)))).map(m=>date+"T"+m[3].padStart(2,"0")+":"+m[4]+":00+09:00");
 const t=unique(parsed);return t&&Date.parse(t)<=Date.parse(observedAt)?new Date(t).toISOString():null;
}
export function parseTrack(s){
 if(!isTrackPage(s.url)||!Number.isFinite(Date.parse(s.observedAt)))throw Error("馬場情報の出典・取得時刻異常");
 const m=norm(s.heading).match(new RegExp("第\\s*\\d+回\\s*("+venues+")競馬第\\s*\\d+日(前日)?\\s*\\(\\s*(\\d{4})年\\s*(\\d{1,2})月\\s*(\\d{1,2})日"));
 if(!m)throw Error("競馬場・測定日特定不可");
 const date=m[3]+"-"+m[4].padStart(2,"0")+"-"+m[5].padStart(2,"0"),d=new Date(date+"T00:00:00Z");
 if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==date||date>new Date(Date.parse(s.observedAt)+9*3600000).toISOString().slice(0,10))throw Error("測定日異常");
 const state=norm(s.state?.text);
 const going=label=>unique([...state.matchAll(new RegExp("(?:^|\\s)"+label+"\\s*[:：]?\\s*(稍重|不良|良|重)(?=\\s|$)","g"))].map(x=>x[1]));
 const weather=unique([...state.matchAll(/天候\s*[:：]\s*(晴|曇|小雨|雨|小雪|雪)(?=\s|$)/g)].map(x=>x[1]));
 const cushionValue=unique([...norm(s.cushion?.text).matchAll(/(?:^|\s)クッション値\s*[:：]?\s*(\d{1,2}\.\d+)(?=\s|$)/g)].map(x=>numeric(x[1],0,30)).filter(x=>x!==null));
 const moisture={turf:null,dirt:null};
 const tables=(s.moisture?.tables||[]).filter(rows=>rows.some(row=>row.map(norm).includes("ゴール前")&&row.map(norm).includes("4コーナー")));
 if(tables.length===1){
  const rows=tables[0].map(row=>row.map(norm)),h=rows.find(r=>r.includes("ゴール前")&&r.includes("4コーナー"));
  for(const [label,key] of [["芝","turf"],["ダート","dirt"]]){
   const rr=rows.filter(r=>r[0]===label);if(rr.length!==1||rr[0].length!==3||h.length!==3)continue;
   const finish=numeric(rr[0][h.indexOf("ゴール前")],0,100),corner=numeric(rr[0][h.indexOf("4コーナー")],0,100);
   if(finish!==null&&corner!==null)moisture[key]={finish,corner};
  }
 }
 return {source:s.url,observedAt:s.observedAt,date,venue:m[1],dayType:m[2]?"previous_day":"race_day",weather,going:{turf:going("芝"),dirt:going("ダート")},cushion:{value:cushionValue,measuredAt:measuredAt(s.cushion,date,s.observedAt)},moisture:{...moisture,measuredAt:measuredAt(s.moisture,date,s.observedAt)},status:"observed_partial"};
}
export async function saveTrack(s,storage){
 const record=parseTrack(s),key=["track",record.date,record.venue,record.observedAt,crypto.randomUUID()].join(":");
 await storage.set({[key]:record});return {key,record};
}
export function trackAt(data,date,venue,cutoff){
 const t=Date.parse(cutoff);if(!Number.isFinite(t))throw Error("予測期限異常");
 const candidates=Object.entries(data).filter(([k,r])=>k.startsWith("track:")&&r?.date===date&&r.venue===venue&&r.dayType==="race_day"&&isTrackPage(r.source)&&Number.isFinite(Date.parse(r.observedAt))&&Date.parse(r.observedAt)<=t).sort((a,b)=>Date.parse(b[1].observedAt)-Date.parse(a[1].observedAt));
 if(!candidates.length)return null;
 const [key,r]=candidates[0],valid=x=>x&&Number.isFinite(Date.parse(x))&&Date.parse(x)<=Date.parse(r.observedAt)&&Date.parse(x)<=t;
 return {key,observedAt:r.observedAt,weather:r.weather,going:r.going,cushion:valid(r.cushion?.measuredAt)?r.cushion:null,moisture:valid(r.moisture?.measuredAt)?r.moisture:null};
}
