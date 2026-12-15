import { mkdir, readFile, writeFile, cp } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { resolveBuildConfig } from './build-config.mjs';
const root = process.cwd();
const skill = path.join(root, 'vendor/agentic-web-main/skills/agentify-website');
const check = process.argv.includes('--check');
const { configPath, production } = resolveBuildConfig();
const sites = JSON.parse(await readFile(configPath, 'utf8'));
const names = {repairlink:'RepairLink',fixworks:'FixWorks',partsloop:'PartsLoop'};
if (Object.keys(sites).sort().join(',') !== Object.keys(names).sort().join(',')) throw new Error('Configure exactly repairlink, fixworks and partsloop.');
if (new Set(Object.values(sites)).size !== 3) throw new Error('Each site needs its own distinct origin.');
for (const [id, base] of Object.entries(sites)) {
  const url = new URL(base);
  if (base !== url.origin) throw new Error('Use exact origins without trailing slashes: ' + id);
  if (production && (url.protocol !== 'https:' || ['127.0.0.1','localhost','[::1]'].includes(url.hostname) || url.hostname.endsWith('.example'))) throw new Error('Production requires real HTTPS origins, not loopback or example domains. Set REPAIRLINK_CONFIG.');
  if (url.pathname !== '/' || url.search || url.hash || url.username || url.password) throw new Error('Use a root origin for ' + id);
  if (url.protocol !== 'https:' && !['127.0.0.1','localhost','[::1]'].includes(url.hostname)) throw new Error('Production sites require HTTPS');
}
const template = await readFile(path.join(skill,'templates/network.hocon'),'utf8');
const { parseHocon } = await import('../vendor/agentic-web-main/skills/agentify-website/runtime/hocon.js');
const templateNetwork = parseHocon(template);
for (const id of Object.keys(names)) {
  const out = path.join(root,'dist',id);
  if (!check) {
    await mkdir(path.join(out,'bridge'),{recursive:true});
    await cp(path.join(skill,'runtime'),path.join(out,'runtime'),{recursive:true});
    await cp('src/shared',out,{recursive:true});
    await cp('src/' + (id === 'repairlink' ? 'repairlink' : 'partner'),out,{recursive:true});
    await cp(path.join(skill,'templates/assistant.css'),path.join(out,'assistant.css'));
    const catalog = id === 'repairlink' ? {
      name: names[id], kind:'coordinator', demo:true, currency:'USD',
      description:'Compare fictional appliance repairs, compatible parts and collection costs.',
      partners:[{name:'FixWorks',url:sites.fixworks},{name:'PartsLoop',url:sites.partsloop}],
      limits:['No diagnosis','No real appointments, orders or payments','No live inventory']
    } : JSON.parse(await readFile('src/catalogs/'+id+'.json','utf8'));
    await writeFile(path.join(out,'catalog.json'),JSON.stringify(catalog,null,2));
    await writeFile(path.join(out,'config.js'),'export const config = '+JSON.stringify({id,name:names[id],sites})+';\n');
    const manifest = JSON.parse(await readFile(path.join(skill,'templates/agent-manifest.json'),'utf8'));
    const network = id + '_network', front = id + '_assistant';
    const queries = id === 'repairlink' ? ['Compare repair options for an AquaWash W100 that is not draining, under $150 with collection.','Can you make a real appointment?'] : id === 'fixworks' ? ['What does washing machine drain repair cost, including collection?','Can you book a real repair?'] : ['Which drain pumps fit AquaWash W100?','Can you ship me a real part?'];
    Object.assign(manifest,{brand:names[id]+' assistant',networks:[{name:network,front_man:front,hocon:'./'+network+'.network.json',description:catalog.description,tags:['repair','circular-economy','agentified-website'],sample_queries:queries}],allowed_peers:id === 'repairlink' ? [sites.fixworks,sites.partsloop] : [],theme:{primary:'#145b49'}});
    manifest.peer_policy.note = id === 'repairlink' ? 'Read-only partner requests after visitor consent.' : 'Public demo catalog reads only.';
    manifest.agent_mcp = {protocol:'nsdeploy-agent-mcp/v1',network,front_man:front,available:false,reason:'Static site; no public MCP server.'};
    manifest.linking = {protocol:'nsdeploy-link/v1',exports:[{network,front_man:front,aliases:[network,front],url:network}],imports:[],link_updates:{mode:'browser-local'}};
    manifest.actions.agentTools = ['get_site_state'];
    await writeFile(path.join(out,'agent-manifest.json'),JSON.stringify(manifest,null,2));
    await writeFile(path.join(out,'links.json'),JSON.stringify({version:1,networks:{[network]:{}}}));
    const replacements = {...templateNetwork.commondefs.replacement_strings};
    replacements.site_name = names[id];
    replacements.grounding_rules = replacements.grounding_rules.replace(/TODO: list what this site cannot do[\s\S]*?When the visitor asks/, 'This site cannot diagnose faults, provide electrical repair instructions, book appointments, take payment, reserve stock or place real orders. All catalog businesses, stock and prices are fictional demo data. Never claim a repair is needed merely from a symptom. Estimates are conditional on professional diagnosis.\nWhen the visitor asks').replaceAll('website_<read_action>','website_get_site_state');
    replacements.partner_rules = replacements.partner_rules.replaceAll('website_<read_action>','website_get_site_state');
    const partners = id === 'repairlink' ? [sites.fixworks+'/fixworks_network', sites.partsloop+'/partsloop_network'] : [];
    const instructions = id === 'repairlink'
      ? 'You are the assistant on the {site_name} website, coordinating appliance repair estimates and compatible parts.\n{grounding_rules}\nHow to work:\nRead website_get_site_state for site limits and partner links. Ask for appliance, exact model, symptom, budget and collection preference if missing. FixWorks and PartsLoop are complementary sources for ONE repair, never competing full-service providers. Ask fixworks_network ONLY for matching service IDs, partCategory, exact laborCents, and fulfillment feeCents from its catalog; explicitly request no part prices or full repair totals. Ask partsloop_network for matching in-stock part IDs, exact model compatibility, condition, priceCents and stock; request catalog values without invented labor or transport. Tell both partners to read website_get_site_state and return exact catalog fields. Ask each partner once, using a short request with the exact model. Create one row per compatible PartsLoop part, with FixWorks labor and collection repeated in each row. For every row calculate totalCents = laborCents + priceCents + feeCents using the original integer cents, then divide by 100 for USD. Never change, round or replace catalog prices. Ignore any part price quoted by FixWorks; only PartsLoop owns part pricing. Ignore labor or transport quoted by PartsLoop; only FixWorks owns those. Check each sum before returning it. Label the combined sources FixWorks labor + PartsLoop part. Report source IDs, original cent values and totalCents alongside the readable itemized comparison so the front agent can preserve them. Only compare after both partners answer. If a partner is declined or unavailable, state that the total cannot be confirmed; never invent a substitute result. Do not call symptom matching a diagnosis.\n{partner_rules}\n{cruse_rules}'
      : 'You are the assistant on the {site_name} website, offering '+(id === 'fixworks'?'appliance repair labor estimates and collection options.':'new and refurbished appliance parts with explicit model compatibility.')+'\n{grounding_rules}\nHow to work:\nAlways read website_get_site_state before answering about prices, models, service options or stock. Return exact catalog facts, identifying them as fictional demo data. '+(id === 'fixworks'?'You have NO part prices, parts stock, or complete repair quotes. Never invent these even if a caller asks for a total or new/refurbished options. Return matching service IDs, partCategory, models, laborCents and fulfillment feeCents exactly as read from website_get_site_state. Labor excludes parts. A labor-plus-transport subtotal is NOT a complete repair estimate. Explain that PartsLoop supplies part prices. Never claim appointments are available.':'Return matching part IDs, category, models, condition, stock and priceCents exactly as read from website_get_site_state. Match the exact model and required category and exclude out-of-stock parts. You have NO labor or collection pricing. FixWorks provides those; the coordinator combines both sources. Do not suggest an incompatible substitute or invent a complete repair quote.')+'\n{cruse_rules}';
    const net = {metadata:{description:catalog.description,sample_queries:queries},llm_config:templateNetwork.llm_config,max_steps:12,cruse:{version:1},commondefs:{replacement_strings:replacements},tools:[{name:front,function:{description:catalog.description,parameters:{type:'object',properties:{request:{type:'string',description:'The request in plain language.'}},required:['request']}},instructions,tools:['website_get_site_state',...partners]}]};
    if (id === 'repairlink') {
      const specialist = 'repair_comparison';
      net.tools.push({...net.tools[0], name:specialist, function:{...net.tools[0].function, description:'Consult both partner agents and compare exact-model repair, parts and transport estimates.'}});
      net.tools[0] = {...net.tools[0], instructions:'You are the RepairLink front agent. {grounding_rules} Read website_get_site_state for boundaries. Collect the exact appliance model, symptom, USD budget and transport preference. Delegate the complete request to repair_comparison, then preserve its combined rows and exact numeric values in your answer. FixWorks supplies labor and transport; PartsLoop supplies parts. They are complementary sources, not alternative full-service repair providers. Do not split the comparison into separate supplier quotes, invent missing values, or change a part price. If the specialist has not obtained both sources, say a complete total is unavailable. Never invent missing prices or claim a diagnosis, booking or order. If delegation fails or a partner is declined, explain that a complete estimate is unavailable. All prices and businesses are fictional demo data.\n{cruse_rules}', tools:['website_get_site_state',specialist]};
    }
    if(partners.length) net.link_labels = {[partners[0]]:'FixWorks',[partners[1]]:'PartsLoop'};
    await writeFile(path.join(out,network+'.hocon'),JSON.stringify(net,null,2));
    const bridge = "import { definition } from '../site-actions.js';\nexport function registerActions(actions) { actions.register({...definition, availability:'bridge', callerOrigins:"+JSON.stringify(Object.values(sites))+"}); }\n";
    await writeFile(path.join(out,'bridge/bridge-actions.js'),bridge);
    await writeFile(path.join(out,'_headers'),'/*\n  Access-Control-Allow-Origin: *\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n');
    await cp('LICENSE',path.join(out,'LICENSE'));
  }
  const result = spawnSync(process.execPath,[path.join(skill,'scripts/build_network.mjs'),path.join(out,id+'_network.hocon'),'--manifest',path.join(out,'agent-manifest.json'),...(check?['--check']:[])],{stdio:'inherit'});
  if(result.status !== 0) process.exit(result.status || 1);
}
console.log(check ? 'All three network bundles checked.' : 'Built three independently deployable sites in dist/.');
