// Public JMA website data, not a guaranteed public API.
// https://www.jma.go.jp/jma/kishou/know/amedas/kaisetsu.html
export const BASE="https://www.jma.go.jp/bosai/amedas/";
const venues=["札幌","函館","福島","新潟","東京","中山","中京","京都","阪神","小倉"];
const bounded=(x,a,b)=>typeof x==="number"&&Number.isFinite(x)&&x>=a&&x<=b;
const iso=s=>typeof s==="string"&&Number.isFinite(Date.parse(s));
const dateJst=t=>new Date(t+9*3600000).toISOString().slice(0,10);
export function mapTime(time){
 if(typeof time!=="string"||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:00\+09:00$/.test(time)||!iso(time)||new Date(Date.parse(time)+9*3600000).toISOString().slice(0,19)!==time.slice(0,19))throw Error("気象庁の観測時刻異常");
 return time.slice(0,19).replace(/\D/g,"");
}
export function parseWeather({venue,stationId,station,values,time,observedAt}){
 const stamp=mapTime(time);
 if(!venues.includes(venue)||!/^\d{5}$/.test(stationId)||typeof station?.kjName!=="string"||!station.kjName||!values||!iso(observedAt)||Date.parse(time)>Date.parse(observedAt))throw Error("観測所・取得日時異常");
 const coord=(a,lim)=>Array.isArray(a)&&a.length===2&&bounded(a[0],0,lim)&&bounded(a[1],0,59.999)?a[0]+a[1]/60:null;
 const lat=coord(station.lat,90),lon=coord(station.lon,180);
 if(lat===null||lon===null||!bounded(lat,20,46)||!bounded(lon,122,154))throw Error("観測所座標異常");
 const quality=(k,a,b,integer=false)=>{
  const v=values[k];
  return Array.isArray(v)&&v[1]===0&&bounded(v[0],a,b)&&(!integer||Number.isInteger(v[0]))?v[0]:null;
 };
 const metrics={temperatureC:quality("temp",-80,60),humidityPct:quality("humidity",0,100),windMps:quality("wind",0,100),windDirectionCode:quality("windDirection",0,16,true),precipitation10mMm:quality("precipitation10m",0,300),precipitation1hMm:quality("precipitation1h",0,1000)};
 if(Object.values(metrics).every(v=>v===null))throw Error("利用可能な観測値がありません");
 return {source:BASE+"data/map/"+stamp+".json",stationSource:BASE+"const/amedastable.json",venue,stationId,stationName:station.kjName,lat,lon,association:"user_selected_station_proxy",date:dateJst(Date.parse(time)),measuredAt:new Date(time).toISOString(),observedAt,metrics,status:"observed_partial"};
}
export function validateWeather(r){
 if(!r||!venues.includes(r.venue)||!/^\d{5}$/.test(r.stationId)||typeof r.stationName!=="string"||!r.stationName||r.association!=="user_selected_station_proxy"||!bounded(r.lat,20,46)||!bounded(r.lon,122,154)||!iso(r.measuredAt)||!iso(r.observedAt)||Date.parse(r.measuredAt)>Date.parse(r.observedAt)||r.date!==dateJst(Date.parse(r.measuredAt)))throw Error("気象データ識別子異常");
 const stamp=new Date(Date.parse(r.measuredAt)+9*3600000).toISOString().slice(0,19).replace(/\D/g,"");
 if(r.source!==BASE+"data/map/"+stamp+".json"||r.stationSource!==BASE+"const/amedastable.json")throw Error("気象データ出典異常");
 const bounds={temperatureC:[-80,60],humidityPct:[0,100],windMps:[0,100],windDirectionCode:[0,16],precipitation10mMm:[0,300],precipitation1hMm:[0,1000]};
 for(const [k,[lo,hi]] of Object.entries(bounds))if(r.metrics?.[k]!==null&&(!bounded(r.metrics?.[k],lo,hi)||k==="windDirectionCode"&&!Number.isInteger(r.metrics[k])))throw Error("気象観測値異常: "+k);
 return r;
}
async function fetchChecked(fetcher,path){
 const r=await fetcher(BASE+path,{cache:"no-cache",credentials:"omit",redirect:"error",signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error("気象庁 HTTP "+r.status);
 return r;
}
export async function fetchWeather(venue,stationId,fetcher=fetch,now=()=>new Date().toISOString()){
 if(!venues.includes(venue)||!/^\d{5}$/.test(stationId))throw Error("競馬場・観測所番号を確認してください");
 const [tableResponse,timeResponse]=await Promise.all([fetchChecked(fetcher,"const/amedastable.json"),fetchChecked(fetcher,"data/latest_time.txt")]);
 const [table,rawTime]=await Promise.all([tableResponse.json(),timeResponse.text()]);
 const time=rawTime.trim(),stamp=mapTime(time),station=table[stationId];
 if(!station)throw Error("観測所番号が存在しません");
 const response=await fetchChecked(fetcher,"data/map/"+stamp+".json"),map=await response.json();
 return parseWeather({venue,stationId,station,values:map[stationId],time,observedAt:now()});
}
export function weatherAt(data,date,venue,cutoff){
 const t=Date.parse(cutoff);if(!Number.isFinite(t))return null;
 const candidates=[];
 for(const [key,r] of Object.entries(data)){
  if(!key.startsWith("weather:")||r?.date!==date||r.venue!==venue)continue;
  try{validateWeather(r)}catch{continue}
  if(Date.parse(r.observedAt)<=t&&Date.parse(r.measuredAt)<=t)candidates.push({key,...r});
 }
 candidates.sort((a,b)=>Date.parse(b.measuredAt)-Date.parse(a.measuredAt)||Date.parse(b.observedAt)-Date.parse(a.observedAt));
 return candidates[0]||null;
}
