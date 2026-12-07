import {chromium} from "playwright";
import assert from "node:assert/strict";
import {mkdtemp,cp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
const root=await mkdtemp(path.join(tmpdir(),"uma-learning-")),ext=path.join(root,"extension");let ctx;
try{
 await cp("extension",ext,{recursive:true});
 ctx=await chromium.launchPersistentContext(path.join(root,"profile"),{channel:"chromium",headless:true,args:["--disable-extensions-except="+ext,"--load-extension="+ext]});
 const worker=ctx.serviceWorkers()[0]||await ctx.waitForEvent("serviceworker",{timeout:15000});
 const page=await ctx.newPage();
 await page.goto("chrome-extension://"+new URL(worker.url()).host+"/learning.html");
 await page.evaluate(async()=>{
  const {raceStorage}=await import(chrome.runtime.getURL("race-storage.mjs"));
  const data={};
  for(let d=1;d<=10;d++){
   const date="2026-10-"+String(d).padStart(2,"0"),races=[];
   for(let race=1;race<=5;race++){
    const base={date,venue:"中山",race,observedAt:date+"T04:00:00Z",source:"https://www.jra.go.jp/JRADB/accessD.html?CNAME=fixture"};
    const entries=[1,2,3,4].map(number=>({number,horse:"馬"+number,withdrawn:false,age:2+number,assignedWeight:57,currentWeight:480,previous:[]}));
    races.push({...base,time:"15:30"});
    data["entries:"+date+":"+race]={...base,entries};
    data["result:"+date+":"+race]={...base,source:"https://www.jra.go.jp/JRADB/accessS.html?CNAME=fixture",observedAt:date+"T07:00:00Z",status:"observed_result",entries:entries.map(e=>({horse:e.number,name:e.horse,rank:5-e.number}))};
   }
   data["schedule:"+date]={date,source:"https://www.jra.go.jp/keiba/",observedAt:date+"T03:00:00Z",races};
  }
  await raceStorage.set(data);
  await chrome.storage.local.set({"uma-research-model":{legacy:true}});
 });
 const learn=async()=>{
  await page.locator("#learn").click();
  await page.waitForFunction(()=>document.querySelector("#status").textContent==="研究モデルを履歴に保存しました（自動採用なし）"&&!document.querySelector("#learn").disabled,null,{timeout:30000});
  return JSON.parse(await page.locator("#output").textContent());
 };
 const a=await learn();assert.equal(a.report.split.train,40);assert.equal(a.report.split.test,10);assert.equal(a.report.comparison.status,"unavailable");
 assert(a.report.evaluation.top3Nll<a.report.evaluation.uniformTop3Nll);
 const b=await learn();assert.notEqual(a.id,b.id);assert.equal(b.report.comparison.status,"insufficient");
 await page.reload();
 await page.waitForFunction(()=>{try{return JSON.parse(document.querySelector("#history").textContent).length===2}catch{return false}},null,{timeout:15000});
 const out=await page.evaluate(async()=>{const {listModels}=await import(chrome.runtime.getURL("model-history.mjs"));return {history:await listModels(chrome.storage.local),legacy:(await chrome.storage.local.get("uma-research-model"))["uma-research-model"]}});
 assert.equal(out.history.length,2);assert.deepEqual(out.history.find(x=>x.id===a.id),a);assert.deepEqual(out.legacy,{legacy:true});
 console.log("MODEL_HISTORY_EVIDENCE",JSON.stringify({train:a.report.split.train,test:a.report.split.test,history:out.history.length,comparison:b.report.comparison.status,top3Nll:a.report.evaluation.top3Nll,uniform:a.report.evaluation.uniformTop3Nll}));
 console.log("Chromium local worker learning, history persistence, legacy retention and repeat holdout rejection passed on synthetic data");
}finally{if(ctx)await ctx.close();await rm(root,{recursive:true,force:true})}
