const terms={schedule:"開催日程 競馬番組",entries:"出馬表",condition:"調教後の馬体重",track:"馬場情報 含水率 クッション値",odds:"オッズ",results:"レース結果"};
const venues=["札幌","函館","福島","新潟","東京","中山","中京","京都","阪神","小倉"];
const norm=s=>String(s??"").normalize("NFKC").replace(/\s+/g," ").trim();
export function isOfficial(url){try{const u=new URL(url);return u.protocol==="https:"&&["www.jra.go.jp","jra.go.jp","www.jra.jp","jra.jp"].includes(u.hostname)&&!u.username&&!u.password&&!u.port}catch{return false}}
export function weekDates(now,offset){if(!Number.isFinite(now)||![0,1].includes(offset))throw new RangeError("対象週");const d=new Date(now+9*3600000);d.setUTCHours(0,0,0,0);d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7)+7*offset);return Array.from({length:7},(_,i)=>{const a=new Date(d);a.setUTCDate(a.getUTCDate()+i);return a.toISOString().slice(0,10)})}
export function searchText(kind,offset,now=Date.now()){if(!Object.hasOwn(terms,kind))throw new RangeError("情報種別");const dates=weekDates(now,offset);const jp=s=>{const [y,m,d]=s.split("-");return y+"年"+Number(m)+"月"+Number(d)+"日"};return "site:jra.go.jp "+terms[kind]+" ("+dates.map(s=>'"'+jp(s)+'"').join(" OR ")+")"}
// Self-contained: passed directly to chrome.scripting.executeScript.
export function captureScheduleDocument(){
  const venueLabel=/(?:\d+回\s*(?:札幌|函館|福島|新潟|東京|中山|中京|京都|阪神|小倉)\s*\d+日|(?:札幌|函館|福島|新潟|東京|中山|中京|京都|阪神|小倉)競馬)/;
  const tables=[...document.querySelectorAll("table")].slice(0,100).map(t=>{
    let context=t.caption?.innerText||"";
    if(!venueLabel.test(context.normalize("NFKC"))){
      let node=t;
      outer:for(let depth=0;node&&depth<4;depth++,node=node.parentElement){
        let p=node.previousElementSibling;
        for(let i=0;p&&i<4;i++,p=p.previousElementSibling){
          if(p.tagName==="TABLE"||p.querySelector("table"))break;
          const text=(p.innerText||"").normalize("NFKC").trim();
          if(text.length<=120&&venueLabel.test(text)){context=text;break outer}
        }
      }
    }
    return {context,rows:[...t.rows].slice(0,100).map(r=>[...r.cells].map(c=>(c.innerText||"").slice(0,600)))};
  });
  return {url:location.href,observedAt:new Date().toISOString(),heading:document.querySelector("h1")?.innerText||document.title,tables};
}
export function parseSchedule(snapshot){
  if(!isOfficial(snapshot.url))throw new Error("JRA公式ページ以外は対象外");
  if(!Number.isFinite(Date.parse(snapshot.observedAt)))throw new Error("参照時刻異常");
  const title=norm(snapshot.heading), date=title.match(/(\d{4})年\s*(\d{1,2})月\s*(\d{1,2})日/);
  if(!date||!title.includes("競馬番組"))throw new Error("日別競馬番組を表示してください");
  const iso=date[1]+"-"+date[2].padStart(2,"0")+"-"+date[3].padStart(2,"0"),check=new Date(iso+"T00:00:00Z");
  if(!Number.isFinite(+check)||check.toISOString().slice(0,10)!==iso)throw new Error("日付異常");
  const races=[],seen=new Set();
  for(const table of snapshot.tables){
    const context=norm(table.context),matched=venues.filter(v=>context.includes(v+"競馬")||new RegExp("\\d+回\\s*"+v+"\\s*\\d+日").test(context));
    if(matched.length!==1)continue;
    for(const row of table.rows){
      const cells=row.map(norm),n=cells[0]?.match(/^(\d{1,2})\s*(?:レース|R)$/i);
      if(!n||+n[1]<1||+n[1]>12)continue;
      const times=cells.map(c=>c.match(/^(\d{1,2})時\s*(\d{2})分$/)).filter(Boolean);
      if(times.length!==1||+times[0][1]>23||+times[0][2]>59)continue;
      const key=iso+"/"+matched[0]+"/"+n[1];
      if(seen.has(key))throw new Error("レース重複");seen.add(key);
      races.push({date:iso,venue:matched[0],race:Number(n[1]),time:times[0][1].padStart(2,"0")+":"+times[0][2],status:"provisional"});
    }
  }
  if(!races.length)throw new Error("開催場・発走時刻を特定できません。保存しません");
  return {source:snapshot.url,observedAt:snapshot.observedAt,date:iso,races,status:"provisional"};
}
export async function saveSchedule(snapshot,storage){
  const record=parseSchedule(snapshot);
  const key="schedule:"+record.date+":"+record.observedAt+":"+crypto.randomUUID();
  await storage.set({[key]:record});
  return {key,record};
}
