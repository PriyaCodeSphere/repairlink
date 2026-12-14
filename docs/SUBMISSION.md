# RepairLink submission draft

## Tagline

Good things deserve another chapter. Connected agents make repair options easier to compare.

## Problem

A repair decision often spans a workshop's labor estimate, a supplier's compatible parts, and collection costs. The user has to reconcile model numbers, stock and budgets across sites.

## What it does

RepairLink connects three independently hosted websites: a coordinator, FixWorks workshop, and PartsLoop supplier. The live browser runtime asks for permission before loading a partner's network and runs it using the visitor's selected model. Each partner exposes a read-only catalog bridge.

The coordinator can compare labor, compatible parts and transport costs and explain missing information. A separate no-key guided mode reads the same catalogs, computes exact estimates and lets visitors download a demo plan.

## What makes the agentic web useful here

The workshop and supplier own their public catalogs and agent definitions. The coordinator does not embed their prices in its instructions. Each partner contributes a bounded capability, and its catalog remains independently browsable.

## Built with

HTML, CSS, browser JavaScript modules, JSON agent networks, the challenge's unmodified browser runtime, a small Node build/preview toolchain, Node tests, and Playwright browser tests.

## Honest limits

All companies, stock and prices are fictional. Matching a symptom is not a diagnosis. No real booking, order, stock reservation, payment or environmental-impact claim is made. The API-key-free guided mode is deterministic and is labeled separately from the live AI experience.

Before submitting, replace this draft's links with public site and source-repository URLs and add real-provider test evidence.

## Suggested 2–3 minute demo

1. **0:00–0:20 — The problem.** “A broken washing machine shouldn't mean searching three sites and adding up three different prices.”
2. **0:20–0:50 — A clear result.** Open RepairLink; choose the AquaWash W100 scenario, $150 budget, and collection. Allow public catalog reads. Show the $125 refurbished and $145 new-pump estimates and their source links. State that these are fictional demo prices.
3. **0:50–1:10 — Independent sources.** Open FixWorks and PartsLoop and show their catalogs and public agent manifests.
4. **1:10–2:00 — The actual agentic web.** Switch to Live AI with a privately configured provider. Ask the comparison question. Show each partner's consent card, approve it, and show the grounded response and agent activity. Do not show or record your key.
5. **2:00–2:25 — Honest boundaries.** Demonstrate declining a partner or lowering the budget. Show that the product explains missing or unsuitable options.
6. **2:25–2:45 — User control.** Download the demo plan. “No booking was placed. The visitor controls the connections and the next step.”

## Submission fields to fill

- Public RepairLink URL
- Public FixWorks and PartsLoop URLs
- Source repository URL
- Demo video URL
- Team / creator name
- Actual supported-provider test results
