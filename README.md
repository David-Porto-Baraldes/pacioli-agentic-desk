# Pacioli Agentic Ledger Desk

**Open Agentic Web MVP Profile 0.3** reference application built for the **MIT Media Lab NANDA & Cognizant — Open Agentic Web Challenge**.

Pacioli Agentic Ledger Desk turns a zero-float double-entry accounting and RFC 6962 cryptographic notary workbench into a peer-callable agentic website. Every tool call, peer delegation, and MCP verification executes directly inside the visitor's browser tab under visitor-owned credentials (**BYOK** via Mozilla Otari PKCE, OpenRouter PKCE, Google AI Studio, OpenAI, or Anthropic — **$0.00 publisher inference cost**).

> **Data & Provider Transparency:** While manual page operations stay in the browser tab, using the embedded AI assistant sends the visitor's chat messages and the page data read by `website_*` tools directly from the browser to the LLM provider/router chosen by the visitor in **⚙ AI model settings** (and, only after explicit visitor approval on a consent card, sends short plain-text queries to approved partner/MCP origins).

---

## Live Deployment & Network URL

- **Live Agentified Website:** `https://david-porto-baraldes.github.io/pacioli-agentic-desk/`
- **Callable Peer Network URL:** `https://david-porto-baraldes.github.io/pacioli-agentic-desk/pacioli_ledger_desk`
- **Demo Video (`1:31` HD 1080p — v1.1 368-Titan Showcase, YouTube):** `https://www.youtube.com/watch?v=cNTALum2A20` *(v1.0 overview: `https://www.youtube.com/watch?v=HxsMwDYQx_A`)*
- **Source Repository:** `https://github.com/David-Porto-Baraldes/pacioli-agentic-desk`

---

## Key Capabilities

1. **Zero-Float Exact Rational ($\mathbb{Q}$) Accounting (`js/pacioli-data.js`)**
   - Every currency amount is parsed into an exact `BigInt` fraction $p/q$ (`RationalQ`) and converted to USD via exact rational FX rates (`USD 1/1`, `EUR 27/25 = $1.08`, `GBP 63/50 = $1.26`) with banker's half-to-even cent rounding.
   - Enforces Luca Pacioli's double-entry accounting equation (`Assets = Liabilities + Equity`) across an 8-account chart of accounts (`Asset`, `Liability`, `Equity`, `Expense`).
