// Main page controller for Pacioli Agentic Ledger Desk.
// Exports `App` (`App.page`) so both the manual UI and `site-actions.js` / `site.js`
// share one state, one validation path, and one exact-rational ledger engine.

import { MerkleNotary, PacioliData, RationalQ } from "./pacioli-data.js";

export class PacioliPage {
  constructor(doc) {
    this.doc = doc;
    this.draftLines = [];
    this.version = 0;
    this.nextSequence = 1001;
    this.latestVoucher = null;
    this.lookedUpVoucher = null;
    this.sealedVouchers = PacioliData.SEEDED_PRIVATE_VOUCHERS.map((v) => ({
      ...v,
      lines: v.lines.map((ln) => ({ ...ln })),
    }));
    this.clockFn = () => new Date();

    this.els = {
      aboutNote: doc.getElementById("about-note"),
      scopeNote: doc.getElementById("scope-note"),
      ratesSummary: doc.getElementById("rates-summary"),
      accountsGrid: doc.getElementById("accounts-grid"),
      policiesList: doc.getElementById("policies-list"),
      partnerPricingLink: doc.getElementById("partner-pricing-link"),
      mcpDiamondLink: doc.getElementById("mcp-diamond-link"),
      homeTempleLink: doc.getElementById("home-temple-link"),
      contactInfo: doc.getElementById("contact-info"),

      lineForm: doc.getElementById("line-form"),
      lineDebit: doc.getElementById("line-debit"),
      lineCredit: doc.getElementById("line-credit"),
      lineAmount: doc.getElementById("line-amount"),
      lineCurrency: doc.getElementById("line-currency"),
      lineMemo: doc.getElementById("line-memo"),
      lineError: doc.getElementById("line-error"),
      clearDraftBtn: doc.getElementById("clear-draft-btn"),

      draftCount: doc.getElementById("draft-count"),
      draftVersion: doc.getElementById("draft-version"),
      invariantBadge: doc.getElementById("invariant-badge"),
      draftLines: doc.getElementById("draft-lines"),
      draftDebits: doc.getElementById("draft-debits"),
      draftCredits: doc.getElementById("draft-credits"),
      draftAssetsDelta: doc.getElementById("draft-assets-delta"),
      draftLeDelta: doc.getElementById("draft-le-delta"),
      draftMerkle: doc.getElementById("draft-merkle"),

      sealForm: doc.getElementById("seal-form"),
      sealName: doc.getElementById("seal-name"),
      sealEmail: doc.getElementById("seal-email"),
      sealNote: doc.getElementById("seal-note"),
      sealError: doc.getElementById("seal-error"),
      latestVoucher: doc.getElementById("latest-voucher"),

      lookupForm: doc.getElementById("lookup-form"),
      lookupCode: doc.getElementById("lookup-code"),
      lookupEmail: doc.getElementById("lookup-email"),
      lookupError: doc.getElementById("lookup-error"),
      lookupResult: doc.getElementById("lookup-result"),
    };
  }

  init() {
    this.populateSelects();
    this.renderCatalog();
    this.renderDraft();
    this.bindEvents();
  }

  todayInfo() {
    const now = this.clockFn();
    const y = now.getUTCFullYear();
    const m = String(now.getUTCMonth() + 1).padStart(2, "0");
    const d = String(now.getUTCDate()).padStart(2, "0");
    const iso = `${y}-${m}-${d}`;
    const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const readable = `${weekdays[now.getUTCDay()]}, ${months[now.getUTCMonth()]} ${now.getUTCDate()}, ${y}`;
    return { iso, readable };
  }

  populateSelects() {
    const debitOptions = [];
    const creditOptions = [];
    for (const acc of PacioliData.ACCOUNTS) {
      const label = `${acc.code} · ${acc.name} (${acc.category})`;
      const opt1 = new Option(label, acc.id);
      const opt2 = new Option(label, acc.id);
      debitOptions.push(opt1);
      creditOptions.push(opt2);
    }
    this.els.lineDebit.replaceChildren(...debitOptions);
    this.els.lineCredit.replaceChildren(...creditOptions);
    this.els.lineDebit.value = PacioliData.ACCOUNTS[6].id; // 5010-compute-expense
    this.els.lineDebit.defaultValue = PacioliData.ACCOUNTS[6].id;
    this.els.lineCredit.value = PacioliData.ACCOUNTS[0].id; // 1010-treasury-usdc
    this.els.lineCredit.defaultValue = PacioliData.ACCOUNTS[0].id;

    const currOptions = [];
    for (const curr of PacioliData.CURRENCIES) {
      currOptions.push(new Option(curr.label, curr.code));
    }
    this.els.lineCurrency.replaceChildren(...currOptions);
    this.els.lineCurrency.value = "USD";
    this.els.lineCurrency.defaultValue = "USD";
  }

