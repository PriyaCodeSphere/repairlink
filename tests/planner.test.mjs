import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {compareOptions,fetchCatalog} from '../src/shared/planner.js';
const workshop=JSON.parse(await readFile('src/catalogs/fixworks.json'));
const parts=JSON.parse(await readFile('src/catalogs/partsloop.json'));
const request={appliance:'washer',model:'AquaWash W100',symptom:'not-draining',budgetCents:15000,condition:'any',fulfillment:'collection'};
test('includes labor, exact compatible part and collection, with no double counting',()=>{
 const r=compareOptions(request,workshop,parts);
 assert.deepEqual(r.options.map(o=>o.totalCents),[12500,14500]);
 assert.deepEqual(r.options.map(o=>o.remainingCents),[2500,500]);
 assert.ok(r.options.every(o=>o.withinBudget));
});
test('budget boundaries use integer cents and retain over-budget alternatives',()=>{
 const r=compareOptions({...request,budgetCents:12500},workshop,parts);
 assert.deepEqual(r.options.map(o=>o.withinBudget),[true,false]);
 assert.equal(compareOptions({...request,budgetCents:0},workshop,parts).options.filter(o=>o.withinBudget).length,0);
});
test('drop-off removes collection and condition filters parts',()=>{
 const r=compareOptions({...request,fulfillment:'dropoff',condition:'New'},workshop,parts);
 assert.equal(r.options.length,1);assert.equal(r.options[0].totalCents,12000);
});
test('unknown exact model, wrong symptom and unavailable condition never fabricate a match',()=>{
 for(const change of [{model:'AquaWash W10'},{symptom:'leaking'},{appliance:'vacuum',model:'DustAway V5',symptom:'brush-stopped',condition:'Refurbished'}]){
  assert.equal(compareOptions({...request,...change},workshop,parts).options.length,0);
 }
});
test('out-of-stock compatible parts are excluded',()=>{
 const unavailable=structuredClone(parts);unavailable.parts.forEach(p=>p.stock=0);
 assert.equal(compareOptions(request,workshop,unavailable).options.length,0);
});
test('invalid budgets and transport are refused',()=>{
 for(const budgetCents of [-1,NaN,Infinity,1.5,1000001])assert.equal(compareOptions({...request,budgetCents},workshop,parts).ok,false);
 assert.equal(compareOptions({...request,fulfillment:'teleport'},workshop,parts).ok,false);
});
test('dishwasher and vacuum scenarios use their own compatible parts',()=>{
 const d=compareOptions({...request,appliance:'dishwasher',model:'ClearDish D10',symptom:'poor-cleaning'},workshop,parts);
 assert.deepEqual(d.options.map(o=>o.totalCents),[9800,11000]);
 const v=compareOptions({...request,appliance:'vacuum',model:'DustAway V5',symptom:'brush-stopped'},workshop,parts);
 assert.equal(v.options[0].totalCents,6700);
});
test('catalog requests omit credentials and do not send form values',async()=>{
 let called;
 await fetchCatalog('https://partner.example',async(...args)=>{called=args;return {ok:true,json:async()=>({name:'sample'})};});
 assert.equal(String(called[0]),'https://partner.example/catalog.json');
 assert.equal(called[1].credentials,'omit');
 assert.equal(called[1].body,undefined);
 await assert.rejects(fetchCatalog('https://partner.example',async()=>({ok:false,status:503})),/503/);
});

test('malformed partner pricing and stock never produce an estimate',()=>{
 for(const change of [{priceCents:-100},{priceCents:'3500'},{stock:-1},{models:null}]){
  const bad=structuredClone(parts);Object.assign(bad.parts[0],change);
  assert.equal(compareOptions(request,workshop,bad).ok,false);
 }
});
