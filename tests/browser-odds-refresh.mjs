import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdtemp,cp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
const root=await mkdtemp(path.join(tmpdir(),'uma-odds-')),ext=path.join(root,'extension');let ctx;
try{
 await cp('extension',ext,{recursive:true});
 const mf=JSON.parse(await readFile(path.join(ext,'manifest.json'),'utf8'));
 // Test-only host grant. Real service worker and alarm are unchanged.
 mf.host_permissions=['https://www.jra.go.jp/*'];
 await writeFile(path.join(ext,'manifest.json'),JSON.stringify(mf));
 ctx=await chromium.launchPersistentContext(path.join(root,'profile'),{channel:'chromium',headless:true,args:['--disable-extensions-except='+ext,'--load-extension='+ext]});
 const worker=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker',{timeout:15000});
 const id=new URL(worker.url()).host,url="https://www.jra.go.jp/JRADB/accessO.html?CNAME=synthetic";
 const date=new Date(Date.now()+9*3600000).toISOString().slice(0,10).split('-').map(Number);
 let requests=0;
 await ctx.route(url,route=>{
  requests++;return route.fulfill({contentType:'text/html; charset=utf-8',headers:{'cache-control':'no-store'},body:'<!doctype html><meta charset="utf-8"><h1>単勝・複勝オッズ '+date[0]+'年'+date[1]+'月'+date[2]+'日 5回中山1日 11レース</h1><table><tr><th>馬番</th><th>単勝</th><th>複勝</th></tr><tr><td>1</td><td>'+(requests===1?'3.2':'4.2')+'</td><td>1.1-1.3</td></tr></table>'})
 });
 const tab=await ctx.newPage();await tab.goto(url);
 const popup=await ctx.newPage();await popup.goto('chrome-extension://'+id+'/popup.html');
 const started=await popup.evaluate(async url=>{const [t]=await chrome.tabs.query({url});return chrome.runtime.sendMessage({type:'odds-start',tabId:t.id,url,interval:1,duration:30})},url);
 assert(started.ok,started.error);assert.equal(started.value.count,1);
 // Verify production scheduling rather than replacing it with a one-shot test alarm.
 const alarm=await worker.evaluate(()=>chrome.alarms.get("uma-odds-refresh"));
 assert.equal(alarm.periodInMinutes,1);
 assert(alarm.scheduledTime>Date.now(),"Alarm must be scheduled for a future time");
 // Close the popup. The real recurring alarm must reload the tab without it.
 const loaded=tab.waitForEvent("load",{timeout:110000});
 await popup.close();
 await loaded;
 const monitor=await ctx.newPage();
 await monitor.goto('chrome-extension://'+id+'/popup.html');
 // Await each actual status response in Node. Playwright 1.58.2's
 // waitForFunction predicate checks a Promise before resolving it.
 const deadline=Date.now()+20000;
 let current;
 while(Date.now()<deadline){
  const response=await monitor.evaluate(()=>chrome.runtime.sendMessage({type:'odds-status'}));
  assert(response.ok,response.error);
  current=response.value;
  if(current?.count===2)break;
  if(!current?.active)throw Error("Update stopped: "+JSON.stringify(current));
  await new Promise(resolve=>setTimeout(resolve,200));
 }
 assert.equal(current?.count,2,"Timed out waiting for two persisted observations: "+JSON.stringify(current));
 const evidence=await monitor.evaluate(async firstKey=>{const s=(await chrome.runtime.sendMessage({type:'odds-status'})).value;const {raceStorage}=await import(chrome.runtime.getURL('race-storage.mjs'));const all=await raceStorage.get(null);const selected=await raceStorage.get([firstKey,s.lastKey]);return {state:s,keys:Object.keys(all),odds:Object.values(all).filter(x=>x.singles?.length).map(x=>x.singles[0].winOdds),selected:Object.values(selected).map(x=>({id:x.captureId,odds:x.singles[0].winOdds,observedAt:x.observedAt}))}},started.value.lastKey);
 console.log('REFRESH EVIDENCE',JSON.stringify({requests,...evidence}));
 assert.notEqual(started.value.lastKey,evidence.state.lastKey);
 assert.equal(evidence.selected.length,2);
 assert.notEqual(started.value.documentId,evidence.state.documentId);
 assert(Date.parse(evidence.state.lastObserved)>Date.parse(started.value.lastObserved));
 const odds=evidence.odds;
 assert.deepEqual(odds.sort(),[3.2,4.2]);assert.equal(requests,2);
 const stop=await monitor.evaluate(()=>chrome.runtime.sendMessage({type:'odds-stop'}));assert(stop.ok);assert.equal(stop.value.active,false);
 console.log("Chromium: real recurring one-minute alarm with popup closed, tab reload, changed odds, storage and stop verified on synthetic page");
}finally{if(ctx)await ctx.close();await rm(root,{recursive:true,force:true})}
