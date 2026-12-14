import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { compareOptions } from '../src/shared/planner.js';

const local = process.argv.includes('--local');
const configPath = process.env.REPAIRLINK_CONFIG || (local ? 'config/sites.json' : 'config/production.json');
const sites = JSON.parse(await readFile(configPath, 'utf8'));
const ids = ['repairlink', 'fixworks', 'partsloop'];
if (Object.keys(sites).sort().join() !== [...ids].sort().join()) throw new Error('Configure all three sites.');
if (new Set(Object.values(sites)).size !== 3) throw new Error('Each site needs a distinct origin.');
for (const id of ids) {
  const url = new URL(sites[id]);
  if (url.origin !== sites[id]) throw new Error(id + ': use an exact origin without a trailing slash.');
  if (!local && (url.protocol !== 'https:' || ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) || url.hostname.endsWith('.example'))) throw new Error(id + ': a real public HTTPS origin is required.');
}
let failures = 0;
const catalogs = {};
for (const id of ids) {
  try {
    const base = sites[id];
    for (const resource of ['/', '/catalog.json', '/agent-manifest.json', '/' + id + '_network.network.json', '/bridge/action-bridge.html']) {
      const response = await fetch(base + resource, { headers: { Origin: sites.repairlink }, signal: AbortSignal.timeout(15000), redirect: 'error' });
      if (!response.ok) throw new Error(resource + ' returned HTTP ' + response.status);
      const type = response.headers.get('content-type') || '';
      if (resource.endsWith('.json')) {
        if (!type.includes('application/json')) throw new Error(resource + ' must serve JSON, not an HTML fallback.');
        const cors = response.headers.get('access-control-allow-origin');
        if (cors !== '*' && cors !== sites.repairlink) throw new Error(resource + ' does not allow cross-origin reads.');
        const data = await response.json();
        if (resource === '/catalog.json') catalogs[id] = data;
        if (resource === '/agent-manifest.json' && id === 'repairlink') {
          for (const partner of ['fixworks', 'partsloop']) if (!data.allowed_peers?.includes(sites[partner])) throw new Error('Manifest is missing peer ' + sites[partner]);
        }
      } else {
        const html = await response.text();
        if (!type.includes('text/html') || !html.includes('<')) throw new Error(resource + ' did not return HTML.');
        if (resource.includes('/bridge/') && /DENY|SAMEORIGIN/i.test(response.headers.get('x-frame-options') || '')) throw new Error('Action bridge refuses cross-origin framing.');
      }
    }
    const checker = spawnSync(process.execPath, [
      'vendor/agentic-web-main/skills/agentify-website/scripts/check_partner.mjs',
      sites[id] + '/' + id + '_network',
      ...(id === 'repairlink' ? [] : ['--origin', sites.repairlink])
    ], { encoding: 'utf8', timeout: 45000 });
    if (checker.status !== 0) throw new Error(checker.error?.message || checker.stderr || checker.stdout);
    console.log('PASS ' + id + ': page, JSON/CORS, bridge and network discovery');
  } catch (error) {
    failures++;
    console.error('FAIL ' + id + ': ' + error.message);
  }
}
if (catalogs.fixworks && catalogs.partsloop) {
  const result = compareOptions({ appliance: 'washer', model: 'AquaWash W100', symptom: 'not-draining', budgetCents: 15000, condition: 'any', fulfillment: 'collection' }, catalogs.fixworks, catalogs.partsloop);
  if (!result.ok || result.options.length !== 2 || result.options[0].totalCents !== 12500 || result.options[1].totalCents !== 14500) {
    failures++;
    console.error('FAIL published catalogs do not reproduce the documented $125/$145 scenario.');
  } else console.log('PASS published catalogs reproduce the $125/$145 demo.');
}
if (failures) process.exitCode = 1;
else console.log('Deployment checks passed. Real-provider chat and browser consent still require a browser check.');
