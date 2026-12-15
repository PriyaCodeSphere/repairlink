# RepairLink interoperability evidence

RepairLink publishes two LLM agents in one resolved JSON network: `repairlink_assistant` collects the request and delegates to `repair_comparison`. The latter reads site facts and calls the separately hosted FixWorks and PartsLoop networks. All website actions remain read-only. The upstream browser runtime is unchanged.

## Repeatable checks

Build and start the three local sites, then run:

```powershell
npm run check
npm test
npm run test:browser
npm run test:conformance
```

The browser suite exercises actual runtime orchestration, internal delegation, consent, partner loading and cross-origin catalog bridges. Only model responses are scripted. The trace must include the internal comparison agent and both partners' catalog results. It also checks refusal without partner contact and absence of Authorization headers on partner requests.

The conformance suite injects fault definitions only into an isolated browser context:

| Case | Required observation |
| --- | --- |
| Invalid network with no agents | Compilation fails; the assistant shows a load failure; no compiled network or foreign request |
| Composition cycle back to the active network | Runtime skips the repeated network; visible cycle warning; no foreign request |
| Exhausted execution budget | Runtime blocks further invocations at its 24-agent limit; visible safety-limit warning; no foreign request |
| Unlisted origin | Even after consent, the manifest policy rejects contact; visible failure and refusal in trace; no foreign request |

Execution budget means the runtime's agent-invocation budget, not the user's repair-price budget or a measured monetary LLM spending cap.

Screenshots, traces and a machine-readable result file are written to `artifacts/conformance/`. Successful comparison evidence is in `artifacts/runtime-integration.json`, or `artifacts/production/runtime-integration.json` when testing production.

To repeat against the hosted deployment:

```powershell
$env:REPAIRLINK_TEST_PRODUCTION = 'true'
npm run test:browser
$env:REPAIRLINK_TEST_URL = 'https://repairlink-o1j7.onrender.com'
npm run test:conformance
Remove-Item Env:REPAIRLINK_TEST_PRODUCTION
Remove-Item Env:REPAIRLINK_TEST_URL
```

Fault injection never changes the deployed files. Tests require Playwright Core and installed Chrome (or `BROWSER_CHANNEL=msedge`).

## Remaining evidence

These checks are not full specification certification. A real-provider run with the published default and a visitor-selected configuration remains necessary. Real model behavior, provider compatibility and billing are not validated by scripted responses. Additional private-context and hostile-router scenarios are outside this suite's current coverage. The runtime's query deadline and all possible malformed-network variants are not exhaustively tested.

Reference: [MVP specification, section 6](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md#6-mvp-interoperability-checks).
