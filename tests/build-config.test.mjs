import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveBuildConfig} from '../scripts/build-config.mjs';
test('local builds retain loopback configuration',()=>assert.deepEqual(resolveBuildConfig({},[]),{production:false,configPath:'config/sites.json'}));
test('Render builds select public URLs automatically',()=>assert.deepEqual(resolveBuildConfig({RENDER:'true'},[]),{production:true,configPath:'config/production.json'}));
test('explicit production build selects public URLs',()=>assert.deepEqual(resolveBuildConfig({},['--production']),{production:true,configPath:'config/production.json'}));
test('explicit config preserves production validation on Render',()=>assert.deepEqual(resolveBuildConfig({RENDER:'true',REPAIRLINK_CONFIG:'config/custom.json'},[]),{production:true,configPath:'config/custom.json'}));
test('the string false does not enable production',()=>assert.equal(resolveBuildConfig({RENDER:'false'},[]).production,false));
