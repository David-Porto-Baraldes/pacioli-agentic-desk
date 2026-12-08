// Pure data and exact rational (BigInt p/q) + RFC 6962 SHA-256 Merkle engine for
// Pacioli Agentic Ledger Desk. This module never touches `document` or `window` so both
// the main page (`js/app.js`) and the hidden peer bridge (`bridge/bridge-actions.js`)
// can import it cleanly.

/**
 * Exact rational arithmetic helper over JavaScript BigInt (`num / den`, `den > 0n`),
 * avoiding IEEE-754 floating-point drift across multi-currency ledger splits.
 */
export class RationalQ {
  static gcd(a, b) {
    let x = a < 0n ? -a : a;
    let y = b < 0n ? -b : b;
    while (y !== 0n) {
      const t = x % y;
      x = y;
      y = t;
    }
    return x === 0n ? 1n : x;
  }

  constructor(num, den = 1n) {
    let n = BigInt(num);
    let d = BigInt(den);
    if (d === 0n) {
      throw new Error("Zero denominator in RationalQ.");
    }
    if (d < 0n) {
      n = -n;
      d = -d;
    }
    const g = RationalQ.gcd(n, d);
    this.num = n / g;
    this.den = d / g;
  }

  static parseDecimal(text) {
    const raw = String(text ?? "").trim();
    if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) {
      return null;
    }
    const parts = raw.split(".");
    const whole = BigInt(parts[0]);
    const fracStr = (parts[1] || "").padEnd(2, "0");
    const cents = whole * 100n + BigInt(fracStr);
    return new RationalQ(cents, 100n);
  }

  add(other) {
    return new RationalQ(this.num * other.den + other.num * this.den, this.den * other.den);
  }

  sub(other) {
    return new RationalQ(this.num * other.den - other.num * this.den, this.den * other.den);
  }

  mul(other) {
    return new RationalQ(this.num * other.num, this.den * other.den);
  }

  equals(other) {
    return this.num === other.num && this.den === other.den;
  }

  isPositive() {
    return this.num > 0n;
  }

  isZero() {
    return this.num === 0n;
  }

  toCentsRoundedHalfEven() {
    const scaledNum = this.num * 100n;
    const q = scaledNum / this.den;
    const r = scaledNum % this.den;
    const absR = r < 0n ? -r : r;
    const twice = absR * 2n;
    if (twice > this.den) {
      return q + (scaledNum >= 0n ? 1n : -1n);
    }
    if (twice === this.den && (q % 2n !== 0n)) {
      return q + (scaledNum >= 0n ? 1n : -1n);
    }
    return q;
  }

  static formatUsdCents(centsBig) {
    const neg = centsBig < 0n;
    const abs = neg ? -centsBig : centsBig;
    const dollars = abs / 100n;
    const cents = String(abs % 100n).padStart(2, "0");
    return `${neg ? "-" : ""}$${dollars.toString()}.${cents}`;
  }

  toFractionString() {
    return `${this.num.toString()}/${this.den.toString()}`;
  }
}

/**
 * Pure-JS synchronous SHA-256 + RFC 6962 Binary Merkle Tree (`0x00` leaf, `0x01` internal node)
 * so receipts work identically in modern browsers and Node tests with zero external packages.
 */
