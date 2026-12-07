// Source catalogue only: no network requests, no bulk downloading.
export const VENUES={sapporo:"札幌",hakodate:"函館",fukushima:"福島",niigata:"新潟",tokyo:"東京",nakayama:"中山",chukyo:"中京",kyoto:"京都",hanshin:"阪神",kokura:"小倉"};
export const EXPECTED_2025={札幌:14,函館:12,福島:20,新潟:24,東京:45,中山:42,中京:33,京都:39,阪神:39,小倉:20};
export function captureOfficialCatalogue(){
 return {source:location.href,heading:[...document.querySelectorAll("h2")].map(e=>e.innerText).find(s=>s.includes("年度別全成績"))||"",links:[...document.querySelectorAll("a[href]")].map(a=>({url:a.href,label:a.innerText.trim()}))};
}
export function auditCatalogue(snapshot){
 const source=new URL(snapshot.source),year=Number(String(snapshot.heading).normalize("NFKC").match(/年度別全成績\s*(\d{4})年/)?.[1]);
 if(source.protocol!=="https:"||!["www.jra.go.jp","jra.go.jp","www.jra.jp","jra.jp"].includes(source.hostname)||source.username||source.password||source.port||!/^\/datafile\/seiseki\/report\/(?:\d{4}\.html|index\.html)?$/.test(source.pathname)||!Number.isInteger(year)||year<2002||year>2100||(/\d{4}\.html$/.test(source.pathname)&&!source.pathname.endsWith("/"+year+".html")))throw Error("公式一覧の出典・年度不一致");
 const rows=[],issues=[],seen=new Set(),groups=new Map();
 for(const a of snapshot.links){
  let u;try{u=new URL(a.url,source)}catch{continue}
  if(!/\.pdf$/i.test(u.pathname)||!u.pathname.includes("/datafile/seiseki/report/"))continue;
  const m=u.pathname.match(/^\/datafile\/seiseki\/report\/(\d{4})\/(\d{4})-(\d{1,2})([a-z]+)(\d{1,2})\.pdf$/);
  if(!m||u.origin!==source.origin||u.search||u.hash||+m[1]!==year||+m[2]!==year||!VENUES[m[4]]||+m[3]<1||+m[3]>12||+m[5]<1||+m[5]>16){issues.push({reason:"unexpected_pdf",url:u.href});continue}
  const venue=VENUES[m[4]],meeting=+m[3],day=+m[5],id=[year,venue,meeting,day].join(":");
  const label=String(a.label).normalize("NFKC").match(/第\s*(\d+)\s*日/);
  if(!label||+label[1]!==day){issues.push({reason:"day_label_mismatch",id});continue}
  if(seen.has(id)){issues.push({reason:"duplicate",id});continue}
  seen.add(id);rows.push({id,year,venue,meeting,day,url:u.href});
  const group=venue+":"+meeting;if(!groups.has(group))groups.set(group,[]);groups.get(group).push(day);
 }
 for(const [group,days] of groups)for(let i=1;i<=Math.max(...days);i++)if(!days.includes(i))issues.push({reason:"missing_day",group,day:i});
 const counts=Object.fromEntries(Object.values(VENUES).map(v=>[v,rows.filter(r=>r.venue===v).length]));
 if(year===2025)for(const [v,n] of Object.entries(EXPECTED_2025))if(counts[v]!==n)issues.push({reason:"annual_count_mismatch",venue:v,expected:n,actual:counts[v]});
 return {year,source:source.href,count:rows.length,counts,issues,rows,coverage:year===2025&&!issues.length?"catalogue_counts_match_reference":"unverified",limitations:["一覧URLのみ検査","PDF本文の取得・全レース照合未実施","継続取得許諾を意味しない"]};
}
