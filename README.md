# RepairLink

RepairLink connects a repair coordinator, a workshop, and a parts supplier across three independently hosted agentic websites. Built for the Open Agentic Web Challenge.

**This is a working prototype using fictional businesses, sample inventory and illustrative USD prices. It does not diagnose faults, book appointments, reserve stock, take payments, or place real orders.**

## Run locally

Requires Node.js 22 or newer. No packages or API key are needed to build and run the guided demo.

```powershell
npm run build
npm start
```

Open **http://127.0.0.1:8080**.

| Website | Local URL | Network URL |
| --- | --- | --- |
| RepairLink | http://127.0.0.1:8080 | http://127.0.0.1:8080/repairlink_network |
| FixWorks | http://localhost:8081 | http://localhost:8081/fixworks_network |
| PartsLoop | http://[::1]:8082 | http://[::1]:8082/partsloop_network |

Leave the terminal running; Ctrl+C stops all three servers. The separate hostnames keep the reference runtime's local key cookies apart. IPv6 loopback must be enabled for PartsLoop. Do not open RepairLink under a different hostname: action bridges allow the exact configured origins.

## Try it

1. Keep the washing-machine defaults: AquaWash W100, not draining, $150, collection and return.
2. Check the catalog-access checkbox and choose **Find my repair options**.
3. Compare **$125** with a refurbished pump and **$145** with a new pump. Labor, parts and transport are itemized.
4. Download a clearly labeled demo repair plan.
5. Change the budget to $100 to see over-budget alternatives; choose a vacuum and refurbished-only parts to see an honest no-match result.

The guided mode is deterministic, not an LLM simulation. It fetches the two public catalogs after consent, then filters exact model compatibility and stock and calculates totals locally in integer cents. No form values or API keys are sent to the partner catalog endpoints. Requests still disclose ordinary network metadata to the host.

## Live agent mode

Choose **Live AI** to load the unmodified challenge browser runtime. Configure your provider, model and key in **AI model settings** and select **Save and start**. The default router and model are inherited from the downloaded challenge starter; choose another supported configuration if your account does not offer that model.

Try: “Compare repair options for an AquaWash W100 that is not draining, under $150 including collection.”

The coordinator reads its own site information, then delegates to its internal `repair_comparison` agent. That agent asks FixWorks and PartsLoop and compares their results. Each remote agent runs in your browser using your provider, model and key. The partner's hidden action bridge reads only that partner's catalog. It cannot access RepairLink's form or another visitor's state.

A consent card appears before contact with each partner. Check the short request and choose Allow or Decline. **Always allow** covers that host until reload. The instructions ask agents to keep requests short and omit personal details, but the runtime does not enforce those content restrictions.

Your messages and tool results go to your chosen LLM provider and calls may incur charges. Never put a key in source code or a chat message. The inherited runtime can save keys locally; on loopback it may use host-scoped cookies. Use a low-limit test key, delete the saved setup afterward, and close the tab.

## Architecture

```text
Visitor's browser
  RepairLink coordinator
    ├─ consent → FixWorks network → read-only catalog bridge
    └─ consent → PartsLoop network → read-only catalog bridge
  All model calls → visitor's selected provider

Guided mode
  consent → fetch both catalogs → compatibility + integer-cent comparison
```

Each site publishes:
- `agent-manifest.json`, `links.json`, and its generated `*_network.network.json`
- `runtime/`, copied byte-for-byte from the challenge's agentify-website skill
- `bridge/action-bridge.html` and a read-only bridge module
- `.well-known/nsdeploy.json` and `.well-known/nsdeploy-agent.json`
- `agent-mcp.json`, honestly declaring that no public MCP server is hosted

Each agent has one website action: `get_site_state`, effect **read**, wrapping `readState()` in `src/shared/site-actions.js`. RepairLink additionally has two remote network tools. The bridge shares the same public catalog only with the three configured origins. To support another site's visitors, add their exact origin to the bridge caller list in the build script and rebuild; outbound peer permission is separate.

Live catalog answers use an application-owned runner hook in `src/shared/grounding.js`; the vendored runtime remains unchanged. After normal partner consent and policy checks, the hook requires a registered catalog read. The UI renders exact-model parts, stock, workshop fees and integer-cent totals from successful receipts in that request. Model-written prices, streamed prose and generated widgets cannot replace those displayed facts. A declined or unreadable partner leaves its costs unconfirmed. Exact model names must appear in each request; ambiguous requests ask for a model instead of inferring one from old history. Listed services are catalog scenarios, never a diagnosis. No real-world transactions are supported.

