import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {ActionRegistry} from '../dist/repairlink/runtime/actions.js';
import {AgentNetwork,validateNetwork} from '../dist/repairlink/runtime/kernel.js';
const {resolveBuildConfig}=await import('../scripts/build-config.mjs');
const sites=JSON.parse(await readFile(resolveBuildConfig().configPath));
for(const id of Object.keys(sites)){
 test(id+' network validates and exposes read-only catalog tools',async()=>{
   const manifest=JSON.parse(await readFile('dist/'+id+'/agent-manifest.json'));
   const net=JSON.parse(await readFile('dist/'+id+'/'+id+'_network.network.json'));
   const valid=validateNetwork(new AgentNetwork(net,id+'_network'));assert.equal(valid.errors?.length||0,0,JSON.stringify(valid));
   assert.equal(manifest.llm_router.mock,false);
   assert.deepEqual(manifest.actions.agentTools,['get_site_state']);
   const {registerActions}=await import('../dist/'+id+'/site-actions.js');
   const defs=[];registerActions({register:d=>defs.push(d)});
   assert.equal(defs.length,1);assert.equal(defs[0].effect,'read');
   const registry=new ActionRegistry();for(const d of defs)registry.register({base:sites[id],network:id+'_network'},d);
   const bridgeDefs=[];const bridge=await import('../dist/'+id+'/bridge/bridge-actions.js');bridge.registerActions({register:d=>bridgeDefs.push(d)});
   assert.equal(bridgeDefs[0].availability,'bridge');assert.deepEqual(bridgeDefs[0].callerOrigins,Object.values(sites));
   assert.equal(bridgeDefs[0].effect,'read');
 });
}
test('vendored browser runtime is copied byte-for-byte into all sites',async()=>{
 const root='vendor/agentic-web-main/skills/agentify-website/runtime';
 async function files(dir){const list=[];for(const e of await readdir(dir,{withFileTypes:true})){if(e.isDirectory())for(const f of await files(dir+'/'+e.name))list.push(e.name+'/'+f);else list.push(e.name);}return list;}
 const hash=b=>createHash('sha256').update(b).digest('hex');
 for(const file of await files(root)){const original=hash(await readFile(root+'/'+file));for(const id of Object.keys(sites))assert.equal(hash(await readFile('dist/'+id+'/runtime/'+file)),original,id+'/'+file);}
});

test('RepairLink publishes an internal comparison agent with the partner capabilities',async()=>{
 const net=JSON.parse(await readFile('dist/repairlink/repairlink_network.network.json'));
 const front=net.tools.find(a=>a.name==='repairlink_assistant');
 const specialist=net.tools.find(a=>a.name==='repair_comparison');
 assert.ok(front.tools.includes(specialist.name));
 assert.deepEqual(specialist.tools,['website_get_site_state',sites.fixworks+'/fixworks_network',sites.partsloop+'/partsloop_network']);
 assert.ok(!specialist.tools.includes(front.name),'Internal delegation is acyclic');
});
