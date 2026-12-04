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
 // Real alarm, accelerated only in this unpacked test.
 await worker.evaluate(async()=>{await chrome.alarms.create("uma-odds-refresh",{when:Date.now()+1000})});
 await popup.waitForFunction(async()=>{const s=(await chrome.runtime.sendMessage({type:'odds-status'})).value;return s?.count===2},{},{timeout:50000});
 const evidence=await popup.evaluate(async firstKey=>{const s=(await chrome.runtime.sendMessage({type:'odds-status'})).value;const all=await chrome.storage.local.get(null);const selected=await chrome.storage.local.get([firstKey,s.lastKey]);return {state:s,keys:Object.keys(all),odds:Object.values(all).filter(x=>x.singles?.length).map(x=>x.singles[0].winOdds),selected:Object.values(selected).map(x=>({id:x.captureId,odds:x.singles[0].winOdds,observedAt:x.observedAt}))}},started.value.lastKey);
 console.log('REFRESH EVIDENCE',JSON.stringify({requests,...evidence}));
 assert.notEqual(started.value.lastKey,evidence.state.lastKey);
 assert.equal(evidence.selected.length,2);
 const odds=evidence.odds;
 assert.deepEqual(odds.sort(),[3.2,4.2]);assert.equal(requests,2);
 const stop=await popup.evaluate(()=>chrome.runtime.sendMessage({type:'odds-stop'}));assert(stop.ok);assert.equal(stop.value.active,false);
 console.log("Chromium: real alarm, tab reload, changed odds, storage and stop verified on synthetic page");
}finally{if(ctx)await ctx.close();await rm(root,{recursive:true,force:true})}
