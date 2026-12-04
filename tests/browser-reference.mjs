import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdtemp,cp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
const root=await mkdtemp(path.join(tmpdir(),'uma-browser-'));
const ext=path.join(root,'extension');
let ctx;
try{
  await cp('extension',ext,{recursive:true});
  // Test-only permission. Production manifest remains unchanged.
  const manifest=JSON.parse(await readFile(path.join(ext,'manifest.json'),'utf8'));
  assert(!manifest.host_permissions);
  manifest.host_permissions=['https://www.jra.go.jp/*'];
  // Test-only service worker to reliably discover the unpacked extension ID.
  manifest.background={service_worker:'test-worker.js'};
  await writeFile(path.join(ext,'test-worker.js'),'chrome.runtime.onInstalled.addListener(()=>{});');
  await writeFile(path.join(ext,'manifest.json'),JSON.stringify(manifest));
  ctx=await chromium.launchPersistentContext(path.join(root,'profile'),{channel:'chromium',headless:true,args:['--disable-extensions-except='+ext,'--load-extension='+ext]});
  const worker=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker',{timeout:15000});
  const id=new URL(worker.url()).host;
  const url='https://www.jra.go.jp/uma-test-fixture';
  // All HTML below is synthetic; no request to JRA is sent.
  const table=(v,t)=>'<h2>'+v+'</h2><div><table><thead><tr><th>レース番号</th><th>レース名・条件</th><th>発走時刻</th></tr></thead><tbody><tr><td>1レース</td><td>テスト</td><td>'+t+'</td></tr></tbody></table></div>';
  await ctx.route('https://www.jra.go.jp/**',route=>route.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><html lang="ja"><meta charset="utf-8"><h1>2026年12月5日（土曜） 競馬番組</h1>'+table('5回中山1日','10時00分')+table('5回阪神1日','9時50分')+'</html>'}));
  const fixture=await ctx.newPage(); await fixture.goto(url);
  const popup=await ctx.newPage();const errors=[];popup.on('pageerror',e=>errors.push(e.message));
  await popup.goto('chrome-extension://'+id+'/popup.html');
  await popup.locator('#search').waitFor();
  const outcome=await popup.evaluate(async ({url})=>{
    const {captureScheduleDocument,saveSchedule}=await import(chrome.runtime.getURL('source.mjs'));
    const [tab]=await chrome.tabs.query({url});
    if(!tab?.id)throw Error('Fixture tab not found');
    const [result]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:captureScheduleDocument});
    const {raceStorage}=await import(chrome.runtime.getURL('race-storage.mjs'));
    return saveSchedule(result.result,raceStorage);
  },{url});
  assert.equal(outcome.record.races.length,2);
  assert.deepEqual(outcome.record.races.map(r=>[r.venue,r.time]),[['中山','10:00'],['阪神','09:50']]);
  assert.equal(outcome.record.source,url);
  assert.equal(outcome.record.status,'provisional');
  await popup.reload();
  assert.deepEqual(await popup.evaluate(async key=>{const {raceStorage}=await import(chrome.runtime.getURL('race-storage.mjs'));return (await raceStorage.get(key))[key]},outcome.key),outcome.record);
  assert.deepEqual(errors,[]);
  console.log('Chromium MV3: popup loaded, real scripting injection into intercepted synthetic page, parser, IndexedDB and reload verified. Production activeTab grant, live JRA DOM and search result access not tested.');
} finally {
  if(ctx)await ctx.close();
  await rm(root,{recursive:true,force:true});
}