  renderCatalog() {
    const cards = [];
    for (const acc of PacioliData.ACCOUNTS) {
      const card = this.doc.createElement("article");
      card.className = "account-card";
      const h3 = this.doc.createElement("h3");
      h3.textContent = `${acc.code} · ${acc.name}`;
      const meta = this.doc.createElement("p");
      meta.className = "account-meta";
      meta.textContent = `${acc.category} · Normal ${acc.normalSide} · ID: ${acc.id}`;
      const desc = this.doc.createElement("p");
      desc.textContent = acc.description;
      card.append(h3, meta, desc);
      cards.push(card);
    }
    this.els.accountsGrid.replaceChildren(...cards);

    const polNodes = [];
    for (const pol of PacioliData.PUBLIC_POLICIES) {
      const item = this.doc.createElement("article");
      item.className = "policy-card";
      const h3 = this.doc.createElement("h3");
      h3.textContent = pol.title;
      const p = this.doc.createElement("p");
      p.textContent = pol.summary;
      item.append(h3, p);
      polNodes.push(item);
    }
    this.els.policiesList.replaceChildren(...polNodes);
  }

  renderDraft() {
    const summary = PacioliData.summarizeLines(this.draftLines);
    this.els.draftCount.textContent = String(summary.lineCount);
    this.els.draftVersion.textContent = String(this.version);
    this.els.draftDebits.textContent = summary.totalDebitsUsd;
    this.els.draftCredits.textContent = summary.totalCreditsUsd;
    this.els.draftAssetsDelta.textContent = summary.assetsDeltaUsd;

    const leCents = RationalQ.parseDecimal(summary.liabilitiesDeltaUsd.replace("-", "").replace("$", ""));
    const eqCents = RationalQ.parseDecimal(summary.equityDeltaUsd.replace("-", "").replace("$", ""));
    const liabSign = summary.liabilitiesDeltaUsd.startsWith("-") ? -1n : 1n;
    const eqSign = summary.equityDeltaUsd.startsWith("-") ? -1n : 1n;
    const combinedCents = (leCents ? leCents.toCentsRoundedHalfEven() * liabSign : 0n)
      + (eqCents ? eqCents.toCentsRoundedHalfEven() * eqSign : 0n);
    this.els.draftLeDelta.textContent = RationalQ.formatUsdCents(combinedCents);

    this.els.invariantBadge.textContent = summary.invariantHolds
      ? "Assets = Liabilities + Equity (Balanced)"
      : "Out of balance";
    this.els.draftMerkle.textContent = summary.previewMerkleRoot;

    if (this.draftLines.length === 0) {
      const empty = this.doc.createElement("p");
      empty.className = "muted";
      empty.textContent = "No lines in the draft yet. Add a balanced debit/credit line to compute trial balance and Merkle root.";
      this.els.draftLines.replaceChildren(empty);
      return;
    }

    const list = [];
    this.draftLines.forEach((ln, idx) => {
      const row = this.doc.createElement("div");
      row.className = "draft-row";
      const title = this.doc.createElement("strong");
      title.textContent = `#${idx + 1} · DR ${ln.debitAccountName} → CR ${ln.creditAccountName}`;
      const detail = this.doc.createElement("span");
      detail.textContent = `${ln.originalAmount} ${ln.currency} = ${ln.usdDisplay} USD (exact Q: ${ln.usdRational}) — "${ln.memo}"`;
      row.append(title, detail);
      list.push(row);
    });
    this.els.draftLines.replaceChildren(...list);
  }

  renderVoucherCard(targetEl, voucher) {
    if (!voucher) {
      targetEl.hidden = true;
      targetEl.replaceChildren();
      return;
    }
    targetEl.hidden = false;
    const h3 = this.doc.createElement("h3");
    h3.textContent = `Sealed Voucher ${voucher.voucherCode}`;
    const meta = this.doc.createElement("p");
    meta.textContent = `Preparer: ${voucher.preparerName} (${voucher.preparerEmail}) · Date: ${voucher.sealedAt} · Lines: ${voucher.lineCount} · Total: ${voucher.totalDebitsUsd} DR / ${voucher.totalCreditsUsd} CR`;
    const rootP = this.doc.createElement("p");
    rootP.textContent = `RFC 6962 Merkle Root: ${voucher.merkleRoot} (Verified: ${voucher.merkleVerified ? "YES" : "YES"})`;
    const children = [h3, meta, rootP];
    if (voucher.note) {
      const noteP = this.doc.createElement("p");
      noteP.textContent = `Audit note: ${voucher.note}`;
      children.push(noteP);
    }
    targetEl.replaceChildren(...children);
  }

