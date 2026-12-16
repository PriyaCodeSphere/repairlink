import {config} from './config.js';
import {createGroundedRunner} from './grounding.js';
let started;
export function startAssistant() {
  if(started) return started;
  started = (async()=>{
    const status = document.querySelector('#assistant-status');
    try {
      const {boot} = await import('./runtime/index.js');
      const {runAgentManual} = await import('./runtime/runner.js');
      const siteBase = new URL('./',import.meta.url).href;
      const {engine} = await boot('#agent-app',{originUrl:siteBase,sandboxWorkerUrl:new URL('runtime/sandbox-worker.js',siteBase).href});
      engine.agentRunner = createGroundedRunner({sites:config.sites,runManual:runAgentManual});
      status.textContent = 'Live mode uses your chosen AI provider. Configure it in AI model settings below.';
      engine.trace.addEventListener('event', ({detail}) => {
        if (detail.kind === 'composition_skip') {
          status.textContent = 'A repeated network was blocked to prevent a composition cycle. A complete estimate may be unavailable.';
        } else if (detail.kind === 'composition_limit') {
          status.textContent = 'Execution stopped at a safety limit: ' + detail.reason + '. A complete estimate may be unavailable.';
        } else if (detail.status === 'error') {
          status.textContent = 'An agent operation failed. Check the conversation and agent activity before relying on an estimate.';
        }
      });
      const originalConsent = engine.onConsent;
      engine.onConsent = async info => {
        const answer = originalConsent(info);
        const title = document.querySelector('#ns-msgs .ns-consent:last-child .ns-consent-title');
        if(title){ title.tabIndex=-1; title.focus(); }
        const decision = await answer;
        document.querySelector('#ns-input')?.focus();
        return decision;
      };
      return engine;
    }catch(error){
      status.textContent = 'The live assistant could not load. The guided demo and catalogs still work. Reload to retry.';
      console.error('Assistant startup failed',error);
      return null;
    }
  })();
  return started;
}
