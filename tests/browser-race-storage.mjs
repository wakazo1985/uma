import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdtemp,cp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
const root=await mkdtemp(path.join(tmpdir(),'uma-db-')),ext=path.join(root,'extension'),profile=path.join(root,'profile');
let ctx;
const launch=()=>chromium.launchPersistentContext(profile,{channel:'chromium',headless:true,acceptDownloads:true,args:['--disable-extensions-except='+ext,'--load-extension='+ext]});
const openPopup=async()=>{
 const worker=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker',{timeout:15000});
 const page=await ctx.newPage();await page.goto('chrome-extension://'+new URL(worker.url()).host+'/popup.html');return page;
};
const record={source:"https://www.jra.go.jp/keiba/",date:"2026-12-05",observedAt:"2026-12-04T03:00:00Z",races:[{date:"2026-12-05",venue:"中山",race:11,time:"15:30",status:"provisional"}],status:"provisional"};
try{
 await cp('extension',ext,{recursive:true});
 ctx=await launch();
 let page=await openPopup();
 const evidence=await page.evaluate(async record=>{
  const {raceStorage,createRaceStorage}=await import(chrome.runtime.getURL("race-storage.mjs"));
  const first="schedule:legacy",next="schedule:new";
  await chrome.storage.local.set({[first]:record});
  const migration=await raceStorage.init();
  await raceStorage.set({[next]:{...record,observedAt:"2026-12-04T04:00:00Z"}});
  const backup=await raceStorage.exportBackup();
  const fresh=createRaceStorage({get:async()=>({}),set:async()=>{}},indexedDB,"uma-restore-test");
  const restored=await fresh.restoreBackup(backup),again=await fresh.restoreBackup(backup);
  const readback=await fresh.exportBackup();
  let rejected=false;
  try{
   await fresh.restoreBackup({...backup,data:{"schedule:rollback":{...record,observedAt:"2026-12-04T05:00:00Z"},[first]:{...record,races:[{...record.races[0],time:"15:40"}]}}});
  }catch{rejected=true}
  const unchanged=await fresh.get(null),legacy=await chrome.storage.local.get(null);
  return {migration,backup,restored,again,readback:readback.data,rejected,unchanged,legacy};
 },record);
 assert.equal(evidence.migration.count,1);
 assert.equal(evidence.migration.legacyRetained,true);
 assert.deepEqual(evidence.legacy["schedule:legacy"],record);
 assert(!Object.hasOwn(evidence.legacy,"schedule:new"));
 assert.equal(evidence.restored.added,2);assert.equal(evidence.again.unchanged,2);
 assert.deepEqual(evidence.readback,evidence.backup.data);
 assert(evidence.rejected);assert.deepEqual(evidence.unchanged,evidence.backup.data);
 const downloadPromise=page.waitForEvent('download',{timeout:15000});
 await page.locator('#backupExport').click();
 const download=await downloadPromise;
 const downloaded=JSON.parse(await readFile(await download.path(),'utf8'));
 assert.deepEqual(downloaded.data,evidence.backup.data);
 await page.locator('#backupFile').setInputFiles({name:'uma-test-backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(downloaded))});
 await page.locator('#backupRestore').click();
 await page.getByText('復元追加 0件／同一 2件',{exact:true}).waitFor({timeout:15000});
 await ctx.close();ctx=null;
 ctx=await launch();page=await openPopup();
 const after=await page.evaluate(async()=>{const {raceStorage}=await import(chrome.runtime.getURL("race-storage.mjs"));return raceStorage.get(null)});
 assert.deepEqual(after,evidence.backup.data);
 console.log("IndexedDB migration, original retained, new writes, export download, restore UI, transaction rollback and full browser restart passed");
}finally{if(ctx)await ctx.close();await rm(root,{recursive:true,force:true})}