## Project layout

| Path | Purpose |
| --- | --- |
| `src/repairlink/` | Coordinator UI and guided comparison |
| `src/partner/` | Partner catalog UI |
| `src/catalogs/` | Fictional workshop and parts catalogs |
| `src/shared/planner.js` | Compatibility, pricing and catalog reads |
| `src/shared/site-actions.js` | Read-only agent action |
| `src/shared/site.js` | Lazy runtime mount and consent focus handling |
| `scripts/build.mjs` | Build all sites, network instructions and discovery files |
| `scripts/serve.mjs` | Three local static servers, including catalog CORS |
| `config/sites.json` | Exact site origins; change for production |
| `dist/` | Generated independently deployable site folders |
| `tests/` | Business rules, runtime integration and browser flows |
| `vendor/agentic-web-main/` | Downloaded upstream starter, including license |
| `docs/` | Deployment instructions and submission/demo draft |

Generated network files are never edited by hand. Change the build script and catalogs and rebuild. No agent server or application backend is needed.

## Verify

```powershell
npm run build
npm run check
npm test
npm install --cache .npm-cache
npm start
# In another terminal, with Google Chrome installed:
npm run test:browser
npm run test:conformance
```

For Microsoft Edge instead of Chrome:
```powershell
$env:BROWSER_CHANNEL = 'msedge'
npm run test:browser
npm run test:conformance
```

The browser test uses Playwright Core and an installed browser. It tests guided consent, comparison, budget boundaries, downloads, no-match, partner failure, responsive layout, partner catalogs, and real runtime delegation through cross-origin action bridges. Only the LLM boundary is scripted, so it uses no paid credentials. Screenshots and runtime evidence are saved in `artifacts/`.

A real-provider end-to-end chat still needs to be checked with your own key before submission. Scripted-model tests cannot verify model quality, provider compatibility, or billing.

## Publish

Current Render sites: [RepairLink](https://repairlink-o1j7.onrender.com), [FixWorks](https://fixworks.onrender.com), and [PartsLoop](https://partsloop.onrender.com). Render builds automatically select public origins from `config/production.json`; local builds retain loopback URLs. Configure the dashboard CORS rule in the deployment guide on all three sites.

See [deployment instructions](docs/DEPLOYMENT.md). All three sites need their own HTTPS origins. Rebuild using those origins before publishing. Upload the contents of each corresponding `dist/` folder, including dot-directories and `_headers`.

Do not publish the local build as the final entry: it points to loopback partner URLs. After public testing, the sites can be contributed to the challenge's agentic websites directory via a pull request, and RepairLink's public URL used in Devpost.

## Reference-runtime limits

- This uses the challenge's patched nsdeploy browser runtime, copied unchanged. It is not independently certified as fully conforming.
- Requests are limited by the runtime (including at most four partner calls per message and one per partner). Some slow partner requests have no effective end-to-end timeout; reloading may be necessary.
- The consent card displays only the first 140 request characters. Actual model costs exceed its request-only token estimate.
- A failed remote call may appear completed in the runtime's agent panel; read the chat's error message.
- The selected model provider must support browser CORS. Public network instructions and catalogs can be read by anyone.
- The reference runtime supports reversible writes without confirmation; RepairLink exposes **no write actions**, avoiding that issue.
- No actual appointment availability, identity verification, fault diagnosis, environmental impact measurement or transactional backend is implemented.

## License and attribution

Apache-2.0; see [LICENSE](LICENSE). The upstream runtime and build tools retain their notices and license. Source: https://github.com/cognizant-ai-labs/agentic-web, downloaded December 14, 2026. Runtime provenance is documented in each site's `runtime/README.md`.

The official challenge Stage 1 validator passed all three public sites on December 16, 2026, including its scripted browser checks. The optional real-model probe was skipped. See [interoperability evidence and saved reports](docs/INTEROPERABILITY.md) for scope, manual Azure OpenAI testing, and remaining verification. The **Official challenge conformance** GitHub Actions workflow can repeat the pinned official check on Linux.
