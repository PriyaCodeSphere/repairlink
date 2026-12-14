import { config } from './config.js';
import { scenarios, compareOptions, money, fetchCatalog } from './planner.js';
import { startAssistant } from './site.js';
const $ = selector => document.querySelector(selector);
const icons = {
 washer:'<rect x="4" y="2" width="22" height="28" rx="3"/><path d="M4 9h22"/><circle cx="15" cy="19" r="7"/><path d="M8 6h3m9 0h2"/>',
 dishwasher:'<rect x="4" y="2" width="22" height="28" rx="3"/><path d="M4 9h22M8 6h3m9 0h2M9 15v9m6-9v9m6-9v9"/>',
 vacuum:'<path d="M17 4V2h6v3l-5 13m-4 0L9 8V3"/><rect x="7" y="17" width="15" height="9" rx="4"/><path d="M5 30h20M11 26v4m9-4v4"/>'
};
let scenario = scenarios[0], comparison = null, busy = false;
function el(tag, className, text){const node=document.createElement(tag);if(className) node.className=className;if(text!==undefined) node.textContent=text;return node;}
function option(value, text){const o=el('option','',text);o.value=value;return o;}
function invalidate(){
  comparison = null;
  $('#results-section').hidden=true;
  $('#results').replaceChildren();
  $('#plan-notice').replaceChildren();
  $('#activity-badge').textContent='Ready when you are';
  $('#activity').replaceChildren();
  log('Waiting for your comparison','Choose your options, allow catalog access, then compare.','waiting');
}
function choose(next){
  scenario=next;
  document.querySelectorAll('.appliance-choice').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===next.id)));
  $('#model').replaceChildren(...(next.id==='washer'?['AquaWash W100','AquaWash W200']:[next.model]).map(m=>option(m,m)));
  $('#symptom').replaceChildren(option(next.symptom,next.issue));
  invalidate();
}
for(const s of scenarios){
  const b=el('button','appliance-choice');b.type='button';b.dataset.id=s.id;b.setAttribute('aria-pressed',String(s===scenario));
  b.innerHTML='<svg viewBox="0 0 30 33" aria-hidden="true">'+icons[s.icon]+'</svg>';
  b.append(el('span','',s.label));b.addEventListener('click',()=>choose(s));$('#appliances').append(b);
}
$('#fixworks-link').href=config.sites.fixworks;
$('#partsloop-link').href=config.sites.partsloop;
$('#repair-form').addEventListener('change',()=>{if(!busy)invalidate();});
function log(title, detail, kind=''){
 const li=el('li',kind);li.append(el('span','activity-dot'));const copy=el('div');copy.append(el('strong','',title),el('small','',detail));li.append(copy);$('#activity').append(li);
}
async function compare(event){
 event.preventDefault(); if(busy)return;
 if(!$('#catalog-consent').checked)return;
 const request={appliance:scenario.id,model:$('#model').value,symptom:$('#symptom').value,budgetCents:Math.round(Number($('#budget').value)*100),condition:$('#condition').value,fulfillment:new FormData($('#repair-form')).get('fulfillment')};
 busy=true;$('#activity').replaceChildren();$('#results-section').hidden=true;$('#plan-notice').replaceChildren();
 const controls=[...$('#repair-form').elements];controls.forEach(c=>c.disabled=true);
 $('#compare').textContent='Reading partner catalogs…';$('#activity-badge').textContent='Connecting';
 log('Catalog access allowed','Public reads only. Your form values stay in this tab.');
 const results=await Promise.allSettled(['fixworks','partsloop'].map(async id=>{
   const start=performance.now();
   const catalog=await fetchCatalog(config.sites[id]);
   log(catalog.name+' catalog received',new URL('catalog.json',config.sites[id]+'/').href+' · '+Math.round(performance.now()-start)+' ms');
   return catalog;
 }));
 try{
   if(results.some(r=>r.status==='rejected')){
     results.forEach((r,i)=>{if(r.status==='rejected')log(['FixWorks','PartsLoop'][i]+' unavailable','Start the partner site and try again. No estimate was generated.','error');});
     $('#activity-badge').textContent='Connection incomplete';
     $('#results-section').hidden=false;$('#results-count').textContent='NO COMPLETE ESTIMATE';
     $('#results-summary').textContent='A partner catalog could not be read. We need both sources to calculate a complete estimate.';
     $('#results').replaceChildren(el('div','empty-state','Check that all three sites are running, then try again. We have not substituted cached or invented prices.'));
     return;
   }
   comparison=compareOptions(request,results[0].value,results[1].value);
   if(!comparison.ok)throw new Error(comparison.reason);
   log('Compatibility and totals checked',comparison.options.length+' matching options. Labor + parts + transport; no diagnosis or booking.');
   $('#activity-badge').textContent='Comparison complete';renderResults();
 }catch(error){
   comparison=null;log('Comparison could not finish',error.message,'error');$('#activity-badge').textContent='Needs attention';
   $('#results-section').hidden=false;$('#results-count').textContent='NO COMPLETE ESTIMATE';$('#results-summary').textContent=error.message;$('#results').replaceChildren();
 }finally{
   busy=false;controls.forEach(c=>c.disabled=false);$('#compare').innerHTML='Find my repair options <span>↗</span>';
   $('#results-section').scrollIntoView({behavior:'smooth',block:'start'});
 }
}
$('#repair-form').addEventListener('submit',compare);
function renderResults(){
 $('#results-section').hidden=false;const {options,request}=comparison;
 const count=options.filter(o=>o.withinBudget).length;
 $('#results-count').textContent=count+' WITHIN BUDGET';
 $('#results-summary').textContent=options.length ? request.model+' · '+money(request.budgetCents)+' budget. These are conditional demo estimates, not a diagnosis. A professional would need to confirm the fault and part.' : comparison.reason;
 $('#results').replaceChildren();
 if(!options.length){$('#results').append(el('div','empty-state',comparison.reason));return;}
 for(const [index,o] of options.entries()){
   const card=el('article','card result-card'+(index===0&&o.withinBudget?' recommended':''));
   const top=el('div','result-top');top.append(el('span','small-tag',index===0&&o.withinBudget?'LOWEST MATCHING ESTIMATE':'COMPATIBLE OPTION'),el('span','small-tag',o.part.condition));
   card.append(top,el('h3','',o.part.name),el('p','',o.service.title),el('div','price',money(o.totalCents)),el('span',o.withinBudget?'budget-pass':'budget-fail',o.withinBudget?money(o.remainingCents)+' under your budget':money(-o.remainingCents)+' over your budget'));
   const dl=el('dl');
   for(const [label,amount] of [['FixWorks · labor',o.service.laborCents],['PartsLoop · part',o.part.priceCents],[o.transport.label,o.transport.feeCents]])dl.append(el('dt','',label),el('dd','',money(amount)));
   card.append(dl,el('p','',o.service.turnaround+' illustrative turnaround · '+o.part.warranty+'. Sample stock: '+o.part.stock+'.'));
   const sources=el('p');sources.append(document.createTextNode('Sources: '));
   for(const id of ['fixworks','partsloop']){const a=el('a','text-link',id==='fixworks'?'FixWorks catalog':'PartsLoop catalog');a.href=config.sites[id]+'/catalog.json';a.target='_blank';a.rel='noopener';sources.append(a,document.createTextNode(' '));}
   card.append(sources);
   const download=el('button','button '+(index===0?'primary':'outline')+' full','Download demo repair plan ↗');download.type='button';download.addEventListener('click',()=>downloadPlan(o));card.append(download);$('#results').append(card);
 }
}
function downloadPlan(o){
 if(!comparison)return;
 const text=['REPAIRLINK — DEMO REPAIR PLAN','Generated: '+new Date().toISOString(),'Fictional businesses and sample catalog prices. No appointment, order, payment, reservation or diagnosis.', '', 'Model: '+comparison.request.model,'Symptom: '+scenario.issue,'Service: '+o.service.title,'Part: '+o.part.name+' ('+o.part.condition+')','Labor: '+money(o.service.laborCents),'Part: '+money(o.part.priceCents),o.transport.label+': '+money(o.transport.feeCents),'Total estimate: '+money(o.totalCents),'Budget: '+money(comparison.request.budgetCents),o.withinBudget?'Within budget':'Over budget','Pricing includes demo taxes and parts transfer to the workshop.','A professional diagnosis must confirm the actual fault and part.','','Sources:',config.sites.fixworks+'/catalog.json',config.sites.partsloop+'/catalog.json'].join('\n');
 const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));const a=el('a');a.href=url;a.download='repairlink-demo-plan.txt';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 const notice=$('#plan-notice');notice.className='plan-notice';notice.textContent='Your demo plan has been downloaded. No appointment was booked and no stock was reserved.';
}
async function openLive(event){event?.preventDefault();$('#assistant').hidden=false;$('#assistant').scrollIntoView({behavior:'smooth'});await startAssistant();}
$('#live-mode').addEventListener('click',openLive);$('#nav-assistant').addEventListener('click',openLive);
if(location.hash==='#assistant')openLive();
