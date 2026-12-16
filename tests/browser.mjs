import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
const production=process.env.REPAIRLINK_TEST_PRODUCTION==='true';
const sites=JSON.parse(await readFile(production?'config/production.json':'config/sites.json'));
const output=production?'artifacts/production':'artifacts';
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
const context=await browser.newContext({viewport:{width:1440,height:1050},acceptDownloads:true});
const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
const partnerRequests=[];page.on('request',r=>{if([sites.fixworks,sites.partsloop].includes(new URL(r.url()).origin))partnerRequests.push(r);});
try{
 await page.goto(sites.repairlink);
 await page.locator('.appliance-choice').first().waitFor();
 assert.equal(partnerRequests.length,0,'No partner requests before consent');
 await page.screenshot({path:output+'/repairlink-desktop.png',fullPage:true});
 await page.click('#compare');assert.equal(partnerRequests.length,0,'Unapproved comparison sends nothing');
 await page.check('#catalog-consent');await page.click('#compare');
 await page.waitForFunction(()=>document.querySelectorAll('.result-card').length===2);
 assert.match(await page.locator('#results').innerText(),/\$125.00/);
 assert.match(await page.locator('#results').innerText(),/\$145.00/);
 assert.equal(partnerRequests.filter(r=>r.url().endsWith('/catalog.json')).length,2);
 const dlPromise=page.waitForEvent('download');await page.locator('.result-card button').first().click();const dl=await dlPromise;await dl.saveAs(output+'/'+dl.suggestedFilename());
 await page.screenshot({path:output+'/repairlink-results.png',fullPage:true});
 await page.fill('#budget','100');await page.locator('#budget').blur();
 assert.equal(await page.locator('#results-section').isVisible(),false,'Old results invalidated');
 await page.click('#compare');await page.waitForFunction(()=>document.querySelectorAll('.budget-fail').length===2);
 await page.getByRole('button',{name:'Vacuum cleaner',exact:true}).click();await page.selectOption('#condition','Refurbished');await page.click('#compare');await page.locator('.empty-state').waitFor();assert.match(await page.locator('.empty-state').innerText(),/No in-stock/);
 await page.getByRole('button',{name:'Washing machine',exact:true}).click();await page.selectOption('#condition','any');
 await page.route(sites.fixworks+'/catalog.json',route=>route.abort());await page.click('#compare');await page.waitForFunction(()=>document.querySelector('#results-count').textContent==='NO COMPLETE ESTIMATE');assert.match(await page.locator('#results-summary').innerText(),/could not be read/);await page.unroute(sites.fixworks+'/catalog.json');
 await page.setViewportSize({width:390,height:844});await page.goto(sites.repairlink);await page.locator('.appliance-choice').first().waitFor();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Mobile page must not overflow horizontally');await page.screenshot({path:output+'/repairlink-mobile.png',fullPage:true});
 await page.setViewportSize({width:1440,height:1050});
 for(const [url,name] of [[sites.fixworks,'FixWorks'],[sites.partsloop,'PartsLoop']]){
   await page.goto(url);await page.locator('.catalog-item').first().waitFor();assert.match(await page.title(),new RegExp(name));await page.screenshot({path:output+'/'+name.toLowerCase()+'.png',fullPage:true});
 }
 await page.goto(sites.repairlink);await page.click('#live-mode');await page.waitForFunction(()=>window.__nsweb?.engine?.top);
 assert.match(await page.locator('#assistant-status').innerText(),/chosen AI provider/);
 await page.screenshot({path:output+'/repairlink-assistant.png',fullPage:true});
 // Script only the model boundary. Real runtime, consent UI, cross-origin fetches,
 // partner compilation and hidden action bridges all remain in use.
 const scriptedTurn = async()=>{
   const {LlmClient}=await import('./runtime/llm.js');
   LlmClient.prototype.chat=async function({messages,tools}){
     const called=new Set(messages.filter(m=>m.role==='tool').map(m=>m.name));
     const next=tools?.find(t=>t.function.name!=='render_cruse'&&!called.has(t.function.name));
     if(next)return {content:'',toolCalls:[{id:'test_'+next.function.name,type:'function',function:{name:next.function.name,arguments:JSON.stringify(next.function.name==='website_get_site_state'?{}:{request:'AquaWash W100 not draining; give compatible parts or labor and collection prices.'})}}],finishReason:'tool_calls',usage:null};
     return {content:messages.filter(m=>m.role==='tool').map(m=>m.content).join('\n'),toolCalls:[],finishReason:'stop',usage:null};
   };
   window.testDone=false;
   window.__nsweb.engine.runTurn('Compare AquaWash W100 repair and parts with collection under $150.').then(result=>{window.testResult=result;window.testDone=true;}).catch(e=>{window.testError=e.message;window.testDone=true;});
 };
 const beforeLive = partnerRequests.length;
 await page.evaluate(scriptedTurn);
 await page.getByRole('button',{name:'Allow',exact:true}).waitFor({timeout:20000});
 assert.equal(partnerRequests.length,beforeLive,'No live partner contact before consent');
 await page.screenshot({path:output+'/repairlink-consent.png',fullPage:true});
 await page.getByRole('button',{name:'Allow',exact:true}).click();
 await page.getByRole('button',{name:'Allow',exact:true}).waitFor({timeout:20000});
 await page.getByRole('button',{name:'Allow',exact:true}).click();
 await page.waitForFunction(()=>window.testDone,{},{timeout:30000});
 const live=await page.evaluate(()=>({result:window.testResult,error:window.testError,trace:window.__nsweb.engine.trace.events}));
 assert.match(JSON.stringify(live.trace),/repair_comparison/,'Internal comparison agent must execute');
 assert.equal(live.error,undefined);const raw=JSON.stringify(live.result);assert.match(raw,/pump-refurb/);assert.match(raw,/washer-drain/);
 for(const r of partnerRequests){assert.equal(r.headers().authorization,undefined,'No API key sent to partner');}
 await writeFile(output+'/runtime-integration.json',JSON.stringify(live,null,2));
 // A fresh tab session must also honor refusal, without fetching either partner.
 await page.goto(sites.repairlink);await page.click('#live-mode');await page.waitForFunction(()=>window.__nsweb?.engine?.top);
 const beforeDecline=partnerRequests.length;
 await page.evaluate(scriptedTurn);
 await page.getByRole('button',{name:'Decline',exact:true}).click();
 await page.getByRole('button',{name:'Decline',exact:true}).click();
 await page.waitForFunction(()=>window.testDone,{},{timeout:30000});
 assert.equal(partnerRequests.length,beforeDecline,'Declined partners are never contacted');
 const declined=await page.evaluate(()=>JSON.stringify(window.testResult));
 assert.match(declined,/declined/i);
 // Reproduce the reported failure: workshop refused, supplier allowed, and the
 // model invents P1001/$159.99 at every final-answer boundary.
 await page.evaluate(async()=>{
   const {LlmClient}=await import('./runtime/llm.js');
   const original=LlmClient.prototype.chat;
   LlmClient.prototype.chat=async function(args){
     const result=await original.call(this,args);
     if(!result.toolCalls.length) result.content='P1001 new drain pump $159.99, P1002 refurbished $99.99, P1015 drain hose $49.99';
     return result;
   };
   window.testDone=false;
   window.__nsweb.engine.runTurn('Compare AquaWash W100 not draining with collection under $150.').then(result=>{window.testResult=result;window.testDone=true;});
 });
 const beforePartial=partnerRequests.length;
 await page.getByRole('button',{name:'Decline',exact:true}).click();
 await page.getByRole('button',{name:'Allow',exact:true}).click();
 await page.waitForFunction(()=>window.testDone,{},{timeout:30000});
 const partial=await page.evaluate(()=>window.testResult);
 assert.match(partial.text,/pump-refurb.*\$35\.00/);
 assert.match(partial.text,/pump-new.*\$55\.00/);
 assert.doesNotMatch(partial.text,/P1001|P1002|P1015|159\.99|99\.99|49\.99|\$125|\$145/);
 assert.match(partial.text,/Labor and transport costs are unconfirmed/);
 assert.equal(partnerRequests.slice(beforePartial).filter(r=>new URL(r.url()).origin===sites.fixworks).length,0);
 assert.ok(!partial.presentation,'Unverified model tables must not be rendered');
 await writeFile(output+'/grounding-regression.json',JSON.stringify({scenario:'FixWorks declined; PartsLoop allowed; injected false model prices',result:partial},null,2));
 assert.deepEqual(errors,[]);
 console.log('PASS: consent, catalog comparison, budgets, downloads, no-match, partner failure, mobile, partner pages, live runtime and cross-origin action bridges.');
}finally{await browser.close();}
