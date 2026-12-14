# Third-party notices

RepairLink includes the agentify-website skill, browser runtime, templates and build utilities from Cognizant AI Lab's agentic-web repository:

- Source: https://github.com/cognizant-ai-labs/agentic-web
- Downloaded from the main branch on December 14, 2026.
- License: Apache License 2.0, retained at vendor/agentic-web-main/LICENSE.
- Runtime provenance and modification history: vendor/agentic-web-main/skills/agentify-website/runtime/README.md.
- Runtime license: vendor/agentic-web-main/skills/agentify-website/runtime/LICENSE.txt.

The vendored runtime is copied without edits into the generated websites. This repository includes only the upstream skill needed to build RepairLink; unrelated upstream examples and documentation are excluded from Git.

Playwright Core is a development-only dependency used for browser checks. Its license is included in the installed package; it is not bundled in the published sites.
