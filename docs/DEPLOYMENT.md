# Deploying RepairLink

## Current Render sites

- RepairLink: https://repairlink-o1j7.onrender.com
- FixWorks: https://fixworks.onrender.com
- PartsLoop: https://partsloop.onrender.com

All three use branch main and build command `npm run build`. Publish directories are `dist/repairlink`, `dist/fixworks`, and `dist/partsloop`, respectively. Render's `RENDER=true` environment selects `config/production.json` automatically and enables HTTPS validation. Local builds continue to use `config/sites.json`.

On each existing Render static site, add this rule in **Headers** and save:

| Path | Name | Value |
| --- | --- | --- |
| `/*` | `Access-Control-Allow-Origin` | `*` |

Render does not automatically apply the generated Netlify-style `_headers` file. Header rules for these manually created sites must be configured in the Render dashboard. No framing restriction should be added to the action bridge.

A push to main should redeploy sites with auto-deploy enabled. Otherwise choose **Manual Deploy > Deploy latest commit** on each site. Run `npm run verify:deployment` after all three finish.

## Other hosting destinations

The three generated folders are static websites. Use three distinct HTTPS origins, for example three separate Netlify sites. This preserves the cross-origin agent consent demonstration. Avoid a single site with three subfolders.

## Prepare the production build

1. Create or select three hosting sites and note their exact HTTPS origins.
2. Copy `config/sites.example.json` to `config/production.json` and replace all example domains.
3. Run:

```powershell
$env:REPAIRLINK_CONFIG = 'config/production.json'
npm run build:production
npm run check
```

The production build refuses loopback or HTTP origins. Configuration updates the page links, network tool URLs, consent labels, peer origins and exact bridge caller allowlists together. Generated files must not be edited manually.

For local development afterward:
```powershell
Remove-Item Env:REPAIRLINK_CONFIG
npm run build
npm start
```

## Upload

Publish each folder to its corresponding site:

| Folder | Site |
| --- | --- |
| `dist/repairlink/` | RepairLink |
| `dist/fixworks/` | FixWorks |
| `dist/partsloop/` | PartsLoop |

Upload **the contents**, including `.well-known/`, `bridge/`, and `runtime/`. Do not add an SPA fallback: missing JSON and JavaScript files must return a real 404. Do not require login to read public files.

The generated `_headers` file works on hosts supporting that convention. Otherwise configure equivalent headers:

```text
/*
  Access-Control-Allow-Origin: *
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
```

The catalog JSON needs CORS as well as manifests, network definitions and discovery files. The reference skill's local server only covers its own publication artifacts, so RepairLink uses its own small static server for the guided catalog fetches.

Do not add `X-Frame-Options: DENY` or `SAMEORIGIN` to `bridge/action-bridge.html`; RepairLink needs to frame its partners. If using CSP, allow the exact caller origins in the bridge's `frame-ancestors`, both partner origins in RepairLink's `frame-src` and `connect-src`, and the selected LLM endpoints in `connect-src`. Preserve the runtime's module/worker requirements.

Never put keys into hosting environment variables for this static browser build. Users enter their own keys privately in the browser.

## Check the public sites

With `REPAIRLINK_CONFIG` pointing to your production configuration, run `npm run verify:deployment`. This checks the pages, JSON content types, catalog CORS, bridge framing headers, upstream network discovery and the documented pricing scenario. It does not invoke a model. For the running local preview, use `npm run verify:deployment -- --local`.


Run the upstream checker with the real URLs:

```text
node vendor/agentic-web-main/skills/agentify-website/scripts/check_partner.mjs https://YOUR-FIXWORKS-SITE/fixworks_network --origin https://YOUR-REPAIRLINK-SITE
node vendor/agentic-web-main/skills/agentify-website/scripts/check_partner.mjs https://YOUR-PARTSLOOP-SITE/partsloop_network --origin https://YOUR-REPAIRLINK-SITE
node vendor/agentic-web-main/skills/agentify-website/scripts/check_partner.mjs https://YOUR-REPAIRLINK-SITE/repairlink_network
```

In a fresh browser session:
- Verify no partner requests occur before guided consent or live consent.
- Check $125 and $145 guided estimates, download, no-match and unavailable-partner behavior.
- Enter a low-limit model key privately and run the main live query.
- Decline each partner once; the assistant must explain that a complete estimate is unavailable.
- Allow both; verify it reports grounded prices and source names without claiming a booking.
- Check keyboard use and a mobile viewport.
- Remove the saved model setup and close the tab after testing.

The three sites have been created publicly on Render. Cross-site operation requires the public configuration build and dashboard CORS rules above. A real-provider check and Devpost submission remain.
