import {isOfficial} from "./source.mjs";
const norm=s=>String(s??"").normalize("NFKC").replace(/\s+/g," ").trim();
const venuePattern="札幌|函館|福島|新潟|東京|中山|中京|京都|阪神|小倉";
const number=s=>{const v=norm(s);return /^\d{1,2}$/.test(v)&&+v>=1&&+v<=18?+v:null};
const price=s=>{const v=norm(s).replace(/,/g,"");return /^\d+(?:\.\d+)?$/.test(v)&&Number.isFinite(+v)&&+v>=1?+v:null};
export function captureOddsDocument(){
 const clean=e=>{const c=e.cloneNode(true);for(const img of c.querySelectorAll("img"))img.replaceWith(document.createTextNode(" "+(img.alt||"")+" "));return c.textContent};
 const tables=[...document.querySelectorAll("table")].slice(0,200).map(t=>({rows:[...t.rows].slice(0,5000).map(r=>({header:[...r.cells].every(c=>c.tagName==="TH"),cells:[...r.cells].map(clean),spans:[...r.cells].map(c=>[c.rowSpan,c.colSpan])}))}));
 return {url:location.href,observedAt:new Date().toISOString(),heading:document.querySelector("h1")?clean(document.querySelector("h1")):document.title,tables};
}
export function parseOdds(s){
 if(!isOfficial(s.url)||new URL(s.url).pathname!=="/JRADB/accessO.html")throw Error("JRA公式オッズページではありません");
 if(!Number.isFinite(Date.parse(s.observedAt)))throw Error("参照日時異常");
 const title=norm(s.heading),m=title.match(new RegExp("(\\d{4})年\\s*(\\d{1,2})月\\s*(\\d{1,2})日.*?\\d+回\\s*("+venuePattern+")\\s*\\d+日\\s*(\\d{1,2})レース"));
 if(!m||!title.includes("オッズ")||+m[5]<1||+m[5]>12)throw Error("オッズ対象レース特定不可");
 const date=m[1]+"-"+m[2].padStart(2,"0")+"-"+m[3].padStart(2,"0"),d=new Date(date+"T00:00:00Z");
 if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==date)throw Error("日付異常");
 const singles=[],triples=[],seen=new Set();
 for(const t of s.tables){
  let spec=null;
  for(const r of t.rows){
   const a=r.cells.map(norm);
   if(r.header){
    const idx=(re)=>a.findIndex(v=>re.test(v));
    const h=idx(/^馬番$/),w=idx(/^単勝(?:オッズ)?$/),p=idx(/^複勝(?:オッズ)?$/),o=idx(/^オッズ$/),c=idx(/^(?:組番|組み合わせ|組合せ)$/),x=[idx(/^1着$/),idx(/^2着$/),idx(/^3着$/)];
    spec=h>=0&&(w>=0||p>=0)?{kind:"single",h,w,p}:title.includes("3連単")&&o>=0&&(c>=0||x.every(i=>i>=0))?{kind:"triple",o,c,x}:null;
    continue;
   }
   if(!spec)continue;
   if(r.spans?.some(([rs,cs])=>rs!==1||cs!==1)){spec=null;continue;}
   if(spec.kind==="single"){
    const horse=number(a[spec.h]);if(horse===null)continue;
    const raw=spec.p>=0?a[spec.p]:"",range=raw?.match(/^([\d,.]+)\s*[-–—~〜～－]\s*([\d,.]+)$/);
    let low=range?price(range[1]):price(raw),high=range?price(range[2]):price(raw);
    if(low===null||high===null||low>high){low=null;high=null;}
    const win=spec.w>=0?price(a[spec.w]):null;
    const key="s:"+horse;if(seen.has(key))throw Error("馬番重複");seen.add(key);
    singles.push({horse,winOdds:win,placeLow:low,placeHigh:high});
   }else{
    const ns=spec.c>=0?norm(a[spec.c]).split(/\s*(?:-|－|→|>)\s*/).map(number):spec.x.map(i=>number(a[i]));
    if(ns.length!==3||ns.some(n=>n===null)||new Set(ns).size!==3)continue;
    const value=price(a[spec.o]);if(value===null)continue;
    const key="t:"+ns.join("-");if(seen.has(key))throw Error("組み合わせ重複");seen.add(key);
    triples.push({order:ns,odds:value});
   }
  }
 }
 if(!singles.length&&!triples.length)throw Error("対応するオッズ表を特定できません（3連単は組番とオッズの一覧形式を使用）");
 return {source:s.url,observedAt:s.observedAt,date,venue:m[4],race:+m[5],singles,triples,status:"observed_partial",complete:false,oddsTiming:"observed_page_not_guaranteed_live"};
}
export async function saveOdds(s,storage){
 const record=parseOdds(s),key=["odds",record.date,record.venue,record.race,record.observedAt,crypto.randomUUID()].join(":");
 await storage.set({[key]:record});return {key,record};
}
