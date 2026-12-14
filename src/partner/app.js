import {config} from './config.js';
import {readState} from './site-actions.js';
import {money} from './planner.js';
import {startAssistant} from './site.js';
const $=s=>document.querySelector(s);
function el(tag,cls,text){const e=document.createElement(tag);e.className=cls;e.textContent=text;return e;}
document.title=config.name+' — RepairLink network';
$('#brand').textContent=config.name+'.';$('#coordinator').href=config.sites.repairlink;
$('#assistant-title').textContent='Ask '+config.name;
try{
 const data=await readState();$('#headline').textContent=data.tagline;$('#description').textContent=data.description;$('#pricing').textContent=data.pricingNote;
 $('#kind').textContent=data.kind==='repair'?'THE NEIGHBORHOOD WORKSHOP':'THE PARTS SPECIALIST';
 for(const item of data.services||data.parts){
   const card=el('article','card catalog-item','');
   card.append(el('span','small-tag',data.kind==='repair'?'REPAIR SERVICE':item.condition+' · '+(item.stock?'Sample stock: '+item.stock:'Out of stock')),el('h3','',item.title||item.name),el('div','price',money(item.laborCents??item.priceCents)),el('p','',data.kind==='repair'?'Labor only; parts and collection extra.':'Includes demo taxes and transfer to FixWorks.'),el('p','','Compatible models: '+item.models.join(', ')),el('p','',item.warranty));
   if(item.turnaround)card.append(el('p','','Illustrative turnaround: '+item.turnaround+' · '+item.duration));
   $('#catalog').append(card);
 }
 if(data.fulfillment){$('#transport').hidden=false;for(const item of data.fulfillment){const card=el('article','card catalog-item','');card.append(el('h3','',item.label),el('div','price',money(item.feeCents)),el('p','',item.description));$('#transport-options').append(card);}}
}catch(error){$('#headline').textContent='The catalog is unavailable.';$('#catalog-status').textContent='Please reload to try again.';console.error(error);}
async function open(){ $('#assistant').hidden=false;$('#assistant').scrollIntoView({behavior:'smooth'});await startAssistant(); }
$('#ask').addEventListener('click',open);if(location.hash==='#assistant')open();