2. **RFC 6962 Domain-Separated Binary Merkle Vouchers**
   - Canonical JSON journal leaves are hashed with domain prefix `0x00` and internal binary tree nodes with `0x01` (pure-JS synchronous SHA-256 verified bit-for-bit against Node's `node:crypto`).
   - Sealing a voucher (`website_seal_merkle_voucher`, `effect: "irreversible"`) checks optimistic concurrency (`expectedVersion`), presents a visitor confirmation dialog showing exact totals, preparer identity, and the 64-hex Merkle root, and stores a verifiable voucher receipt (`PAC-1001`, etc.).
3. **Cross-Site Agent2Agent Federation & Live Cryptographic MCP**
   - **Peer Agentic Website (`Pricing Beacon`):** `pacioli_assistant` delegates live AI API & cloud compute pricing questions to `https://pricing-beacon-hub.github.io/pricing_beacon` after explicit visitor consent (`< 140` chars, zero PII).
   - **Specialist Agent + Live Streamable HTTP MCP (`HU-DIAMOND`):** `diamond_mcp_auditor` connects to `https://homouniversalis.ai/mcp/diamond` (`verify_pacioli_financial_and_document_truth`, `verify_sovereign_shield_merkle`, `weigh_agent_on_scales_of_maat_w3c_vc`) under closed `peer_policy`.
   - **Callable Peer Bridge (`bridge/bridge-actions.js`):** Shares read-only catalog and FX conversion tools (`get_ledger_state`, `quote_line_conversion`) with external Open Agentic Web sites via `./bridge/action-bridge.html` while keeping visitor drafts and private vouchers strictly isolated.
4. **368-Titan Browser-Native Federation & Consent Notary (`js/veritas_agentic_federation_notary.mjs` · `HU-VERITAS-AGENTIC-FEDERATION-NOTARY v1.0`)**
   - Forged by the **368-Titan Fractal Crown** (`8 × 46` Stella Octangula `RM(1,3)` verification crucible) as a zero-dependency pure ES2024 browser module (`0` `import`/`require`, `0` `Buffer`/`process`, `0` IEEE-754 float literals).
   - Audits outbound peer consent queries (`<= 140` chars, Rule 14 Zero-PII / private `PAC-*` voucher / API secret guard), reconciles multi-currency Pacioli journal entries against `Pricing Beacon` token rate quotes in exact `BigInt` rational arithmetic (`RationalQ`), verifies acyclic Agent2Agent delegation (`Kahn` min-heap + iterative `Tarjan SCC`) and read-only `bridge-actions.js` isolation, seals a **7-leaf RFC 6962 SHA-256 certificate** with `Cost-Zero-Stop` (`0/1` locked on any violation), and runs an in-browser **`8/8` adversarial mutant hunter (`M01..M08`) in `< 120 ms`**.

---

## Bundle Layout

```text
pacioli-agentic-desk/
  index.html                        Interactive workbench + mounted #agent-app assistant
  styles.css                        Workbench theme + assistant & dialog styling
  js/pacioli-data.js                Pure BigInt RationalQ + RFC 6962 SHA-256 Merkle engine
  js/veritas_agentic_federation_notary.mjs  368-Titan browser-native federation, consent & 7-leaf Merkle notary
  js/app.js                         Single-source-of-truth PacioliPage controller (App.page)
  site-actions.js                   6 local-only website_* actions (3 read, 2 write, 1 irreversible)
  site.js                           AssistantMount + accessible review dialog & consent focus
  bridge/action-bridge.html         Generated hidden bridge frame loaded by peer agent sites
  bridge/agent-manifest.json        Generated bridge manifest referencing bridge-actions.js
  bridge/bridge-actions.js          2 read-only actions shared with peer agentic websites
  pacioli_ledger_desk.hocon         Multi-agent HOCON network source of truth
  pacioli_ledger_desk.network.json  Compiled network manifest (generated by build_network.mjs)
  agent-manifest.json               Closed peer_policy + actions & linking manifest
  agent-mcp.json                    Generated static MCP facade metadata
  links.json                        Browser-local link overrides
  _headers                          CORS & sandbox-worker CSP headers for static hosts
  .well-known/nsdeploy.json         Generated nsdeploy-link/v1 discovery file
  .well-known/nsdeploy-agent.json   Generated nsdeploy-agent-mcp/v1 discovery file
  runtime/                          Unmodified agentic-web browser runtime
  tests/agentified.test.mjs         19 integration, security, UI dialog & node:crypto parity tests
  tests/federation_notary_368.test.mjs  12 cryptographic, consent-privacy, DAG & 8/8 mutant tests (31/31 total)
  tests/scripted_model.mjs          Scripted model harness for zero-cost offline tests
  tests/stub_*.mjs                  Minimal DOM stand-ins for Node 22 test runner
```

---

## Running, Testing & Building Locally

Requires **Node.js 22+** (zero `npm install` dependencies). Commands below assume [`cognizant-ai-labs/agentic-web`](https://github.com/cognizant-ai-labs/agentic-web) is cloned next to or accessible from your machine (referred to as `<agentic-web>`), and that you run from inside `pacioli-agentic-desk/`.

1. **Run the 31-test integration, federation notary & cryptographic parity suite (`0` LLM API calls, `8/8` mutants killed):**
   ```bash
   node --test "./tests/*.test.mjs"
   ```

2. **Serve the site locally with CORS headers:**
   ```bash
   node <agentic-web>/skills/agentify-website/scripts/serve_site.mjs . --port 8094
   ```
   Open `http://127.0.0.1:8094/`, expand **⚙ AI model settings**, connect via **Connect with Otari** / **Connect with OpenRouter** (PKCE) or paste a low-limit API key, and click **Save and start**.
   - *Localhost key hygiene:* On `127.0.0.1` and `localhost`, the runtime stores saved setups in a host cookie so settings persist across local ports. When finished testing locally, open **⚙ AI model settings → Advanced settings (optional)**, select **Delete setup**, and close the browser tab.

3. **Re-compile or check the HOCON network and generated discovery files:**
   ```bash
   node <agentic-web>/skills/agentify-website/scripts/build_network.mjs \
     pacioli_ledger_desk.hocon --manifest agent-manifest.json --check
   ```

4. **Verify peer-site CORS callability:**
   ```bash
   node <agentic-web>/skills/agentify-website/scripts/check_partner.mjs \
     http://127.0.0.1:8094/pacioli_ledger_desk
   ```

---

## Linked Site & External MCP Server

- **Partner Agentic Website (`Pricing Beacon`):** `https://pricing-beacon-hub.github.io/pricing_beacon`
  - Before contacting Pricing Beacon, the runtime shows an inline **consent card** displaying the partner label (`Pricing Beacon`), its host (`pricing-beacon-hub.github.io`), and the first `140` characters of the request. Choosing **Always allow** skips the consent card for that host until the page is reloaded.
  - Requests contain a short plain-language pricing or workload cost question (`< 140` characters). `pacioli_assistant` is instructed never to include names, email addresses, phone numbers, or voucher codes in partner requests (the runtime does not redact text automatically, so visitors can inspect the exact request on the consent card before approving).
  - Once approved, Pricing Beacon's network runs inside the visitor's own browser tab using the visitor's selected router and key, with only the read-only actions Pricing Beacon's `bridge/bridge-actions.js` shares (`*`). Because Pricing Beacon may run multi-step tool calls (including its own MCP server, which triggers its own consent card), a partner call uses more tokens than the request-only estimate shown on the card.
- **External Cryptographic MCP Server (`Homo Universalis HU-DIAMOND`):** `https://homouniversalis.ai/mcp/diamond`
  - Called by the specialist agent `diamond_mcp_auditor` after visitor consent on `homouniversalis.ai` to run independent double-entry XBRL, RFC 6962 Merkle, and W3C VC 2.0 Ma'at non-coercion verifications.

---

## Calling This Network From Another Agentic Website

- **Network URL:** `https://david-porto-baraldes.github.io/pacioli-agentic-desk/pacioli_ledger_desk`
- Calling sites run `pacioli_ledger_desk` in their visitor's browser on that visitor's key. External callers never receive this page's local write or irreversible tools (`add_journal_line`, `clear_draft`, `seal_merkle_voucher`) or any visitor's private vouchers; instead, `./bridge/action-bridge.html` shares only the two public read actions (`get_ledger_state`, `quote_line_conversion`), and points visitors to this site's page for drafting and sealing vouchers. If `pacioli_ledger_desk` delegates to Pricing Beacon or HU-DIAMOND MCP during a peer call, the calling site's visitor also sees a consent card for each external origin contacted.
- To link to this network from another Open Agentic Web site, add:
  - **`allowed_peers` in `agent-manifest.json`:** `"https://david-porto-baraldes.github.io"`
  - **`tools` of the calling agent in `<network>.hocon`:** `"https://david-porto-baraldes.github.io/pacioli-agentic-desk/pacioli_ledger_desk"`
  - **`link_labels` in `<network>.hocon`:** `"https://david-porto-baraldes.github.io/pacioli-agentic-desk/pacioli_ledger_desk": "Pacioli Agentic Ledger Desk"`

---

## License

Apache License 2.0 (`LICENSE`). Includes the unmodified browser runtime from [`cognizant-ai-labs/agentic-web`](https://github.com/cognizant-ai-labs/agentic-web).
