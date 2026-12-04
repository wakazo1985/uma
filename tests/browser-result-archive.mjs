import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdtemp,cp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
const root=await mkdtemp(path.join(tmpdir(),'uma-results-')),ext=path.join(root,'extension');let ctx;
try{
 await cp('extension',ext,{recursive:true});
 const mf=JSON.parse(await readFile(path.join(ext,'manifest.json'),'utf8'));
 mf.host_permissions=['https://www.jra.go.jp/*']; // test-only permission
 await writeFile(path.join(ext,'manifest.json'),JSON.stringify(mf));
 ctx=await chromium.launchPersistentContext(path.join(root,'profile'),{channel:'chromium',headless:true,args:['--disable-extensions-except='+ext,'--load-extension='+ext]});
 const worker=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker',{timeout:15000});
 const id=new URL(worker.url()).host,url="https://www.jra.go.jp/JRADB/accessS.html?CNAME=synthetic";
 let requests=0,yen=1000;
 await ctx.route(url,route=>{requests++;return route.fulfill({contentType:'text/html; charset=utf-8',headers:{'cache-control':'no-store'},body:'<!doctype html><meta charset="utf-8"><h1>レース結果2026年11月7日 5回東京1日 4レース</h1><table><tr><th>着順</th><th>馬番</th><th>馬名</th></tr><tr><td>1</td><td>1</td><td>A</td></tr><tr><td>2</td><td>2</td><td>B</td></tr><tr><td>3</td><td>3</td><td>C</td></tr></table><h2>払戻金</h2><div><div>3連単</div><div>1-2-3</div><div>'+yen+'円</div></div>'})});
 const monitor=await ctx.newPage();await monitor.goto('chrome-extension://'+id+'/popup.html');
 const send=async m=>{const r=await monitor.evaluate(m=>chrome.runtime.sendMessage(m),m);assert(r.ok,r.error);return r.value};
 await send({type:'result-enable',enabled:true});
 const page=await ctx.newPage();await page.goto(url);
 const poll=async predicate=>{const end=Date.now()+15000;while(Date.now()<end){const s=await send({type:'result-status'});if(s.last?.ok===false)throw Error(s.last.error);if(predicate(s))return s;await new Promise(r=>setTimeout(r,150));}throw Error("Result autosave timeout")};
 const first=await poll(s=>s.last?.ok&&!s.last.duplicate);
 await page.reload();await poll(s=>s.last?.duplicate===true);
 yen=1200;await page.reload();
 const revised=await poll(s=>s.last?.ok&&!s.last.duplicate&&s.last.key!==first.last.key);
 const evidence=await monitor.evaluate(async()=>{const {raceStorage}=await import(chrome.runtime.getURL('race-storage.mjs'));const all=await raceStorage.get(null);return {index:all["result-index:2026-11-07:東京:4"],values:Object.entries(all).filter(([k])=>k.startsWith("result:")).map(([k,v])=>({key:k,yen:v.payouts[0].yen}))}});
 assert.equal(requests,3);assert.equal(evidence.index.versions,2);assert.equal(evidence.index.latestKey,revised.last.key);assert.deepEqual(evidence.values.map(v=>v.yen).sort((a,b)=>a-b),[1000,1200]);
 assert.equal((await send({type:'result-enable',enabled:false})).enabled,false);
 console.log('RESULT_ARCHIVE_EVIDENCE',JSON.stringify({requests,...evidence}));
 console.log('Chromium result auto-capture, duplicate rejection and revision retention verified on synthetic page');
}finally{if(ctx)await ctx.close();await rm(root,{recursive:true,force:true})}