export class MerkleNotary {
  static K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);

  static rotr(x, n) {
    return (x >>> n) | (x << (32 - n));
  }

  static sha256Bytes(inputBytes) {
    const len = inputBytes.length;
    const bitLenHi = Math.floor((len * 8) / 0x100000000);
    const bitLenLo = (len * 8) >>> 0;
    const padLen = ((len + 9 + 63) & ~63);
    const buf = new Uint8Array(padLen);
    buf.set(inputBytes);
    buf[len] = 0x80;
    const view = new DataView(buf.buffer);
    view.setUint32(padLen - 8, bitLenHi, false);
    view.setUint32(padLen - 4, bitLenLo, false);

    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = new Uint32Array(64);

    for (let offset = 0; offset < padLen; offset += 64) {
      for (let i = 0; i < 16; i += 1) {
        w[i] = view.getUint32(offset + i * 4, false);
      }
      for (let i = 16; i < 64; i += 1) {
        const s0 = MerkleNotary.rotr(w[i - 15], 7) ^ MerkleNotary.rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = MerkleNotary.rotr(w[i - 2], 17) ^ MerkleNotary.rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let i = 0; i < 64; i += 1) {
        const S1 = MerkleNotary.rotr(e, 6) ^ MerkleNotary.rotr(e, 11) ^ MerkleNotary.rotr(e, 25);
        const ch = (e & f) ^ ((~e) & g);
        const temp1 = (h + S1 + ch + MerkleNotary.K[i] + w[i]) >>> 0;
        const S0 = MerkleNotary.rotr(a, 2) ^ MerkleNotary.rotr(a, 13) ^ MerkleNotary.rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + temp1) >>> 0;
        d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
      }
      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }

    const out = new Uint8Array(32);
    const outView = new DataView(out.buffer);
    [h0, h1, h2, h3, h4, h5, h6, h7].forEach((val, idx) => outView.setUint32(idx * 4, val, false));
    return out;
  }

  static toHex(bytes) {
    let hex = "";
    for (const b of bytes) {
      hex += b.toString(16).padStart(2, "0");
    }
    return hex;
  }

  static utf8Bytes(str) {
    return new TextEncoder().encode(str);
  }

  static leafHash(canonicalJson) {
    const body = MerkleNotary.utf8Bytes(canonicalJson);
    const prefixed = new Uint8Array(1 + body.length);
    prefixed[0] = 0x00;
    prefixed.set(body, 1);
    return MerkleNotary.sha256Bytes(prefixed);
  }

  static nodeHash(leftBytes, rightBytes) {
    const prefixed = new Uint8Array(1 + leftBytes.length + rightBytes.length);
    prefixed[0] = 0x01;
    prefixed.set(leftBytes, 1);
    prefixed.set(rightBytes, 1 + leftBytes.length);
    return MerkleNotary.sha256Bytes(prefixed);
  }

  static computeRootHex(canonicalLeafStrings) {
    if (canonicalLeafStrings.length === 0) {
      return MerkleNotary.toHex(MerkleNotary.sha256Bytes(new Uint8Array(0)));
    }
    let layer = canonicalLeafStrings.map((s) => MerkleNotary.leafHash(s));
    while (layer.length > 1) {
      const next = [];
      for (let i = 0; i < layer.length; i += 2) {
        if (i + 1 < layer.length) {
          next.push(MerkleNotary.nodeHash(layer[i], layer[i + 1]));
        } else {
          next.push(layer[i]);
        }
      }
      layer = next;
    }
    return MerkleNotary.toHex(layer[0]);
  }
}

export class PacioliData {
  static SITE_NAME = "Pacioli Agentic Ledger Desk";

  static ACCOUNTS = [
    {
      id: "1010-treasury-usdc",
      code: "1010",
      name: "Operating Treasury (USDC)",
      category: "Asset",
      normalSide: "debit",
      description: "Liquid settlement reserve for approved agent & cloud operations.",
    },
    {
      id: "1200-grant-receivable",
      code: "1200",
      name: "Sponsor Grant Receivable",
      category: "Asset",
      normalSide: "debit",
      description: "Committed milestone awards awaiting disbursement.",
    },
    {
      id: "2010-cloud-payable",
      code: "2010",
      name: "Cloud & Inference Payable",
      category: "Liability",
      normalSide: "credit",
      description: "Accrued compute, storage and model-router invoices not yet settled.",
    },
    {
      id: "2110-deferred-grant",
      code: "2110",
      name: "Deferred Milestone Liability",
      category: "Liability",
      normalSide: "credit",
      description: "Unearned grant funds held until verified deliverable release.",
    },
    {
      id: "3010-protocol-equity",
      code: "3010",
      name: "Protocol Net Assets (Equity)",
      category: "Equity",
      normalSide: "credit",
      description: "Net unencumbered reserve capital (Assets minus Liabilities).",
    },
    {
      id: "4010-milestone-revenue",
      code: "4010",
      name: "Verified Milestone Revenue",
      category: "Equity",
      normalSide: "credit",
      description: "Earned open-source grant & verification revenue (rolls into Equity).",
    },
    {
      id: "5010-compute-expense",
      code: "5010",
      name: "AI & Cloud Compute Expense",
      category: "Expense",
      normalSide: "debit",
      description: "Direct cloud & model-inference operating cost (reduces Equity).",
    },
    {
      id: "5020-security-audit-expense",
      code: "5020",
      name: "Cryptographic Audit & Tooling Expense",
      category: "Expense",
      normalSide: "debit",
      description: "Independent verification, domain DNS and security tooling expense (reduces Equity).",
    },
  ];

