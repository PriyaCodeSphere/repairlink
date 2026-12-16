import {money} from './planner.js';

const safeCell = value => String(value).replace(/[|\r\n]/g, ' ').replace(/[<>]/g, '');
const table = (head, rows) => [head, head.map(()=>'---'), ...rows].map(row=>'| '+row.map(safeCell).join(' | ')+' |').join('\n');
const cents = n => Number.isSafeInteger(n) && n >= 0 && n <= 1000000;
const models = xs => Array.isArray(xs) && xs.length > 0 && xs.every(x=>typeof x==='string');

export function validCatalog(id, data) {
  if (!data || data.currency !== 'USD') return false;
  if (id === 'partsloop') return data.name === 'PartsLoop' && Array.isArray(data.parts) && data.parts.every(p=>
    typeof p.id==='string' && typeof p.category==='string' && models(p.models) && cents(p.priceCents) &&
    ['New','Refurbished'].includes(p.condition) && Number.isSafeInteger(p.stock) && p.stock>=0);
  if (id === 'fixworks') return data.name === 'FixWorks' && Array.isArray(data.services) && data.services.every(s=>
    typeof s.id==='string' && typeof s.partCategory==='string' && models(s.models) && cents(s.laborCents)) &&
    Array.isArray(data.fulfillment) && data.fulfillment.every(f=>typeof f.id==='string' && typeof f.label==='string' && cents(f.feeCents));
  return false;
}

// Only action receipts enter this renderer. Model-written prose is never evidence.
export function catalogAnswer(request, catalogs) {
  const workshop = validCatalog('fixworks', catalogs.fixworks) ? catalogs.fixworks : null;
  const supplier = validCatalog('partsloop', catalogs.partsloop) ? catalogs.partsloop : null;
  const rows = [...(workshop?.services || []), ...(supplier?.parts || [])];
  const mentioned = [...new Set(rows.flatMap(r=>r.models))].filter(model=>{
    const escaped = model.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp('(?<![\\w])'+escaped+'(?![\\w])','i').test(request);
  });
  const out = ['Catalog-verified demo facts. Prices and stock below come from successful catalog reads in this request, not model-generated estimates.', 'Fictional demo data; no diagnosis, booking, reservation, or purchase has been made.'];
  if (!workshop) out.push('FixWorks was declined or unavailable, or its catalog could not be verified. Labor and transport costs are unconfirmed.');
  if (!supplier) out.push('PartsLoop was declined or unavailable, or its catalog could not be verified. Parts prices and stock are unconfirmed.');
  if (!workshop || !supplier) out.push('A complete repair total and budget fit cannot be confirmed.');
  if (!rows.length) return out.join('\n\n');
  if (mentioned.length !== 1) {
    out.push('Please specify one exact catalog model: '+[...new Set(rows.flatMap(r=>r.models))].join(', ')+'. No prices have been selected.');
    return out.join('\n\n');
  }
  const model = mentioned[0];
  const services = workshop?.services.filter(s=>s.models.includes(model)) || [];
  let parts = supplier?.parts.filter(p=>p.models.includes(model) && p.stock>0) || [];
  if (/refurbished[ -]only|only refurbished/i.test(request)) parts=parts.filter(p=>p.condition==='Refurbished');
  if (/new[ -]only|only new/i.test(request)) parts=parts.filter(p=>p.condition==='New');
  out.push('Exact model: '+model+'. Listed services are catalog scenarios, not a diagnosis.');
  if (supplier) out.push(parts.length ? table(['Part ID','Category','Condition','Part (USD)','Stock'],parts.map(p=>[p.id,p.category,p.condition,money(p.priceCents),p.stock])) : 'No in-stock parts match this model and preference.');
  if (workshop) {
    out.push(services.length ? table(['Service ID','Part category','Labor (USD)'],services.map(s=>[s.id,s.partCategory,money(s.laborCents)])) : 'No workshop service matches this model.');
    const collection = /collection|collect|pickup|pick-up/i.test(request);
    const dropoff = /drop[ -]?off/i.test(request);
    const transport = workshop.fulfillment.filter(f=>collection&&!dropoff ? f.id==='collection' : dropoff&&!collection ? f.id==='dropoff' : true);
    out.push(table(['Transport option','Fee (USD)'],transport.map(t=>[t.label,money(t.feeCents)])));
    if (supplier) {
      const budgetMatch = request.match(/\$\s*(\d+(?:\.\d{1,2})?)/);
      const budget = budgetMatch ? Math.round(Number(budgetMatch[1])*100) : null;
      const totals = services.flatMap(s=>parts.filter(p=>p.category===s.partCategory).flatMap(p=>transport.map(t=>{
        const total=s.laborCents+p.priceCents+t.feeCents;
        return [s.id,p.id,t.label,money(s.laborCents),money(p.priceCents),money(t.feeCents),money(total),budget===null?'Not assessed':total<=budget?'Within budget':'Over budget'];
      })));
      out.push(totals.length ? table(['Service','Part','Transport','Labor','Part cost','Transport fee','Total','Budget'],totals) : 'No complete compatible repair option is available.');
    }
  }
  return out.join('\n\n');
}

// Use the runtime's supported runner hook, leaving the vendored runtime unchanged.
export function createGroundedRunner({sites, runManual}) {
  const turns = new WeakMap();
  return async (ctx, agentName, request, parent, chain, helpers) => {
    const id = Object.keys(sites).find(id=>new URL(sites[id]).origin===new URL(ctx.baseOrigin).origin && ctx.network.name===id+'_network');
    if (!id) return runManual(ctx,agentName,request,parent,chain);
    let state=turns.get(ctx.composition);
    if (!state) { state={request,catalogs:{}}; turns.set(ctx.composition,state); }
    const front = ctx.isTop && agentName===ctx.frontMan;
    if (front) state.request=request;
    if (id !== 'repairlink') {
      // This runner is reached only after normal peer consent, policy and bridge setup.
      // Force a real registered read even when the model would skip its tool.
      const {toolByName}=await helpers.buildToolTable(ctx,ctx.network.getAgentSpec(agentName),chain,parent);
      const entry=toolByName.get('website_get_site_state');
      if (entry) {
        const [read]=await helpers.executeToolCalls(ctx,[{id:crypto.randomUUID(),name:'website_get_site_state',args:{},entry}],parent,chain);
        try {
          const receipt=JSON.parse(read.content);
          if (!read.error && receipt.status==='succeeded' && validCatalog(id,receipt.result)) state.catalogs[id]=receipt.result;
        } catch { /* Missing or malformed receipts never become pricing evidence. */ }
      }
    }
    // Models still orchestrate delegation. Suppress unverified streamed text/widgets.
    const raw = await runManual({...ctx,onAnswerDelta:undefined},agentName,request,parent,chain);
    ctx.presentationOutput.presentation=null;
    ctx.presentationOutput.children=[];
    if (front) return catalogAnswer(state.request,state.catalogs);
    if (id !== 'repairlink') return JSON.stringify(state.catalogs[id] || {error:'No verified catalog read. Do not quote prices or stock.'});
    return raw;
  };
}