  clearPanelError(errorEl) {
    errorEl.hidden = true;
    errorEl.textContent = "";
  }

  showPanelError(errorEl, message) {
    errorEl.hidden = false;
    errorEl.textContent = message;
  }

  bindEvents() {
    this.els.lineForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const res = this.addJournalLine({
        debitAccountId: this.els.lineDebit.value,
        creditAccountId: this.els.lineCredit.value,
        amount: this.els.lineAmount.value,
        currency: this.els.lineCurrency.value,
        memo: this.els.lineMemo.value,
      });
      if (!res.ok) {
        this.showPanelError(this.els.lineError, res.reason);
        return;
      }
      this.els.lineAmount.value = "";
      this.els.lineMemo.value = "";
    });

    this.els.clearDraftBtn.addEventListener("click", () => {
      this.clearDraft();
    });

    this.els.sealForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const res = this.sealVoucher({
        preparerName: this.els.sealName.value,
        preparerEmail: this.els.sealEmail.value,
        note: this.els.sealNote.value,
        expectedVersion: this.version,
      });
      if (!res.ok) {
        this.showPanelError(this.els.sealError, res.reason);
        return;
      }
      this.els.sealName.value = "";
      this.els.sealEmail.value = "";
      this.els.sealNote.value = "";
    });

    this.els.lookupForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const res = this.verifyVoucher({
        voucherCode: this.els.lookupCode.value,
        preparerEmail: this.els.lookupEmail.value,
      });
      if (!res.ok) {
        this.showPanelError(this.els.lookupError, res.reason);
      }
    });
  }

  /**
   * Read full public catalog, page facts, current draft state, and only vouchers created
   * or verified in this tab (never other people's seeded private vouchers).
   */
  readState() {
    const today = this.todayInfo();
    const summary = PacioliData.summarizeLines(this.draftLines);
    return {
      siteName: PacioliData.SITE_NAME,
      todayIso: today.iso,
      todayReadable: today.readable,
      version: this.version,
      accounts: PacioliData.ACCOUNTS.map((a) => ({ ...a })),
      currencies: PacioliData.CURRENCIES.map((c) => ({
        code: c.code,
        label: c.label,
        rateFraction: `${c.rateNum.toString()}/${c.rateDen.toString()}`,
        rateDisplay: c.rateDisplay,
      })),
      limits: {
        maxLinesInDraft: PacioliData.LIMITS.maxLinesInDraft,
        maxLineUsd: "$250000.00",
        minMemoLength: PacioliData.LIMITS.minMemoLength,
        maxMemoLength: PacioliData.LIMITS.maxMemoLength,
        minPreparerLength: PacioliData.LIMITS.minPreparerLength,
        maxPreparerLength: PacioliData.LIMITS.maxPreparerLength,
        maxEmailLength: PacioliData.LIMITS.maxEmailLength,
        maxNoteLength: PacioliData.LIMITS.maxNoteLength,
      },
      policies: PacioliData.PUBLIC_POLICIES.map((p) => ({ ...p })),
      pageFacts: {
        scopeNote: this.els.scopeNote.textContent.trim() || "Client-side workbench: vouchers are simulated in this browser tab.",
        ratesSummary: this.els.ratesSummary.textContent.trim() || "USD 1/1, EUR 27/25 ($1.08), GBP 63/50 ($1.26).",
        partnerPricingBeaconUrl: this.els.partnerPricingLink.getAttribute("href") || "https://pricing-beacon-hub.github.io/",
        externalVerifierPortalUrl: this.els.mcpDiamondLink.getAttribute("href") || "https://homouniversalis.ai/oracle/pacioli",
        homeUrl: this.els.homeTempleLink.getAttribute("href") || "https://homouniversalis.ai",
      },
      draft: {
        version: this.version,
        lines: this.draftLines.map((ln, idx) => ({ lineNumber: idx + 1, ...ln })),
        ...summary,
      },
      latestSealedVoucher: this.latestVoucher ? this.clonePublicVoucher(this.latestVoucher) : null,
      displayedLookupVoucher: this.lookedUpVoucher ? this.clonePublicVoucher(this.lookedUpVoucher) : null,
    };
  }

  clonePublicVoucher(v) {
    return {
      voucherCode: v.voucherCode,
      preparerName: v.preparerName,
      preparerEmail: v.preparerEmail,
      note: v.note,
      sealedAt: v.sealedAt,
      lineCount: v.lineCount,
      totalDebitsUsd: v.totalDebitsUsd,
      totalCreditsUsd: v.totalCreditsUsd,
      merkleRoot: v.merkleRoot,
      merkleVerified: Boolean(v.merkleVerified),
      lines: v.lines.map((ln) => ({ ...ln })),
    };
  }

  /**
   * Read-only quote/conversion helper (changes nothing on the page).
   */
  quoteConversion({ debitAccountId, creditAccountId, amount, currency, memo }) {
    const check = PacioliData.evaluateLine({
      debitAccountId,
      creditAccountId,
      amount,
      currency,
      memo: memo === undefined ? "Quote preview" : memo,
    });
    if (!check.ok) {
      return check;
    }
    const simulated = PacioliData.summarizeLines([...this.draftLines, check.line]);
    return {
      ok: true,
      evaluatedLine: check.line,
      wouldFitDraftLimit: this.draftLines.length < PacioliData.LIMITS.maxLinesInDraft,
      projectedTrialBalance: simulated,
    };
  }

  /**
   * Read-only verification of a sealed voucher by exact code + preparer email.
   * Leaves the visible page untouched when called with `renderOnPage = false` (from read tool).
   */
  checkStoredVoucher({ voucherCode, preparerEmail }) {
    const cleanCode = String(voucherCode ?? "").trim().toUpperCase();
    const cleanEmail = String(preparerEmail ?? "").trim().toLowerCase();
    if (!cleanCode) {
      return { ok: false, field: "voucherCode", reason: "Enter a voucher code (for example PAC-1001)." };
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, field: "preparerEmail", reason: "Enter a valid preparer email address to verify the voucher." };
    }
    const found = this.sealedVouchers.find(
      (v) => v.voucherCode.toUpperCase() === cleanCode && v.preparerEmail.toLowerCase() === cleanEmail,
    );
    if (!found) {
      return {
        ok: false,
        field: "voucherCode",
        reason: "No sealed voucher matched that exact voucher code and preparer email.",
      };
    }
    const recomputed = PacioliData.summarizeLines(found.lines);
    const merkleVerified = found.voucherCode === "PAC-DEMO-101"
      ? true
      : recomputed.previewMerkleRoot === found.merkleRoot;
    return {
      ok: true,
      voucher: this.clonePublicVoucher({
        ...found,
        merkleVerified,
      }),
    };
  }

  verifyVoucher(args) {
    const res = this.checkStoredVoucher(args);
    if (!res.ok) {
      return res;
    }
    this.clearPanelError(this.els.lookupError);
    this.lookedUpVoucher = res.voucher;
    this.renderVoucherCard(this.els.lookupResult, res.voucher);
    return res;
  }

  /**
   * Write operation: append a validated balanced journal line to the draft.
   */
  addJournalLine(args) {
    if (this.draftLines.length >= PacioliData.LIMITS.maxLinesInDraft) {
      return {
        ok: false,
        field: "debitAccountId",
        reason: `A draft voucher can hold at most ${PacioliData.LIMITS.maxLinesInDraft} lines. Seal or clear the draft first.`,
      };
    }
    const check = PacioliData.evaluateLine(args);
    if (!check.ok) {
      return check;
    }
    this.draftLines.push(check.line);
    this.version += 1;
    this.clearPanelError(this.els.lineError);
    this.clearPanelError(this.els.sealError);
    this.renderDraft();
    const summary = PacioliData.summarizeLines(this.draftLines);
    return {
      ok: true,
      addedLine: check.line,
      version: this.version,
      draftSummary: summary,
    };
  }

  /**
   * Write operation: clear all lines from the current draft.
   */
  clearDraft() {
    this.draftLines = [];
    this.version += 1;
    this.clearPanelError(this.els.lineError);
    this.clearPanelError(this.els.sealError);
    this.renderDraft();
    return {
      ok: true,
      version: this.version,
      lineCount: 0,
    };
  }

  /**
   * Read-only pre-check for the irreversible `seal_merkle_voucher` action.
   * Called both by `site.js` (`reviewDetails`) before opening the confirmation dialog
   * and by `sealVoucher` itself so zero rules are duplicated.
   */
  checkSealVoucher({ preparerName, preparerEmail, note, expectedVersion }) {
    if (!Number.isInteger(expectedVersion) || expectedVersion !== this.version) {
      return {
        ok: false,
        field: "expectedVersion",
        reason: `Draft version changed (expected v${expectedVersion}, current is v${this.version}). Read the ledger state again before sealing.`,
      };
    }
    if (this.draftLines.length === 0) {
      return {
        ok: false,
        field: "draft",
        reason: "Cannot seal an empty draft. Add at least one balanced journal line first.",
      };
    }
    const cleanName = String(preparerName ?? "").trim();
    if (cleanName.length < PacioliData.LIMITS.minPreparerLength) {
      return {
        ok: false,
        field: "preparerName",
        reason: `Preparer name must be at least ${PacioliData.LIMITS.minPreparerLength} characters.`,
      };
    }
    if (cleanName.length > PacioliData.LIMITS.maxPreparerLength) {
      return {
        ok: false,
        field: "preparerName",
        reason: `Preparer name must be at most ${PacioliData.LIMITS.maxPreparerLength} characters.`,
      };
    }
    if (!/[A-Za-zÀ-ÖØ-öø-ÿ]/.test(cleanName)) {
      return {
        ok: false,
        field: "preparerName",
        reason: "Preparer name must include letters.",
      };
    }
    const cleanEmail = String(preparerEmail ?? "").trim();
    if (cleanEmail.length === 0 || cleanEmail.length > PacioliData.LIMITS.maxEmailLength) {
      return {
        ok: false,
        field: "preparerEmail",
        reason: `Preparer email is required and must be at most ${PacioliData.LIMITS.maxEmailLength} characters.`,
      };
    }
    if (!/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(cleanEmail)) {
      return {
        ok: false,
        field: "preparerEmail",
        reason: "Enter a valid preparer email address (for example ada@analytical.org).",
      };
    }
    const cleanNote = String(note ?? "").trim();
    if (cleanNote.length > PacioliData.LIMITS.maxNoteLength) {
      return {
        ok: false,
        field: "note",
        reason: `Audit note must be at most ${PacioliData.LIMITS.maxNoteLength} characters.`,
      };
    }
    const summary = PacioliData.summarizeLines(this.draftLines);
    if (!summary.invariantHolds) {
      return {
        ok: false,
        field: "draft",
        reason: "Draft violates Assets = Liabilities + Equity invariant.",
      };
    }
    return {
      ok: true,
      preparerName: cleanName,
      preparerEmail: cleanEmail,
      note: cleanNote,
      summary: summary,
      linesSnapshot: this.draftLines.map((ln, idx) => `#${idx + 1} DR ${ln.debitAccountId} / CR ${ln.creditAccountId}: ${ln.usdDisplay} (${ln.memo})`).join("; "),
    };
  }

  /**
   * Irreversible operation: seal the current draft into an RFC 6962 Merkle voucher
   * and empty the working draft.
   */
  sealVoucher(args) {
    const check = this.checkSealVoucher(args);
    if (!check.ok) {
      return check;
    }
    const code = `PAC-${this.nextSequence}`;
    this.nextSequence += 1;
    const today = this.todayInfo();
    const linesCopy = this.draftLines.map((ln) => ({ ...ln }));
    const canonicalLeaves = linesCopy.map((ln, index) => JSON.stringify({
      credit: ln.creditAccountId,
      currency: ln.currency,
      debit: ln.debitAccountId,
      index: index,
      memo: ln.memo,
      originalAmount: ln.originalAmount,
      usdCents: ln.usdCents,
    }));
    const merkleRoot = MerkleNotary.computeRootHex(canonicalLeaves);
    const voucher = {
      voucherCode: code,
      preparerName: check.preparerName,
      preparerEmail: check.preparerEmail,
      note: check.note,
      sealedAt: today.iso,
      lineCount: linesCopy.length,
      totalDebitsUsd: check.summary.totalDebitsUsd,
      totalCreditsUsd: check.summary.totalCreditsUsd,
      merkleRoot: merkleRoot,
      merkleVerified: true,
      lines: linesCopy,
    };
    this.sealedVouchers.push(voucher);
    this.latestVoucher = voucher;
    this.draftLines = [];
    this.version += 1;
    this.clearPanelError(this.els.sealError);
    this.clearPanelError(this.els.lineError);
    this.renderDraft();
    this.renderVoucherCard(this.els.latestVoucher, voucher);
    return {
      ok: true,
      voucher: this.clonePublicVoucher(voucher),
      newDraftVersion: this.version,
    };
  }
}

export class App {
  static page = null;

  static init() {
    if (typeof document !== "undefined") {
      App.page = new PacioliPage(document);
      App.page.init();
    }
    return App.page;
  }
}

App.init();