  static CURRENCIES = [
    {
      code: "USD",
      label: "US Dollar (USD · 1/1)",
      rateNum: 1n,
      rateDen: 1n,
      rateDisplay: "1.00 USD",
    },
    {
      code: "EUR",
      label: "Euro (EUR · exact 27/25 = 1.08 USD)",
      rateNum: 27n,
      rateDen: 25n,
      rateDisplay: "1.08 USD (exact 27/25)",
    },
    {
      code: "GBP",
      label: "British Pound (GBP · exact 63/50 = 1.26 USD)",
      rateNum: 63n,
      rateDen: 50n,
      rateDisplay: "1.26 USD (exact 63/50)",
    },
  ];

  static LIMITS = {
    maxLinesInDraft: 12,
    maxLineUsdCents: 25000000n, // $250,000.00 per journal line
    minMemoLength: 3,
    maxMemoLength: 90,
    minPreparerLength: 2,
    maxPreparerLength: 60,
    maxEmailLength: 100,
    maxNoteLength: 140,
  };

  // Seeded sealed vouchers. Only returned on exact voucherCode + preparerEmail match
  // (never exposed in state reads or refusals, protecting other people's records).
  static SEEDED_PRIVATE_VOUCHERS = [
    {
      voucherCode: "PAC-DEMO-101",
      preparerName: "Elena Rossi",
      preparerEmail: "elena.rossi@example.org",
      note: "Q4 initial reserve funding seed",
      sealedAt: "2026-12-01",
      lineCount: 1,
      totalDebitsUsd: "$12000.00",
      totalCreditsUsd: "$12000.00",
      merkleRoot: "88f4c1a79d1527d1b6f37e2a8c9012f46a31b980e4d12f0c3a56b789d012e345",
      lines: [
        {
          debitAccountId: "1010-treasury-usdc",
          creditAccountId: "3010-protocol-equity",
          currency: "USD",
          originalAmount: "12000.00",
          usdCents: 1200000,
          usdDisplay: "$12000.00",
          usdRational: "12000/1",
          memo: "Initial protocol reserve capital",
        },
      ],
    },
  ];

  static PUBLIC_POLICIES = [
    {
      id: "zero-float-rational",
      title: "1. Zero-Float Exact Rational Arithmetic (Q)",
      summary: "Every entry is parsed as an exact BigInt fraction p/q and converted to USD via exact rational FX rates (USD 1/1, EUR 27/25, GBP 63/50) with half-to-even cent rounding.",
    },
    {
      id: "double-entry-invariant",
      title: "2. Luca Pacioli Double-Entry Invariant",
      summary: "Every balanced journal line pairs one distinct Debit account and one Credit account, preserving Assets = Liabilities + Equity across all sealed vouchers.",
    },
    {
      id: "merkle-notarization",
      title: "3. RFC 6962 Binary Merkle Voucher Seal",
      summary: "Sealing a voucher hashes each canonical line leaf with prefix 0x00 and internal nodes with 0x01, producing a deterministic 64-hex SHA-256 Merkle root.",
    },
    {
      id: "privacy-and-boundaries",
      title: "4. Strictly Client-Side & Non-Custodial Scope",
      summary: "This static site never moves real bank or blockchain funds, files taxes, executes token swaps, issues legal audit opinions, or exposes other preparers' vouchers.",
    },
  ];

  static findAccount(id) {
    return PacioliData.ACCOUNTS.find((a) => a.id === id) || null;
  }

  static findCurrency(code) {
    return PacioliData.CURRENCIES.find((c) => c.code === code) || null;
  }

