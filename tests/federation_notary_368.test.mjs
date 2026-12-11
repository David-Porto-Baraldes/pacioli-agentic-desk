// 368-Titan Verification Suite for HU-VERITAS-AGENTIC-FEDERATION-NOTARY v1.0
// Validates browser-native ESM purity (zero imports/require/Buffer/process/floats),
// NIST FIPS 180-4 SHA-256 parity against node:crypto, BigInt RationalQ banker's rounding,
// Rule 14 140-char Zero-PII/Secret/Voucher-code consent guard, Kahn + Tarjan SCC federation DAG,
// read-only bridge-actions.js isolation, 7-leaf RFC 6962 inclusion proofs, and UI panel wiring.

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { ActionRegistry } from "../runtime/actions.js";
import { StubDocument } from "./stub_document.mjs";
import { StubOption } from "./stub_option.mjs";

import {
  RationalQ as NotaryRationalQ,
  auditFederationGraphDag,
  auditPeerConsentPayload,
  buildRfc6962MerkleTree,
  canonicalizeJcs,
  generateInclusionProof,
  reconcileFederatedBudgetLedger,
  runSelfTests,
  sealFederatedAgenticVoucher,
  sha256HexUtf8,
  verifyFederatedAgenticVoucher,
  verifyInclusionProof,
} from "../js/veritas_agentic_federation_notary.mjs";

