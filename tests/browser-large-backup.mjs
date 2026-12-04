import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdtemp,cp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
const root=await mkdtemp(path.join(tmpdir(),'uma-large-')),ext=path.join(root,'extension');let ctx;
try{
 await cp('extension',ext,{recursive:true});
 ctx=await chromium.launchPersistentContext(path.join(root,'profile'),{channel:'chromium',headless:true,args:['--disable-extensions-except='+ext,'--load-extension='+ext]});
 const worker=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker',{timeout:15000});
 const page=await ctx.newPage();await page.goto('chrome-extension://'+new URL(worker.url()).host+'/backup.html');
 const e=await page.evaluate(async()=>{
  const {createRaceStorage}=await import(chrome.runtime.getURL("race-storage.mjs"));
  const legacy={get:async()=>({}),set:async()=>{}};
  const source=createRaceStorage(legacy,indexedDB,"large-source");
  const target=createRaceStorage(legacy,indexedDB,"large-target");
  const r={source:"https://www.jra.go.jp/keiba/",date:"2026-12-05",observedAt:"2026-12-04T03:00:00Z",races:[{date:"2026-12-05",venue:"中山",race:11,time:"15:30"}],status:"provisional"};
  for(let i=0;i<260;i+=20){
   const rows={};for(let j=i;j<Math.min(i+20,260);j++)rows["schedule:test:"+j]={...r,fixturePadding:"x".repeat(110000)};
   await source.set(rows);
  }
  const backup=await source.exportLarge(),progress=[];
  const restored=await target.restoreLarge(backup.blob,n=>progress.push(n));
  const readback=await target.exportLarge();
  const one=await target.get("schedule:test:259");
  const bad=new Blob([JSON.stringify({schema:"uma-racing-jsonl-v2"})+"\n"+JSON.stringify({key:"schedule:extra",value:r})+"\n"]);
  let truncated=false,conflict=false;
  try{await target.restoreLarge(bad)}catch{truncated=true}
  const clash=new Blob([JSON.stringify({schema:"uma-racing-jsonl-v2"})+"\n"+JSON.stringify({key:"schedule:aaa",value:r})+"\n"+JSON.stringify({key:"schedule:test:259",value:r})+"\n"+JSON.stringify({end:true,count:2})+"\n"]);
  try{await target.restoreLarge(clash)}catch{conflict=true}
  return {bytes:backup.blob.size,count:backup.count,restored,progress,readbackCount:readback.count,readbackBytes:readback.blob.size,padding:one["schedule:test:259"].fixturePadding.length,truncated,conflict,finalCount:await target.count(),extra:await target.get(["schedule:extra","schedule:aaa"])};
 });
 assert(e.bytes>25*1024*1024);
 assert.equal(e.count,260);assert.deepEqual(e.restored,{added:260,unchanged:0});
 assert.equal(e.readbackCount,260);assert.equal(e.padding,110000);assert.deepEqual(e.progress,[128,256,260]);
 assert(e.truncated);assert(e.conflict);assert.equal(e.finalCount,260);assert.deepEqual(e.extra,{});
 console.log("LARGE_ARCHIVE_EVIDENCE",JSON.stringify(e));
 console.log("Chromium large JSONL >25MB, incremental staging, truncation and atomic conflict rollback passed");
}finally{if(ctx)await ctx.close();await rm(root,{recursive:true,force:true})}