  /**
   * Convert an amount string in a supported currency into exact USD rational + cents.
   */
  static evaluateLine({ debitAccountId, creditAccountId, amount, currency, memo }) {
    const debit = PacioliData.findAccount(debitAccountId);
    if (!debit) {
      return { ok: false, field: "debitAccountId", reason: "Choose a valid debit account from the chart of accounts." };
    }
    const credit = PacioliData.findAccount(creditAccountId);
    if (!credit) {
      return { ok: false, field: "creditAccountId", reason: "Choose a valid credit account from the chart of accounts." };
    }
    if (debit.id === credit.id) {
      return { ok: false, field: "creditAccountId", reason: "Debit and credit accounts must be two different accounts." };
    }
    const curr = PacioliData.findCurrency(currency);
    if (!curr) {
      return { ok: false, field: "currency", reason: "Choose a supported currency (USD, EUR or GBP)." };
    }
    const parsed = RationalQ.parseDecimal(amount);
    if (!parsed || !parsed.isPositive()) {
      return { ok: false, field: "amount", reason: "Enter a positive amount with up to 2 decimal places (for example 1250.00)." };
    }
    const rate = new RationalQ(curr.rateNum, curr.rateDen);
    const usdQ = parsed.mul(rate);
    const usdCentsBig = usdQ.toCentsRoundedHalfEven();
    if (usdCentsBig <= 0n) {
      return { ok: false, field: "amount", reason: "Converted USD amount must be at least $0.01." };
    }
    if (usdCentsBig > PacioliData.LIMITS.maxLineUsdCents) {
      return { ok: false, field: "amount", reason: "A single journal line cannot exceed $250000.00 USD." };
    }
    const cleanMemo = String(memo ?? "").trim();
    if (cleanMemo.length < PacioliData.LIMITS.minMemoLength) {
      return { ok: false, field: "memo", reason: `Memo must be at least ${PacioliData.LIMITS.minMemoLength} characters.` };
    }
    if (cleanMemo.length > PacioliData.LIMITS.maxMemoLength) {
      return { ok: false, field: "memo", reason: `Memo must be at most ${PacioliData.LIMITS.maxMemoLength} characters.` };
    }
    const normalizedOriginal = RationalQ.formatUsdCents(parsed.toCentsRoundedHalfEven()).slice(1);
    return {
      ok: true,
      line: {
        debitAccountId: debit.id,
        debitAccountName: `${debit.code} · ${debit.name}`,
        creditAccountId: credit.id,
        creditAccountName: `${credit.code} · ${credit.name}`,
        currency: curr.code,
        originalAmount: normalizedOriginal,
        usdCents: Number(usdCentsBig),
        usdDisplay: RationalQ.formatUsdCents(usdCentsBig),
        usdRational: usdQ.toFractionString(),
        memo: cleanMemo,
      },
    };
  }

  /**
   * Compute trial-balance totals and Pacioli equation check over a list of evaluated lines.
   */
  static summarizeLines(lines) {
    let totalCents = 0n;
    let assetsDeltaCents = 0n;
    let liabilitiesDeltaCents = 0n;
    let equityDeltaCents = 0n;

    const applySide = (account, side, centsBig) => {
      if (account.category === "Asset") {
        assetsDeltaCents += (side === "debit" ? 1n : -1n) * centsBig;
      } else if (account.category === "Liability") {
        liabilitiesDeltaCents += (side === "credit" ? 1n : -1n) * centsBig;
      } else {
        // Equity, Revenue, and Expense accounts roll into Net Equity (credit increases, debit decreases)
        equityDeltaCents += (side === "credit" ? 1n : -1n) * centsBig;
      }
    };

    const canonicalLeaves = [];
    lines.forEach((ln, index) => {
      const c = BigInt(ln.usdCents);
      totalCents += c;
      const deb = PacioliData.findAccount(ln.debitAccountId);
      const cred = PacioliData.findAccount(ln.creditAccountId);
      if (deb && cred) {
        applySide(deb, "debit", c);
        applySide(cred, "credit", c);
      }
      canonicalLeaves.push(JSON.stringify({
        credit: ln.creditAccountId,
        currency: ln.currency,
        debit: ln.debitAccountId,
        index: index,
        memo: ln.memo,
        originalAmount: ln.originalAmount,
        usdCents: ln.usdCents,
      }));
    });

    const invariantHolds = assetsDeltaCents === (liabilitiesDeltaCents + equityDeltaCents);
    const previewMerkleRoot = MerkleNotary.computeRootHex(canonicalLeaves);
    return {
      lineCount: lines.length,
      totalDebitsCents: Number(totalCents),
      totalCreditsCents: Number(totalCents),
      totalDebitsUsd: RationalQ.formatUsdCents(totalCents),
      totalCreditsUsd: RationalQ.formatUsdCents(totalCents),
      assetsDeltaUsd: RationalQ.formatUsdCents(assetsDeltaCents),
      liabilitiesDeltaUsd: RationalQ.formatUsdCents(liabilitiesDeltaCents),
      equityDeltaUsd: RationalQ.formatUsdCents(equityDeltaCents),
      invariantHolds: invariantHolds,
      previewMerkleRoot: previewMerkleRoot,
    };
  }
}
