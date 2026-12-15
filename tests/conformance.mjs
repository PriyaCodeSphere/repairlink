import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';

// Faults are injected only into this isolated browser's responses, never the site.
const base = process.env.REPAIRLINK_TEST_URL || 'http://127.0.0.1:8080';
const output = 'artifacts/conformance';
await mkdir(output,{recursive:true});
const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
const evidence = [];
try {
 for (const scenario of ['invalid','cycle','budget','denied']) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const foreign = [];
  page.on('request',r=>{if(new URL(r.url()).origin!==new URL(base).origin)foreign.push(r.url());});
  await page.route(base+'/repairlink_network.network.json',async route=>{
   const response = await route.fetch();
   const net = await response.json();
   const front = net.tools.find(a=>a.name==='repairlink_assistant');
   if(scenario==='invalid') net.tools=[]; // no callable front agent
   if(scenario==='cycle') front.tools=[base+'/repairlink_network'];
   if(scenario==='denied') front.tools=['https://blocked.invalid/forbidden_network'];
   if(scenario==='budget') {
    front.tools=['repair_comparison'];
    front.max_steps=40; net.max_steps=40;
    net.tools.find(a=>a.name==='repair_comparison').tools=[];
   }
   await route.fulfill({response,json:net});
  });
  await page.goto(base);
  await page.click('#live-mode');
  if(scenario==='invalid') {
   await page.waitForFunction(()=>document.querySelector('#assistant-status').textContent.includes('could not load'));
   assert.equal(await page.evaluate(()=>!!window.__nsweb?.engine?.top?.network),false);
  } else {
   await page.waitForFunction(()=>window.__nsweb?.engine?.top?.network);
   await page.evaluate(async scenario=>{
    const {LlmClient}=await import('./runtime/llm.js');
    LlmClient.prototype.chat=async function({messages,tools}) {
     const results=messages.filter(m=>m.role==='tool');
     const exhausted=results.some(m=>m.content.includes('agent invocations was reached'));
     const next=tools?.find(t=>t.function.name!=='render_cruse');
     if(next&&!exhausted&&(scenario==='budget'||results.length===0))return {content:'',toolCalls:[{id:'fault_'+results.length,type:'function',function:{name:next.function.name,arguments:JSON.stringify({request:'Read-only conformance test'})}}],finishReason:'tool_calls'};
     return {content:results.map(m=>m.content).join('\n')||'No callable downstream network is available.',toolCalls:[],finishReason:'stop'};
    };
   },scenario);
   await page.evaluate(()=>{window.faultDone=false;window.__nsweb.engine.runTurn('Read-only conformance test').then(r=>{window.faultResult=r;window.faultDone=true;}).catch(e=>{window.faultError=e.message;window.faultDone=true;});});
   if(scenario==='denied') await page.getByRole('button',{name:'Allow',exact:true}).click();
   const expected = scenario==='cycle' ? /composition cycle/ : scenario==='budget' ? /safety limit/ : /agent operation failed/;
   await page.waitForFunction(pattern=>new RegExp(pattern).test(document.querySelector('#assistant-status').textContent),expected.source).catch(async error=>{console.log(await page.locator('#assistant').innerText()); console.log(JSON.stringify(await page.evaluate(()=>window.__nsweb.engine.trace.events)).slice(-4000)); throw error;});
   await page.waitForFunction(()=>window.faultDone);
   const trace=await page.evaluate(()=>window.__nsweb.engine.trace.events);
   if(scenario==='cycle')assert.ok(trace.some(e=>e.kind==='composition_skip'));
   if(scenario==='budget')assert.ok(trace.some(e=>e.kind==='composition_limit'&&/24 agent invocations/.test(e.reason)));
   if(scenario==='denied')assert.match(JSON.stringify(trace),/allowed_peers|refusing to contact/);
   await writeFile(output+'/'+scenario+'-trace.json',JSON.stringify(trace,null,2));
  }
  assert.deepEqual(foreign,[],'Rejected operations must not contact another origin');
  const status=await page.locator('#assistant-status').innerText();
  await page.screenshot({path:output+'/'+scenario+'.png',fullPage:true});
  evidence.push({scenario,status,foreignRequests:foreign.length,passed:true});
  await context.close();
  console.log('PASS '+scenario+': stopped with a visible message and no third-party contact');
 }
 await writeFile(output+'/results.json',JSON.stringify({base,model:'scripted',checks:evidence},null,2));
} finally {await browser.close();}
