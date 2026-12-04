import {isOfficial} from "./source.mjs";
const norm=s=>String(s??"").normalize("NFKC").replace(/\s+/g," ").trim();
const kinds={"単勝":1,"複勝":1,"枠連":2,"馬連":2,"ワイド":2,"馬単":2,"3連複":3,"3連単":3};
export function captureResultsDocument(){
 const clean=e=>{const c=e.cloneNode(true);for(const i of c.querySelectorAll("img"))i.replaceWith(document.createTextNode(" "+(i.alt||"")+" "));return c.textContent};
 const h=document.querySelector("h1");
 const tables=[...document.querySelectorAll("table")].filter(t=>[...t.querySelectorAll("th")].some(c=>clean(c).replace(/\s/g,"")==="着順")).map(t=>[...t.rows].map(r=>({header:[...r.cells].every(c=>c.tagName==="TH"),cells:[...r.cells].map(clean)})));
 // Extract only the visible payout section, never the navigation or other races.
 const heading=[...document.querySelectorAll("h2,h3,h4")].find(e=>e.innerText.trim()==="払戻金");
 let payoutText="";
 if(heading){
  let node=heading.nextElementSibling;
  for(let i=0;node&&i<12;i++,node=node.nextElementSibling){
   if(/^H[1-6]$/.test(node.tagName))break;
   payoutText+="\n"+node.innerText;
  }
 }
 return {url:location.href,observedAt:new Date().toISOString(),heading:h?clean(h):document.title,tables,payoutText};
}
export function parseResults(s){
 if(!isOfficial(s.url)||new URL(s.url).pathname!=="/JRADB/accessS.html")throw Error("公式レース結果ではありません");
 if(!Number.isFinite(Date.parse(s.observedAt)))throw Error("参照日時異常");
 const title=norm(s.heading),m=title.match(/レース結果\s*(\d{4})年\s*(\d{1,2})月\s*(\d{1,2})日.*?\d+回\s*(札幌|函館|福島|新潟|東京|中山|中京|京都|阪神|小倉)\s*\d+日\s*(\d{1,2})レース/);
 if(!m||+m[5]<1||+m[5]>12)throw Error("対象レース特定不可");
 const date=m[1]+"-"+m[2].padStart(2,"0")+"-"+m[3].padStart(2,"0"),d=new Date(date+"T00:00:00Z");
 if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==date)throw Error("日付異常");
 if(s.tables.length!==1)throw Error("着順表の特定不可");
 const rows=s.tables[0],header=rows.find(r=>r.header&&r.cells.some(c=>norm(c)==="着順"));
 if(!header)throw Error("着順表の見出しなし");
 const labels=header.cells.map(c=>norm(c).replace(/\s/g,""));
 const col=name=>labels.indexOf(name),rankCol=col("着順"),numCol=col("馬番"),nameCol=col("馬名");
 if([rankCol,numCol,nameCol].some(i=>i<0))throw Error("着順表の列不足");
 const entries=[],seen=new Set();
 for(const r of rows.filter(r=>!r.header)){
  const a=r.cells.map(norm),n=a[numCol],rankText=a[rankCol];
  if(!/^\d{1,2}$/.test(n)||+n<1||+n>18||seen.has(+n)||!a[nameCol])throw Error("馬番・馬名異常");
  const rank=/^\d{1,2}$/.test(rankText)&&+rankText>=1&&+rankText<=18?+rankText:null;
  if(rank===null&&!/^(?:取消|除外|中止|失格|競走中止|競走除外|出走取消)$/.test(rankText))throw Error("未対応の着順表記");
  seen.add(+n);
  const time=a[col("タイム")]||null;
  entries.push({horse:+n,name:a[nameCol],rank,rankText,time});
 }
 if(!entries.length||!entries.some(e=>e.rank===1))throw Error("着順未確定");
 const payouts=[],issues=[];
 // Visible payout blocks are tokenized in displayed order. Never infer payment
 // from final odds or collapse tied results into one combination.
 const tokens=String(s.payoutText??"").normalize("NFKC").split(/[\n\t]+/).map(norm).filter(Boolean);
 let kind=null,order=null;
 for(const t of tokens){
  if(Object.hasOwn(kinds,t)){kind=t;order=null;continue}
  if(!kind)continue;
  const parts=t.split(/\s*[-→]\s*/);
  if(parts.length===kinds[kind]&&parts.every(v=>/^\d{1,2}$/.test(v)&&+v>=1&&+v<=(kind==="枠連"?8:18))&&(kind==="枠連"||new Set(parts).size===parts.length)){order=parts.map(Number);continue}
  if(/^\d[\d,]*円$/.test(t)&&order){
   const yen=Number(t.replace(/[,円]/g,""));
   if(Number.isSafeInteger(yen)&&yen>0)payouts.push({kind,order,yen});else issues.push("払戻額異常");
   order=null;continue;
  }
  if(/特払い|返還|発売なし/.test(t))issues.push(kind+":"+t);
 }
 const triple=payouts.filter(p=>p.kind==="3連単");
 const payoutKeys=payouts.map(p=>p.kind+":"+p.order.join("-"));
 if(new Set(payoutKeys).size!==payoutKeys.length)throw Error("払戻組番重複");
 const validTriple=triple.every(p=>{const r=p.order.map(n=>entries.find(e=>e.horse===n)?.rank);return r.every(Number.isInteger)&&r[0]===1&&r[1]>=r[0]&&r[2]>=r[1]&&r[2]<=3});
 if(!validTriple)throw Error("3連単払戻と着順の不一致");
 return {source:s.url,observedAt:s.observedAt,date,venue:m[4],race:+m[5],entries,payouts,issues,status:triple.length&&!issues.length?"observed_result":"partial_result",payoutComplete:false};
}
export async function saveResults(s,storage){
 const r=parseResults(s),key=["result",r.date,r.venue,r.race,r.observedAt,crypto.randomUUID()].join(":");
 await storage.set({[key]:r});return {key,record:r};
}
