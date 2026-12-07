// Text-layer feasibility test, not PDF binary extraction.
// Source layout: https://www.jra.go.jp/datafile/seiseki/report/2025/2025-5tokyo8.pdf
const norm=s=>String(s??"").normalize("NFKC").replace(/\r\n?/g,"\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g," ").replace(/[−－]/g,"-");
const header=/\d{5}(\d{1,2})月\s*(\d{1,2})日[^\n]*?\(\s*(\d{4})年\s*(\d{1,2})(札幌|函館|福島|新潟|東京|中山|中京|京都|阪神|小倉)\s*\)\s*第\s*(\d{1,2})日\s*第\s*(\d{1,2})競走/g;
function readRace(h,text){
 const date=h[3]+"-"+h[1].padStart(2,"0")+"-"+h[2].padStart(2,"0"),d=new Date(date+"T00:00:00Z"),meeting=+h[4],day=+h[6],race=+h[7];
 if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==date||meeting<1||day<1||race<1||race>12)throw Error("レース識別子異常");
 const count=text.match(/\(\s*(\d{1,2})頭\s*\)/);
 if(!count||+count[1]<1||+count[1]>18)throw Error("出走頭数特定不可");
 const expected=+count[1],table=text.slice(0,count.index);
 const starts=[...table.matchAll(/^[ \t]*([1-8])[ \t]*(1[0-8]|[1-9])(?:[ \t]*\n[ \t]*|[ \t]+)(?=[^\d\n]{1,45}\s*[牡牝セ騸せ]?\s*\d{1,2}\s*(?:黒鹿|青鹿|鹿|栗|芦|青|白|栃栗))/gm)];
 if(starts.length!==expected)throw Error("出走頭数と行数不一致 "+starts.length+"/"+expected);
 const seen=new Set(),rows=[];let last=null;
 for(let i=0;i<starts.length;i++){
  const s=starts[i],horse=+s[2],frame=+s[1];
  if(seen.has(horse))throw Error("馬番重複");seen.add(horse);
  const chunk=table.slice(s.index+s[0].length,starts[i+1]?.index??table.length).replace(/\s+/g," ");
  const values=[...chunk.matchAll(/(?:^|[\sB])(\d{3})\s*([+\-±]\s*\d{1,2})?\s*(?:(\d):([0-5]\d\.\d)|([〃]))(?=\s|$)/g)];
  if(values.length!==1)throw Error("馬体重・タイム特定不可: "+horse);
  const v=values[0],bodyWeight=+v[1],weightChange=v[2]?Number(v[2].replace(/\s/g,"").replace("±","+")):null;
  if(bodyWeight<200||bodyWeight>800||weightChange!==null&&Math.abs(weightChange)>99)throw Error("馬体重異常");
  const seconds=v[5]?last:(+v[3]*600+Math.round(Number(v[4])*10))/10;
  if(!Number.isFinite(seconds)||seconds<30||seconds>500)throw Error("タイム異常: "+horse);
  rows.push({horse,frame,finishOrder:i+1,bodyWeight,weightChange,seconds,timeRepeated:!!v[5]});last=seconds;
 }
 const initial=text.match(/発走\s*(\d{1,2})時\s*(\d{1,2})分/),correction=text.match(/発走時刻を\s*(\d{1,2})時\s*(\d{1,2})分に変更/);
 const time=m=>m&&+m[1]<24&&+m[2]<60?m[1].padStart(2,"0")+":"+m[2].padStart(2,"0"):null;
 return {date,venue:h[5],meeting,day,race,expected,scheduledStart:time(initial),actualStart:time(correction)||time(initial),rows,status:"numeric_text_sample",limitations:["表示順は同着・降着の確定着順ではない","取消・中止等を含むレースは未対応","PDFバイナリ抽出とは別"]};
}
export function parseOfficialPdfText(raw){
 const text=norm(raw),headers=[...text.matchAll(header)],races=[],issues=[];
 if(!headers.length)return {races,issues:[{reason:"レース見出しなし"}]};
 for(let i=0;i<headers.length;i++){
  const h=headers[i],body=text.slice(h.index+h[0].length,headers[i+1]?.index??text.length);
  try{races.push(readRace(h,body))}catch(e){issues.push({race:+h[7],venue:h[5],reason:e.message})}
 }
 return {races,issues};
}
