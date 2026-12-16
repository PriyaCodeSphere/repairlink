import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {catalogAnswer,createGroundedRunner} from '../src/shared/grounding.js';
const partsloop=JSON.parse(await readFile('src/catalogs/partsloop.json'));
const fixworks=JSON.parse(await readFile('src/catalogs/fixworks.json'));
const request='AquaWash W100 not draining, under $150 including collection and return';

test('parts-only answer uses exact catalog IDs and prices without invented workshop costs',()=>{
 const text=catalogAnswer(request,{partsloop});
 assert.match(text,/pump-refurb.*\$35\.00/);assert.match(text,/pump-new.*\$55\.00/);
 assert.doesNotMatch(text,/P1001|159\.99|99\.99|hose|\$65|\$125|\$145/);
 assert.match(text,/complete repair total and budget fit cannot be confirmed/);
});
test('both catalogs calculate integer-cent totals and budget status',()=>{
 const text=catalogAnswer(request,{partsloop,fixworks});
 assert.match(text,/\$125\.00/);assert.match(text,/\$145\.00/);
 assert.match(text,/Within budget/);
 assert.match(catalogAnswer(request.replace('$150','$100'),{partsloop,fixworks}),/Over budget/);
});
test('denied, malformed and unknown-model catalogs fail closed',()=>{
 assert.doesNotMatch(catalogAnswer(request,{}),/\$\d/);
 assert.doesNotMatch(catalogAnswer(request,{partsloop:{...partsloop,parts:[{...partsloop.parts[0],priceCents:NaN}]}}),/\$\d/);
 assert.doesNotMatch(catalogAnswer('AquaWash W1000',{partsloop}),/\$\d/);
 assert.doesNotMatch(catalogAnswer(request,{fixworks}),/\$35|\$55|\$125|\$145/);
});
test('runner overrides hallucinated prose/widgets, forces a registered read, and never reuses earlier-turn evidence',async()=>{
 const sites={partsloop:'https://parts.test',repairlink:'https://repair.test'};
 let reads=0;
 const runManual=async ctx=>{assert.equal(ctx.onAnswerDelta,undefined);ctx.presentationOutput.presentation={fake:'P1001 $159.99'};return 'P1001 $159.99';};
 const runner=createGroundedRunner({sites,runManual});
 const composition={};
 const context=(id,isTop=false,comp=composition)=>({baseOrigin:sites[id],network:{name:id+'_network',getAgentSpec:()=>({})},composition:comp,isTop,frontMan:id+'_assistant',presentationOutput:{children:[]}});
 const helpers={buildToolTable:async()=>({toolByName:new Map([['website_get_site_state',{}]])}),executeToolCalls:async()=>{reads++;return [{content:JSON.stringify({status:'succeeded',result:partsloop})}];}};
 const partner=context('partsloop');
 assert.match(await runner(partner,'partsloop_assistant',request,null,[],helpers),/pump-refurb/);
 assert.equal(reads,1);assert.equal(partner.presentationOutput.presentation,null);
 const text=await runner(context('repairlink',true),'repairlink_assistant',request,null,[],helpers);
 assert.match(text,/\$35\.00/);assert.doesNotMatch(text,/159\.99|P1001/);
 const next=await runner(context('repairlink',true,{}),'repairlink_assistant',request,null,[],helpers);
 assert.doesNotMatch(next,/\$35/);assert.match(next,/PartsLoop was declined or unavailable/);
});