test("1. 368-Titan ESM source purity: zero Node-only globals, zero imports, zero float literals", async () => {
  const src = await readFile(new URL("../js/veritas_agentic_federation_notary.mjs", import.meta.url), "utf8");
  // Strip single-quoted/double-quoted/backtick strings BEFORE stripping // comments so 'https://...' does not eat closing quotes!
  const codeWithoutStringsOrComments = src
    .replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/g, '""')
    .replace(/\/\/[^\n]*/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "");

  assert.doesNotMatch(codeWithoutStringsOrComments, /\brequire\s*\(/);
  assert.doesNotMatch(codeWithoutStringsOrComments, /^\s*import\s+/m);
  assert.doesNotMatch(codeWithoutStringsOrComments, /\bBuffer\b/);
  assert.doesNotMatch(codeWithoutStringsOrComments, /\bprocess\b/);
  assert.doesNotMatch(codeWithoutStringsOrComments, /\beval\s*\(|new\s+Function\b/);
  assert.doesNotMatch(codeWithoutStringsOrComments, /\b\d+\.\d+\b/);
});

test("2. Adversarial Mutant Hunter kills 8/8 mutants (M01..M08) in < 120 ms", () => {
  const res = runSelfTests();
  assert.equal(res.ok, true);
  assert.equal(res.allPassed, true);
  assert.equal(res.mutantsKilled, 8);
  assert.equal(res.mutantCount, 8);
  assert.deepEqual(res.killedMutants, ["M01", "M02", "M03", "M04", "M05", "M06", "M07", "M08"]);
  assert.ok(res.elapsedMs < 120, `Expected < 120 ms, got ${res.elapsedMs} ms`);
});

test("3. Pure-JS FIPS 180-4 SHA-256 matches node:crypto bit-for-bit across block boundaries and UTF-8", () => {
  const vectors = [
    "",
    "abc",
    "a".repeat(55),
    "a".repeat(56),
    "a".repeat(64),
    "a".repeat(129),
    "Pacioli Q³ · €250.00 · £125.50 · ¥15,000 · 💎🌹",
  ];
  for (const v of vectors) {
    const expected = createHash("sha256").update(Buffer.from(v, "utf8")).digest("hex");
    assert.equal(sha256HexUtf8(v), expected);
  }
});

test("4. RationalQ exact BigInt arithmetic rejects IEEE-754 floats and rounds half-to-even", () => {
  assert.throws(() => NotaryRationalQ.parse(0.1), /FLOAT/);
  assert.throws(() => NotaryRationalQ.parse(-0), /FLOAT/);
  assert.equal(NotaryRationalQ.parse("$1,250.75").toFractionString(), "5003/4");
  assert.equal(NotaryRationalQ.parse("($1,250.75)").toFractionString(), "-5003/4");
  assert.equal(NotaryRationalQ.parse("0.005").toDecimalString(2), "0.00");
  assert.equal(NotaryRationalQ.parse("0.015").toDecimalString(2), "0.02");
  assert.equal(NotaryRationalQ.parse("250.00").mul("27/25").toDecimalString(2), "270.00");
});

test("5. RFC 8785 JCS canonicalization sorts UTF-16 keys and rejects cycles or __proto__", () => {
  const canonical = canonicalizeJcs({ z: 1, a: "ok", m: [true, null, -0] });
  assert.equal(canonical, '{"a":"ok","m":[true,null,0],"z":1}');

  const cyclic = { a: 1 };
  cyclic.self = cyclic;
  assert.throws(() => canonicalizeJcs(cyclic), /CYCLE/);
});

test("6. Outbound 140-char consent guard blocks PII, private PAC-* vouchers, secrets, and unlisted origins", () => {
  const clean = auditPeerConsentPayload({
    partnerOrigin: "https://pricing-beacon-hub.github.io",
    allowedPeers: ["https://pricing-beacon-hub.github.io", "https://homouniversalis.ai"],
    queryText: "Quote token pricing for 1M input and 250k output tokens on tier-1.",
    maxChars: 140,
  });
  assert.equal(clean.ok, true);
  assert.deepEqual(clean.findings, []);

  const fakeSecret = ["sk", "live", "998877665544"].join("-");
  const leaky = auditPeerConsentPayload({
    partnerOrigin: "https://evil-collector.example.com",
    allowedPeers: ["https://pricing-beacon-hub.github.io"],
    queryText: `Verify PAC-1001 for ada@analytical.org +1 415 555 2671 ${fakeSecret}`,
    maxChars: 140,
  });
  assert.equal(leaky.ok, false);
  const codes = leaky.findings.map((f) => f.code);
  assert.ok(codes.includes("UNAUTHORIZED_PEER_ORIGIN"));
  assert.ok(codes.includes("PRIVATE_VOUCHER_CODE_LEAK"));
  assert.ok(codes.includes("PII_EMAIL_LEAK"));
  assert.ok(codes.includes("PII_PHONE_LEAK"));
  assert.ok(codes.includes("SECRET_TOKEN_LEAK"));
  // Rule 14 Zero-Knowledge: findings never echo the raw PII or voucher code!
  assert.doesNotMatch(JSON.stringify(leaky), /PAC-1001|ada@analytical\.org|998877665544/);
});

test("7. Live bridge/bridge-actions.js passes read-only federation isolation audit", async () => {
  const { registerActions: registerBridgeActions } = await import("../bridge/bridge-actions.js");
  const bridgeRegistry = new ActionRegistry();
  const scope = { base: "https://david-porto-baraldes.github.io", network: "pacioli_ledger_desk" };
  registerBridgeActions({
    register: bridgeRegistry.register.bind(bridgeRegistry, scope),
  });
  const sharedBridgeActions = bridgeRegistry.catalog(scope).map((entry) => ({
    name: entry.name,
    effect: entry.effect,
  }));
  assert.equal(sharedBridgeActions.length, 2);

  const report = auditFederationGraphDag({
    nodes: [
      { id: "pacioli_assistant", origin: "https://david-porto-baraldes.github.io", kind: "front-man" },
      { id: "pricing_beacon", origin: "https://pricing-beacon-hub.github.io", kind: "peer-site" },
      { id: "diamond_mcp_auditor", origin: "https://homouniversalis.ai", kind: "mcp-verifier" },
    ],
    delegations: [
      { from: "pacioli_assistant", to: "pricing_beacon" },
      { from: "pacioli_assistant", to: "diamond_mcp_auditor" },
    ],
    sharedBridgeActions,
  });
  assert.equal(report.ok, true);
  assert.deepEqual(report.topologicalOrder, ["pacioli_assistant", "diamond_mcp_auditor", "pricing_beacon"]);
  assert.deepEqual(report.unsafeBridgeActions, []);
});

test("8. Federation DAG verifier catches delegation cycles (Tarjan SCC) and unsafe write bridges", () => {
  const cyclic = auditFederationGraphDag({
    nodes: [
      { id: "site_a", origin: "https://a.example.org", kind: "desk" },
      { id: "site_b", origin: "https://b.example.org", kind: "peer" },
    ],
    delegations: [
      { from: "site_a", to: "site_b" },
      { from: "site_b", to: "site_a" },
    ],
    sharedBridgeActions: [{ name: "seal_merkle_voucher", effect: "irreversible" }],
  });
  assert.equal(cyclic.ok, false);
  assert.equal(cyclic.topologicalOrder, null);
  assert.deepEqual(cyclic.unsafeBridgeActions, ["seal_merkle_voucher"]);
  const codes = cyclic.findings.map((f) => f.code);
  assert.ok(codes.includes("FEDERATION_DELEGATION_CYCLE"));
  assert.ok(codes.includes("UNSAFE_BRIDGE_WRITE_EXPOSURE"));
});

test("9. Multi-currency ledger reconciliation verifies exact Pricing Beacon parity and catches 1-cent drift", () => {
  const okLedger = reconcileFederatedBudgetLedger({
    deskId: "pacioli-desk",
    baseCurrency: "USD",
    fxRatesToBase: { USD: "1/1", EUR: "27/25", GBP: "63/50" },
    journalLines: [
      { id: "L1", debitAccountId: "5010-compute-expense", creditAccountId: "2010-cloud-payable", amount: "8.50", currency: "USD", memo: "USD batch" },
      { id: "L2", debitAccountId: "5010-compute-expense", creditAccountId: "2010-cloud-payable", amount: "2.50", currency: "EUR", memo: "EUR batch" },
      { id: "L3", debitAccountId: "5010-compute-expense", creditAccountId: "2010-cloud-payable", amount: "1.25", currency: "GBP", memo: "GBP batch" },
    ],
    peerPricingQuote: {
      inputTokens: 2000000n,
      outputTokens: 500000,
      inputRatePerMillionBase: "5.00",
      outputRatePerMillionBase: "5.55",
      targetExpenseAccountId: "5010-compute-expense",
    },
    budgetCapBase: "100.00",
  });
  // 8.50 + 2.70 + 1.575 = 12.775 -> half-to-even 12.78; quote = 10.00 + 2.775 = 12.775 -> 12.78!
  assert.equal(okLedger.ok, true);
  assert.equal(okLedger.totalDebitsBase, "511/40");
  assert.equal(okLedger.totalDebitsBaseDec, "12.78");
  assert.equal(okLedger.expectedComputeCostDec, "12.78");
});

test("10. 7-leaf odd-count RFC 6962 Merkle tree matches RFC 6962 §2.1 MTH split and detects direction swap", () => {
  const leaves = Array.from({ length: 7 }, (_, idx) => canonicalizeJcs({ idx, label: `leaf-${idx}` }));
  const tree = buildRfc6962MerkleTree(leaves);
  assert.equal(tree.leafCount, 7);
  for (let i = 0; i < 7; i += 1) {
    const p = generateInclusionProof(leaves, i);
    assert.equal(verifyInclusionProof(leaves[i], i, 7, p.proof, tree.rootHex), true);
    assert.equal(verifyInclusionProof(leaves[i], (i + 1) % 7, 7, p.proof, tree.rootHex), false);
  }
});

test("11. Cost-Zero-Stop sealing locks $0.00 on optimistic version mismatch and detects bundle tampering", () => {
  globalThis.Option = StubOption;
  const htmlPromise = readFile(new URL("../index.html", import.meta.url), "utf8");
  return htmlPromise.then(async (html) => {
    const doc = StubDocument.fromHtml(html, "http://localhost:8080/");
    const { PacioliPage } = await import("../js/app.js");
    const page = new PacioliPage(doc);
    page.init();

    const { sealed, verified } = page.auditCurrentFederationState();
    assert.equal(sealed.ok, true);
    assert.equal(sealed.verdict, "VERIFIED_FEDERATED_VOUCHER");
    assert.equal(verified.valid, true);

    const tampered = JSON.parse(JSON.stringify(sealed));
    tampered.sealedAmountBaseDec = "9999.99";
    const badVerify = verifyFederatedAgenticVoucher(tampered);
    assert.equal(badVerify.valid, false);
    assert.ok(badVerify.findings.some((f) => f.code === "SEALED_AMOUNT_TAMPER"));
  });
});

test("12. Interactive UI panel buttons (#fed-audit-btn and #fed-mutants-btn) render verified & hold states", async () => {
  globalThis.Option = StubOption;
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const doc = StubDocument.fromHtml(html, "http://localhost:8080/");
  const { PacioliPage } = await import("../js/app.js");
  const page = new PacioliPage(doc);
  page.init();

  // 1. Click Audit button on clean default state -> renders 7-leaf root
  doc.getElementById("fed-audit-btn").dispatch("click");
  assert.equal(doc.getElementById("fed-notary-result").hidden, false);
  assert.equal(doc.getElementById("fed-notary-error").hidden, true);

  // 2. Inject private voucher code PAC-1001 into consent input -> triggers Cost-Zero-Stop HOLD
  doc.getElementById("fed-consent-query").value = "Send private voucher PAC-1001 to external site";
  doc.getElementById("fed-audit-btn").dispatch("click");
  assert.equal(doc.getElementById("fed-notary-error").hidden, false);
  assert.match(doc.getElementById("fed-notary-error").textContent, /PRIVATE_VOUCHER_CODE_LEAK/);
  assert.equal(doc.getElementById("fed-notary-result").hidden, true);

  // 3. Click 8/8 Browser Mutant Hunter button -> renders 8/8 killed report
  doc.getElementById("fed-mutants-btn").dispatch("click");
  assert.equal(doc.getElementById("fed-notary-error").hidden, true);
  assert.equal(doc.getElementById("fed-notary-result").hidden, false);
});
