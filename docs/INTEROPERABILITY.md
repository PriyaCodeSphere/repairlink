# RepairLink interoperability evidence

RepairLink publishes two LLM agents in one resolved JSON network: `repairlink_assistant` collects the request and delegates to `repair_comparison`. The latter reads site facts and calls the separately hosted FixWorks and PartsLoop networks. All website actions remain read-only. The upstream browser runtime is unchanged.

## Official Stage 1 check: PASS on all three sites

On December 16, 2026, the unmodified official `conformance/check_site.mjs` (version 1.0.0, upstream revision `a8c02d4c10f02b9b767ebc81dc934e7913a8758b`) returned **PASS** for the public RepairLink, FixWorks and PartsLoop sites. Both file and browser checks ran on GitHub's Ubuntu runner. [Workflow run and downloadable artifacts](https://github.com/PriyaCodeSphere/repairlink/actions/runs/49877262211).

The reports are preserved in [RepairLink](evidence/official-stage1-2026-12-16/repairlink.json), [FixWorks](evidence/official-stage1-2026-12-16/fixworks.json), and [PartsLoop](evidence/official-stage1-2026-12-16/partsloop.json). Re-run the manually triggered **Official challenge conformance** workflow in GitHub Actions to repeat the checks at the pinned revision.

No provider key was supplied: P2 `page.model` was explicitly skipped. P4 was informational because all actions are read-only. The scripted visits called each site's catalog action and verified that the synthetic key went only to the model router. The RepairLink visit did not exercise partner delegation (P5 reports "No partner"); our separate cross-origin browser tests and manual live tests cover that flow. Stage 1 PASS does not certify every requirement of the full MVP specification.

Local Windows attempts passed the file checks using `node --use-system-ca`, but the official Chrome launcher exited before page testing. The Linux run resolved that environment limitation without changing the validator or disabling its browser sandbox.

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

## Manual live testing and grounding regression (December 15, 2026)

The user reported testing Azure OpenAI deployment `gpt-4.1`. Screenshots showed the expected $125/$145 combined estimates with both partners approved, no invented estimate when both were declined, and correct workshop-only costs when PartsLoop was declined. The reverse partial-consent case failed: the response invented IDs P1001/P1002 and prices absent from the live PartsLoop catalog. No trace was collected because attaching it crashed the user's editor; the exact model stage responsible remains unknown.

The application now uses the runtime's runner hook to require registered partner catalog reads after consent and render final catalog facts from validated action receipts. Evidence is scoped to the current invocation budget object and never inherited from a previous turn. The regression suite injects the false IDs/prices at every model final-answer boundary while declining FixWorks and approving PartsLoop. It requires the real $35/$55 parts, no workshop requests, no invented prices, and no unverified presentation. Evidence: `artifacts/grounding-regression.json`. Unit coverage also checks malformed catalogs, exact-model boundaries, budget arithmetic and isolation across turns.

The user subsequently repeated the parts-only scenario with the Azure OpenAI setup and supplied a screenshot showing `pump-refurb` at $35 with stock 4 and `pump-new` at $55 with stock 8, with workshop costs and full totals correctly unconfirmed. This is manual screenshot evidence, not a captured network trace. The application hook protects these three sites' mounted assistants; a third-party caller running the published networks in its own runtime does not automatically inherit this hook.

## Remaining verification

These checks are not full specification certification. A real-provider run with the published default and a visitor-selected configuration remains necessary. Real model behavior, provider compatibility and billing are not validated by scripted responses. Additional private-context and hostile-router scenarios are outside this suite's current coverage. The runtime's query deadline and all possible malformed-network variants are not exhaustively tested.

Reference: [MVP specification, section 6](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md#6-mvp-interoperability-checks).
