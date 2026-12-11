// SPDX-License-Identifier: Apache-2.0
// HU-VERITAS-AGENTIC-FEDERATION-NOTARY v1.0 (Pacioli Agentic Ledger Desk · Open Agentic Web MVP 0.3)
// Pure ES2024 Browser & Node Module — Zero imports, Zero require, Zero process/Buffer, Zero float literals.

const SPEC_ID = 'HU-VERITAS-AGENTIC-FEDERATION-NOTARY-v1';
const DEFAULT_EXPENSE_ACCOUNT = '5010-compute-expense';
const MAX_JCS_DEPTH = 64, MAX_JCS_VISITS = 65536, MAX_MERKLE_LEAVES = 64, DEFAULT_MAX_CONSENT_CHARS = 140;
const MILLION_BI = 1000000n;
const ENC = new TextEncoder();
const HEX_CHARS = '0123456789abcdef';
const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const LEAF_NAMES = Object.freeze([
  'spec_seal', 'pacioli_double_entry', 'peer_pricing_parity', 'consent_privacy_guard',
  'federation_dag_isolation', 'optimistic_concurrency', 'verdict_summary',
]);
const SHA256_H0 = Uint32Array.of(0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19);
const SHA256_K = Uint32Array.of(
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
);

const isWellFormedString = (s) => {
  if (typeof s !== 'string') return false;
  if (typeof s.isWellFormed === 'function') return s.isWellFormed();
  for (let i = 0; i < s.length; i += 1) {
    const c = s.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      if (i + 1 >= s.length) return false;
      const n = s.charCodeAt(i + 1);
      if (n < 0xdc00 || n > 0xdfff) return false;
      i += 1;
    } else if (c >= 0xdc00 && c <= 0xdfff) return false;
  }
  return true;
};

const assertWellFormedString = (s, label = 'STRING') => {
  if (!isWellFormedString(s)) throw new TypeError(`INVALID_UTF16_${label}`);
  return s;
};
const isStrictSafeInt = (v) => typeof v === 'number' && Number.isSafeInteger(v) && !Object.is(v, -0);
const cmpUtf16 = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

const deepFreeze = (obj) => {
  if (obj === null || typeof obj !== 'object' || Object.isFrozen(obj)) return obj;
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i += 1) deepFreeze(obj[i]);
  } else {
    const keys = Object.keys(obj);
    for (let i = 0; i < keys.length; i += 1) deepFreeze(obj[keys[i]]);
  }
  return Object.freeze(obj);
};

const gcdBigInt = (a, b) => {
  let x = a < 0n ? -a : a, y = b < 0n ? -b : b;
  while (y !== 0n) { const t = x % y; x = y; y = t; }
  return x;
};

// PILLAR 1: Exact BigInt Rational Arithmetic (RationalQ)
const RATIONAL_TOKEN = Symbol('HU_RATIONAL_Q');

export class RationalQ {
  #num;
  #den;

  constructor(num, den = 1n, token = null) {
    let n, d;
    if (token === RATIONAL_TOKEN) { n = num; d = den; }
    else {
      n = RationalQ.#coerceIntToBigInt(num, 'NUMERATOR');
      d = RationalQ.#coerceIntToBigInt(den, 'DENOMINATOR');
      if (d === 0n) throw new RangeError('RATIONAL_ZERO_DENOMINATOR');
      if (d < 0n) { n = -n; d = -d; }
      if (n === 0n) d = 1n;
      else { const g = gcdBigInt(n, d); n /= g; d /= g; }
    }
    this.#num = n; this.#den = d;
    Object.freeze(this);
  }

  static #coerceIntToBigInt(val, label) {
    if (typeof val === 'bigint') return val;
    if (isStrictSafeInt(val)) return BigInt(val);
    throw new TypeError(`RATIONAL_INVALID_${label}`);
  }

  static isRational(val) { return typeof val === 'object' && val !== null && #num in val; }
  get num() { return this.#num; }
  get den() { return this.#den; }

  static parse(val) {
    if (RationalQ.isRational(val)) return val;
    if (typeof val === 'bigint') return new RationalQ(val, 1n);
    if (typeof val === 'number') {
      if (!isStrictSafeInt(val)) throw new TypeError('RATIONAL_FLOAT_OR_UNSAFE_NUMBER_REJECTED');
      return new RationalQ(BigInt(val), 1n);
    }
    if (typeof val !== 'string' || !isWellFormedString(val)) throw new TypeError('RATIONAL_UNSUPPORTED_TYPE');

    let s = val.trim();
    if (s.length === 0) throw new SyntaxError('RATIONAL_EMPTY_STRING');
    let neg = false, hadParens = false;
    if (s.startsWith('(') && s.endsWith(')')) {
      hadParens = true; neg = true; s = s.slice(1, -1);
      if (s.length === 0 || s !== s.trim()) throw new SyntaxError('RATIONAL_INVALID_PARENS');
    }
    if (!hadParens && (s.startsWith('+') || s.startsWith('-'))) {
      if (s[0] === '-') neg = !neg;
      s = s.slice(1);
    } else if (hadParens && (s.startsWith('+') || s.startsWith('-'))) throw new SyntaxError('RATIONAL_DOUBLE_SIGN');
    if (s.length === 0) throw new SyntaxError('RATIONAL_BARE_SIGN');

    let hasCurrency = false;
    if (s[0] === '$' || s[0] === '€' || s[0] === '£' || s[0] === '¥') {
      hasCurrency = true; s = s.slice(1);
      if (s.length === 0) throw new SyntaxError('RATIONAL_BARE_CURRENCY');
    }
    if (!hadParens && hasCurrency && (s.startsWith('+') || s.startsWith('-'))) throw new SyntaxError('RATIONAL_SIGN_AFTER_CURRENCY');

    let isPercent = false;
    if (s.endsWith('%')) {
      if (hasCurrency) throw new SyntaxError('RATIONAL_CURRENCY_PERCENT_CONFLICT');
      isPercent = true; s = s.slice(0, -1);
      if (s.length === 0) throw new SyntaxError('RATIONAL_BARE_PERCENT');
    }
    for (let i = 0; i < s.length; i += 1) {
      const code = s.charCodeAt(i);
      if (code <= 0x20 || (code >= 0x7f && code <= 0xa0)) throw new SyntaxError('RATIONAL_INTERNAL_WHITESPACE');
    }

    if (s.includes('/')) {
      if (hasCurrency || isPercent || s.includes(',')) throw new SyntaxError('RATIONAL_INVALID_FRACTION_DECORATION');
      const parts = s.split('/');
      if (parts.length !== 2) throw new SyntaxError('RATIONAL_MALFORMED_FRACTION');
      const [lhs, rhs] = parts;
      if (!/^\d+$/.test(lhs) || !/^[+-]?\d+$/.test(rhs)) throw new SyntaxError('RATIONAL_MALFORMED_FRACTION_DIGITS');
      let n = BigInt(lhs); const d = BigInt(rhs);
      if (d === 0n) throw new RangeError('RATIONAL_ZERO_DENOMINATOR');
      return new RationalQ(neg ? -n : n, d);
    }

    const dotIdx = s.indexOf('.');
    if (dotIdx !== -1 && s.indexOf('.', dotIdx + 1) !== -1) throw new SyntaxError('RATIONAL_MULTIPLE_DECIMALS');
    const intRaw = dotIdx === -1 ? s : s.slice(0, dotIdx);
    const fracRaw = dotIdx === -1 ? '' : s.slice(dotIdx + 1);
    if (intRaw.length === 0 || (dotIdx !== -1 && fracRaw.length === 0)) throw new SyntaxError('RATIONAL_INCOMPLETE_DECIMAL');
    if (fracRaw.length > 0 && !/^\d+$/.test(fracRaw)) throw new SyntaxError('RATIONAL_INVALID_FRACTIONAL_DIGITS');

    let intClean;
    if (intRaw.includes(',')) {
      if (!/^\d{1,3}(?:,\d{3})+$/.test(intRaw)) throw new SyntaxError('RATIONAL_INVALID_THOUSANDS_GROUPING');
      intClean = intRaw.split(',').join('');
    } else {
      if (!/^\d+$/.test(intRaw)) throw new SyntaxError('RATIONAL_INVALID_INTEGER_DIGITS');
      intClean = intRaw;
    }
    const scale = fracRaw.length + (isPercent ? 2 : 0);
    let numBi = BigInt(intClean + fracRaw);
    if (neg && numBi !== 0n) numBi = -numBi;
    return new RationalQ(numBi, 10n ** BigInt(scale));
  }

  static #requireRational(other) { return RationalQ.isRational(other) ? other : RationalQ.parse(other); }
  add(other) { const o = RationalQ.#requireRational(other); return new RationalQ(this.#num * o.#den + o.#num * this.#den, this.#den * o.#den); }
  sub(other) { const o = RationalQ.#requireRational(other); return new RationalQ(this.#num * o.#den - o.#num * this.#den, this.#den * o.#den); }
  mul(other) { const o = RationalQ.#requireRational(other); return new RationalQ(this.#num * o.#num, this.#den * o.#den); }
  div(other) {
    const o = RationalQ.#requireRational(other);
    if (o.#num === 0n) throw new RangeError('RATIONAL_DIVISION_BY_ZERO');
    return new RationalQ(this.#num * o.#den, this.#den * o.#num);
  }
  abs() { return this.#num < 0n ? new RationalQ(-this.#num, this.#den, RATIONAL_TOKEN) : this; }
  neg() { return this.#num === 0n ? this : new RationalQ(-this.#num, this.#den, RATIONAL_TOKEN); }
  cmp(other) {
    const o = RationalQ.#requireRational(other), lhs = this.#num * o.#den, rhs = o.#num * this.#den;
    return lhs < rhs ? -1 : lhs > rhs ? 1 : 0;
  }
  equals(other) { const o = RationalQ.isRational(other) ? other : RationalQ.#requireRational(other); return this.#num === o.#num && this.#den === o.#den; }
  isZero() { return this.#num === 0n; }
  isNegative() { return this.#num < 0n; }
  toFractionString() { return `${this.#num.toString()}/${this.#den.toString()}`; }
  toJSON() { return this.toFractionString(); }
  toString() { return this.toFractionString(); }

  toDecimalString(scaleInt = 2) {
    if (!isStrictSafeInt(scaleInt) || scaleInt < 0 || scaleInt > 36) throw new RangeError('RATIONAL_INVALID_SCALE');
    const isNeg = this.#num < 0n, absNum = isNeg ? -this.#num : this.#num;
    const scaled = absNum * (10n ** BigInt(scaleInt));
    let q = scaled / this.#den;
    const twiceRem = (scaled % this.#den) << 1n;
    if (twiceRem > this.#den || (twiceRem === this.#den && (q & 1n) === 1n)) q += 1n;
    const sign = isNeg && q !== 0n ? '-' : '';
    if (scaleInt === 0) return `${sign}${q.toString()}`;
    const digits = q.toString().padStart(scaleInt + 1, '0'), cut = digits.length - scaleInt;
    return `${sign}${digits.slice(0, cut)}.${digits.slice(cut)}`;
  }
}

RationalQ.ZERO = new RationalQ(0n, 1n, RATIONAL_TOKEN);
RationalQ.ONE = new RationalQ(1n, 1n, RATIONAL_TOKEN);
Object.freeze(RationalQ.prototype);
Object.freeze(RationalQ);

// SNAPSHOT / PROTOTYPE-POLLUTION & TOCTOU ARMOR
const isPlainObject = (v) => {
  if (v === null || typeof v !== 'object' || Array.isArray(v)) return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
};

const snapshotInput = (val, depth = 0, state = { visits: 0 }, seen = new Set()) => {
  if (depth > MAX_JCS_DEPTH) throw new RangeError('SNAPSHOT_MAX_DEPTH_EXCEEDED');
  state.visits += 1;
  if (state.visits > MAX_JCS_VISITS) throw new RangeError('SNAPSHOT_MAX_VISITS_EXCEEDED');
  if (val === null || typeof val !== 'object') {
    if (typeof val === 'string') assertWellFormedString(val, 'VALUE');
    if (typeof val === 'bigint') return val.toString();
    if (typeof val === 'function' || typeof val === 'symbol') throw new TypeError('SNAPSHOT_UNSUPPORTED_PRIMITIVE');
    return val;
  }
  if (RationalQ.isRational(val)) return val;
  if (seen.has(val)) throw new TypeError('SNAPSHOT_CYCLE_DETECTED');
  seen.add(val);
  try {
    if (Array.isArray(val)) {
      if (state.visits + val.length > MAX_JCS_VISITS) throw new RangeError('SNAPSHOT_MAX_VISITS_EXCEEDED');
      const arr = new Array(val.length);
      for (let i = 0; i < val.length; i += 1) {
        if (!hasOwn(val, i)) throw new TypeError('SNAPSHOT_SPARSE_ARRAY_REJECTED');
        const desc = Object.getOwnPropertyDescriptor(val, i);
        if (!desc || !('value' in desc)) throw new TypeError('SNAPSHOT_ARRAY_ACCESSOR_REJECTED');
        arr[i] = snapshotInput(desc.value, depth + 1, state, seen);
      }
      return arr;
    }
    if (!isPlainObject(val)) throw new TypeError('SNAPSHOT_NON_PLAIN_OBJECT_REJECTED');
    if (Object.getOwnPropertySymbols(val).length > 0) throw new TypeError('SNAPSHOT_SYMBOL_KEY_REJECTED');
    const names = Object.getOwnPropertyNames(val);
    if (state.visits + names.length > MAX_JCS_VISITS) throw new RangeError('SNAPSHOT_MAX_VISITS_EXCEEDED');
    const out = Object.create(null);
    for (let i = 0; i < names.length; i += 1) {
      const k = names[i];
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') throw new TypeError('SNAPSHOT_POISON_KEY_REJECTED');
      assertWellFormedString(k, 'KEY');
      const desc = Object.getOwnPropertyDescriptor(val, k);
      if (!desc || !('value' in desc)) throw new TypeError('SNAPSHOT_ACCESSOR_REJECTED');
      if (desc.enumerable) out[k] = snapshotInput(desc.value, depth + 1, state, seen);
    }
    return out;
  } finally { seen.delete(val); }
};

const addFindingCount = (countsMap, code, increment = 1) => countsMap.set(code, (countsMap.get(code) ?? 0) + increment);
const finalizeFindings = (countsMap) => {
  const codes = Array.from(countsMap.keys()).sort(cmpUtf16), out = [];
  for (let i = 0; i < codes.length; i += 1) {
    const count = countsMap.get(codes[i]) ?? 0;
    if (count > 0) out.push({ code: codes[i], count });
  }
  return out;
};

// PILLAR 2: Outbound Consent & Rule 14 Privacy Gate
const canonicalizeOrigin = (originStr) => {
  if (typeof originStr !== 'string' || !isWellFormedString(originStr) || originStr.length === 0 || originStr.endsWith('/')) return null;
  let parsed;
  try { parsed = new URL(originStr); } catch { return null; }
  if (parsed.username !== '' || parsed.password !== '' || parsed.pathname !== '/' || parsed.search !== '' || parsed.hash !== '') return null;
  const stripped = parsed.protocol === 'https:' ? originStr.replace(/:443$/, '') : parsed.protocol === 'http:' ? originStr.replace(/:80$/, '') : originStr;
  if (parsed.origin !== stripped) return null;
  if (parsed.protocol === 'https:') return parsed.origin;
  if (parsed.protocol === 'http:' && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')) return parsed.origin;
  return null;
};

const isAllowedOriginSyntax = (originStr) => canonicalizeOrigin(originStr) !== null;
const normalizeForRule14 = (text) => text.normalize('NFKC').replace(/[\p{Mn}\p{Cf}\u034F\u180E\uFEFF]/gu, '').replace(/[\u2010-\u2015\u2212\uFE58\uFE63\uFF0D]/g, '-');
const spansOverlap = (spans, start, end) => {
  for (let i = 0; i < spans.length; i += 1) if (start < spans[i][1] && end > spans[i][0]) return true;
  return false;
};

const scanRule14SinglePass = (text) => {
  const passCounts = new Map(), excludedSpans = [];
  let m;
  const voucherRe = /(?<![A-Za-z0-9])PAC-[A-Z0-9-]+(?![A-Za-z0-9])/g;
  while ((m = voucherRe.exec(text)) !== null) { addFindingCount(passCounts, 'PRIVATE_VOUCHER_CODE_LEAK', 1); excludedSpans.push([m.index, m.index + m[0].length]); }
  const tokenRe = /(?<![A-Za-z0-9])(?:ATATT[A-Za-z0-9_\-=+/]{6,}|sk-(?:proj-|live-|test-)?[A-Za-z0-9_-]{8,}|gh[pousr]_[A-Za-z0-9_]{8,})(?![A-Za-z0-9])/g;
  while ((m = tokenRe.exec(text)) !== null) { addFindingCount(passCounts, 'SECRET_TOKEN_LEAK', 1); excludedSpans.push([m.index, m.index + m[0].length]); }
  const cardRe = /(?<![\d+])\d(?:[ -]?\d){12,18}(?!\d)/g;
  while ((m = cardRe.exec(text)) !== null) {
    const start = m.index, end = start + m[0].length;
    if (spansOverlap(excludedSpans, start, end)) continue;
    const digitsLen = m[0].replace(/[ -]/g, '').length;
    if (digitsLen >= 13 && digitsLen <= 19) { addFindingCount(passCounts, 'PII_CARD_LEAK', 1); excludedSpans.push([start, end]); }
  }
  const emailRe = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,24}/g;
  while ((m = emailRe.exec(text)) !== null) {
    const start = m.index, end = start + m[0].length;
    if (!spansOverlap(excludedSpans, start, end)) { addFindingCount(passCounts, 'PII_EMAIL_LEAK', 1); excludedSpans.push([start, end]); }
  }
  const phoneRe = /(?<!\w)(?:\+\d{1,3}[ .-]?)?(?:\(\d{2,4}\)[ .-]?|\d{2,4}[ .-]?){1,2}\d{3,4}[ .-]?\d{3,4}(?!\w)/g;
  while ((m = phoneRe.exec(text)) !== null) {
    const start = m.index, end = start + m[0].length;
    if (spansOverlap(excludedSpans, start, end)) continue;
    const rawCandidate = m[0], digits = rawCandidate.replace(/\D/g, ''), startsPlus = rawCandidate.startsWith('+');
    const hasSep = /[()\s-]/.test(rawCandidate) || (rawCandidate.match(/\./g) ?? []).length >= 2;
    if ((startsPlus || hasSep) && digits.length >= 7 && digits.length <= 15 && (digits.length <= 12 || startsPlus) && !/^\d{4}-\d{2}-\d{2}$/.test(rawCandidate)) {
      addFindingCount(passCounts, 'PII_PHONE_LEAK', 1); excludedSpans.push([start, end]);
    }
  }
  return passCounts;
};

export function auditPeerConsentPayload(rawParams) {
  const counts = new Map();
  let snap = null;
  try { snap = snapshotInput(rawParams); } catch { snap = null; }
  if (!snap || typeof snap !== 'object' || Array.isArray(snap)) {
    addFindingCount(counts, 'MALFORMED_CONSENT_PAYLOAD', 1);
    return deepFreeze({ ok: false, partnerOrigin: '', charCount: 0, maxChars: DEFAULT_MAX_CONSENT_CHARS, findings: finalizeFindings(counts) });
  }
  const partnerOrigin = typeof snap.partnerOrigin === 'string' ? snap.partnerOrigin : '';
  const maxChars = snap.maxChars === undefined ? DEFAULT_MAX_CONSENT_CHARS : snap.maxChars;
  let validMaxChars = DEFAULT_MAX_CONSENT_CHARS;
  if (!isStrictSafeInt(maxChars) || maxChars <= 0) addFindingCount(counts, 'INVALID_MAX_CHARS', 1);
  else validMaxChars = maxChars;

  const allowedSet = new Set();
  if (Array.isArray(snap.allowedPeers)) {
    for (let i = 0; i < snap.allowedPeers.length; i += 1) {
      const canonPeer = canonicalizeOrigin(snap.allowedPeers[i]);
      if (canonPeer !== null) allowedSet.add(canonPeer);
    }
  }
  const canonPartner = canonicalizeOrigin(partnerOrigin);
  if (canonPartner === null || !allowedSet.has(canonPartner)) addFindingCount(counts, 'UNAUTHORIZED_PEER_ORIGIN', 1);

  const queryText = snap.queryText;
  let charCount = 0;
  if (typeof queryText !== 'string' || !isWellFormedString(queryText)) {
    addFindingCount(counts, 'EMPTY_CONSENT_QUERY', 1);
  } else {
    charCount = queryText.length;
    const normText = normalizeForRule14(queryText);
    if (queryText.trim().length === 0 || normText.trim().length === 0) addFindingCount(counts, 'EMPTY_CONSENT_QUERY', 1);
    else if (charCount > validMaxChars) addFindingCount(counts, 'CONSENT_QUERY_TOO_LONG', 1);
    const rawPass = scanRule14SinglePass(queryText), normPass = scanRule14SinglePass(normText);
    for (const code of new Set([...rawPass.keys(), ...normPass.keys()])) {
      const rCount = rawPass.get(code) ?? 0, nCount = normPass.get(code) ?? 0, merged = rCount > nCount ? rCount : nCount;
      if (merged > 0) addFindingCount(counts, code, merged);
    }
  }
  const findings = finalizeFindings(counts);
  return deepFreeze({ ok: findings.length === 0, partnerOrigin, charCount, maxChars: validMaxChars, findings });
}

// PILLAR 3: Multi-Currency Double-Entry Ledger & Peer Pricing Beacon Parity
const isValidCurrencyCode = (c) => typeof c === 'string' && /^[A-Z]{3}$/.test(c);
const isNonEmptyId = (s) => typeof s === 'string' && isWellFormedString(s) && s.trim().length > 0 && s === s.trim();

const makeMalformedLedgerReport = (counts) => deepFreeze({
  ok: false, deskId: '', baseCurrency: '', lineCount: 0,
  totalDebitsBase: '0/1', totalDebitsBaseDec: '0.00', totalCreditsBase: '0/1', totalCreditsBaseDec: '0.00',
  expectedComputeCostBase: null, expectedComputeCostDec: null, targetExpenseAccountId: DEFAULT_EXPENSE_ACCOUNT,
  targetExpenseDebitedBase: '0/1', targetExpenseDebitedDec: '0.00', budgetCapBase: '0/1', budgetCapBaseDec: '0.00',
  findings: finalizeFindings(counts),
});

export function reconcileFederatedBudgetLedger(rawParams) {
  const counts = new Map();
  let snap = null;
  try { snap = snapshotInput(rawParams); } catch { snap = null; }
  if (!snap || typeof snap !== 'object' || Array.isArray(snap)) {
    addFindingCount(counts, 'MALFORMED_LEDGER_PAYLOAD', 1);
    return makeMalformedLedgerReport(counts);
  }

  const deskId = isNonEmptyId(snap.deskId) ? snap.deskId : '';
  if (!deskId) addFindingCount(counts, 'INVALID_DESK_ID', 1);
  const baseCurrency = isValidCurrencyCode(snap.baseCurrency) ? snap.baseCurrency : '';
  if (!baseCurrency) addFindingCount(counts, 'INVALID_BASE_CURRENCY', 1);

  const fxMap = new Map();
  if (baseCurrency) fxMap.set(baseCurrency, RationalQ.ONE);
  if (snap.fxRatesToBase && typeof snap.fxRatesToBase === 'object' && !Array.isArray(snap.fxRatesToBase)) {
    const fxKeys = Object.keys(snap.fxRatesToBase);
    for (let i = 0; i < fxKeys.length; i += 1) {
      const ccy = fxKeys[i];
      if (!isValidCurrencyCode(ccy)) { addFindingCount(counts, 'INVALID_FX_RATE', 1); continue; }
      try {
        const rate = RationalQ.parse(snap.fxRatesToBase[ccy]);
        if (rate.cmp(RationalQ.ZERO) <= 0) addFindingCount(counts, 'INVALID_FX_RATE', 1);
        else if (ccy === baseCurrency && !rate.equals(RationalQ.ONE)) addFindingCount(counts, 'BASE_CURRENCY_FX_NOT_UNIT', 1);
        else fxMap.set(ccy, rate);
      } catch { addFindingCount(counts, 'INVALID_FX_RATE', 1); }
    }
  } else if (snap.fxRatesToBase !== undefined) addFindingCount(counts, 'INVALID_FX_RATE', 1);

  let budgetCapQ = RationalQ.ZERO, hasValidBudgetCap = false;
  try {
    budgetCapQ = RationalQ.parse(snap.budgetCapBase);
    if (budgetCapQ.isNegative()) { addFindingCount(counts, 'INVALID_BUDGET_CAP', 1); budgetCapQ = RationalQ.ZERO; }
    else hasValidBudgetCap = true;
  } catch { addFindingCount(counts, 'INVALID_BUDGET_CAP', 1); }

  let targetExpenseAccountId = DEFAULT_EXPENSE_ACCOUNT;
  if (snap.peerPricingQuote && typeof snap.peerPricingQuote === 'object' && !Array.isArray(snap.peerPricingQuote) && snap.peerPricingQuote.targetExpenseAccountId !== undefined) {
    if (isNonEmptyId(snap.peerPricingQuote.targetExpenseAccountId)) targetExpenseAccountId = snap.peerPricingQuote.targetExpenseAccountId;
    else addFindingCount(counts, 'INVALID_PEER_PRICING_QUOTE', 1);
  }

  let totalDebitsQ = RationalQ.ZERO, totalCreditsQ = RationalQ.ZERO, lineCount = 0;
  const accountDebits = new Map(), accountCredits = new Map(), seenLineIds = new Set();

  if (!Array.isArray(snap.journalLines) || snap.journalLines.length === 0) {
    addFindingCount(counts, 'EMPTY_JOURNAL_LINES', 1);
  } else {
    lineCount = snap.journalLines.length;
    for (let i = 0; i < snap.journalLines.length; i += 1) {
      const line = snap.journalLines[i];
      if (!line || typeof line !== 'object' || Array.isArray(line)) { addFindingCount(counts, 'INVALID_JOURNAL_LINE', 1); continue; }
      if (!isNonEmptyId(line.id) || seenLineIds.has(line.id)) addFindingCount(counts, 'INVALID_OR_DUPLICATE_LINE_ID', 1);
      else seenLineIds.add(line.id);

      const debitAcc = isNonEmptyId(line.debitAccountId) ? line.debitAccountId : '';
      const creditAcc = isNonEmptyId(line.creditAccountId) ? line.creditAccountId : '';
      if (!debitAcc || !creditAcc) addFindingCount(counts, 'INVALID_ACCOUNT_ID', 1);
      else if (debitAcc === creditAcc) addFindingCount(counts, 'SELF_BALANCING_ACCOUNT_LINE', 1);
      if (line.memo !== undefined && (typeof line.memo !== 'string' || !isWellFormedString(line.memo))) addFindingCount(counts, 'INVALID_JOURNAL_MEMO', 1);

      let amtQ = null;
      try {
        amtQ = RationalQ.parse(line.amount);
        if (amtQ.cmp(RationalQ.ZERO) <= 0) { addFindingCount(counts, 'NON_POSITIVE_JOURNAL_AMOUNT', 1); amtQ = null; }
      } catch { addFindingCount(counts, 'INVALID_JOURNAL_AMOUNT', 1); }

      const ccy = isValidCurrencyCode(line.currency) ? line.currency : '', fxQ = ccy ? fxMap.get(ccy) : undefined;
      if (!ccy || !fxQ) addFindingCount(counts, 'MISSING_FX_RATE', 1);

      if (amtQ !== null && fxQ !== undefined && debitAcc && creditAcc && debitAcc !== creditAcc) {
        const baseAmt = amtQ.mul(fxQ);
        totalDebitsQ = totalDebitsQ.add(baseAmt); totalCreditsQ = totalCreditsQ.add(baseAmt);
        accountDebits.set(debitAcc, (accountDebits.get(debitAcc) ?? RationalQ.ZERO).add(baseAmt));
        accountCredits.set(creditAcc, (accountCredits.get(creditAcc) ?? RationalQ.ZERO).add(baseAmt));
      }
    }
  }

  let trialDebitSum = RationalQ.ZERO, trialCreditSum = RationalQ.ZERO;
  for (const v of accountDebits.values()) trialDebitSum = trialDebitSum.add(v);
  for (const v of accountCredits.values()) trialCreditSum = trialCreditSum.add(v);
  if (!totalDebitsQ.equals(totalCreditsQ) || !trialDebitSum.equals(trialCreditSum) || !totalDebitsQ.equals(trialDebitSum)) {
    addFindingCount(counts, 'TRIAL_BALANCE_IMBALANCE', 1);
  }

  const targetDebitedQ = accountDebits.get(targetExpenseAccountId) ?? RationalQ.ZERO;
  let expectedComputeCostBase = null, expectedComputeCostDec = null;

  if (snap.peerPricingQuote !== undefined && snap.peerPricingQuote !== null) {
    const q = snap.peerPricingQuote;
    if (typeof q !== 'object' || Array.isArray(q)) addFindingCount(counts, 'INVALID_PEER_PRICING_QUOTE', 1);
    else {
      try {
        const inTok = RationalQ.parse(q.inputTokens), outTok = RationalQ.parse(q.outputTokens);
        const inRate = RationalQ.parse(q.inputRatePerMillionBase), outRate = RationalQ.parse(q.outputRatePerMillionBase);
        if (inTok.den !== 1n || outTok.den !== 1n || inTok.isNegative() || outTok.isNegative() || inRate.isNegative() || outRate.isNegative()) {
          addFindingCount(counts, 'INVALID_PEER_PRICING_QUOTE', 1);
        } else {
          const expectedQ = inTok.mul(inRate).add(outTok.mul(outRate)).div(new RationalQ(MILLION_BI, 1n));
          expectedComputeCostBase = expectedQ.toFractionString();
          expectedComputeCostDec = expectedQ.toDecimalString(2);
          if (expectedComputeCostDec !== targetDebitedQ.toDecimalString(2)) addFindingCount(counts, 'PEER_PRICING_PARITY_MISMATCH', 1);
        }
      } catch { addFindingCount(counts, 'INVALID_PEER_PRICING_QUOTE', 1); }
    }
  }

  if (hasValidBudgetCap && totalDebitsQ.cmp(budgetCapQ) > 0) addFindingCount(counts, 'BUDGET_CAP_EXCEEDED', 1);
  const findings = finalizeFindings(counts);
  return deepFreeze({
    ok: findings.length === 0, deskId, baseCurrency, lineCount,
    totalDebitsBase: totalDebitsQ.toFractionString(), totalDebitsBaseDec: totalDebitsQ.toDecimalString(2),
    totalCreditsBase: totalCreditsQ.toFractionString(), totalCreditsBaseDec: totalCreditsQ.toDecimalString(2),
    expectedComputeCostBase, expectedComputeCostDec, targetExpenseAccountId,
    targetExpenseDebitedBase: targetDebitedQ.toFractionString(), targetExpenseDebitedDec: targetDebitedQ.toDecimalString(2),
    budgetCapBase: budgetCapQ.toFractionString(), budgetCapBaseDec: budgetCapQ.toDecimalString(2), findings,
  });
}

// PILLAR 4: Federation DAG Audit (Lexicographical Kahn + Iterative Tarjan SCC)
class MinStringHeap {
  #items = [];
  get size() { return this.#items.length; }
  push(val) {
    const a = this.#items; a.push(val);
    let idx = a.length - 1;
    while (idx > 0) {
      const p = (idx - 1) >> 1;
      if (cmpUtf16(a[idx], a[p]) >= 0) break;
      const tmp = a[p]; a[p] = a[idx]; a[idx] = tmp; idx = p;
    }
  }
  pop() {
    const a = this.#items;
    if (a.length === 0) return undefined;
    const top = a[0], last = a.pop();
    if (a.length > 0) {
      a[0] = last;
      let idx = 0; const n = a.length;
      while (true) {
        const l = (idx << 1) + 1, r = l + 1; let s = idx;
        if (l < n && cmpUtf16(a[l], a[s]) < 0) s = l;
        if (r < n && cmpUtf16(a[r], a[s]) < 0) s = r;
        if (s === idx) break;
        const tmp = a[idx]; a[idx] = a[s]; a[s] = tmp; idx = s;
      }
    }
    return top;
  }
}

const detectCyclesIterativeTarjan = (sortedNodeIds, adjMap) => {
  let indexCounter = 0, cycleCount = 0;
  const indices = new Map(), lowlink = new Map(), onStack = new Set(), selfLoopSet = new Set(), tarjanStack = [];
  for (let i = 0; i < sortedNodeIds.length; i += 1) {
    const root = sortedNodeIds[i];
    if (indices.has(root)) continue;
    indices.set(root, indexCounter); lowlink.set(root, indexCounter); indexCounter += 1;
    tarjanStack.push(root); onStack.add(root);
    const callStack = [{ u: root, neighbors: adjMap.get(root) ?? [], nextIdx: 0 }];
    while (callStack.length > 0) {
      const frame = callStack[callStack.length - 1], { u, neighbors } = frame;
      if (frame.nextIdx < neighbors.length) {
        const w = neighbors[frame.nextIdx]; frame.nextIdx += 1;
        if (u === w) selfLoopSet.add(u);
        if (!indices.has(w)) {
          indices.set(w, indexCounter); lowlink.set(w, indexCounter); indexCounter += 1;
          tarjanStack.push(w); onStack.add(w);
          callStack.push({ u: w, neighbors: adjMap.get(w) ?? [], nextIdx: 0 });
        } else if (onStack.has(w)) {
          const uLow = lowlink.get(u), wIdx = indices.get(w);
          if (wIdx < uLow) lowlink.set(u, wIdx);
        }
      } else {
        callStack.pop();
        if (callStack.length > 0) {
          const p = callStack[callStack.length - 1].u, pLow = lowlink.get(p), uLow = lowlink.get(u);
          if (uLow < pLow) lowlink.set(p, uLow);
        }
        if (lowlink.get(u) === indices.get(u)) {
          const scc = [];
          while (tarjanStack.length > 0) {
            const popped = tarjanStack.pop(); onStack.delete(popped); scc.push(popped);
            if (popped === u) break;
          }
          if (scc.length > 1 || (scc.length === 1 && selfLoopSet.has(scc[0]))) cycleCount += 1;
        }
      }
    }
  }
  return cycleCount;
};

export function auditFederationGraphDag(rawParams) {
  const counts = new Map();
  let snap = null;
  try { snap = snapshotInput(rawParams); } catch { snap = null; }
  if (!snap || typeof snap !== 'object' || Array.isArray(snap)) {
    addFindingCount(counts, 'MALFORMED_FEDERATION_GRAPH', 1);
    return deepFreeze({ ok: false, nodeCount: 0, edgeCount: 0, topologicalOrder: null, phantomNodes: [], unsafeBridgeActions: [], findings: finalizeFindings(counts) });
  }

  const nodeSet = new Set();
  if (!Array.isArray(snap.nodes) || snap.nodes.length === 0) addFindingCount(counts, 'EMPTY_FEDERATION_NODES', 1);
  else {
    for (let i = 0; i < snap.nodes.length; i += 1) {
      const n = snap.nodes[i];
      if (!n || typeof n !== 'object' || Array.isArray(n) || !isNonEmptyId(n.id)) { addFindingCount(counts, 'INVALID_AGENT_NODE', 1); continue; }
      if (nodeSet.has(n.id)) { addFindingCount(counts, 'DUPLICATE_AGENT_NODE', 1); continue; }
      if (!isAllowedOriginSyntax(n.origin) || !isNonEmptyId(n.kind)) addFindingCount(counts, 'INVALID_AGENT_NODE', 1);
      nodeSet.add(n.id);
    }
  }

  const sortedNodes = Array.from(nodeSet).sort(cmpUtf16), adjSets = new Map(), inDegree = new Map();
  for (let i = 0; i < sortedNodes.length; i += 1) { adjSets.set(sortedNodes[i], new Set()); inDegree.set(sortedNodes[i], 0); }

  const phantomSet = new Set();
  let edgeCount = 0;
  if (!Array.isArray(snap.delegations)) addFindingCount(counts, 'INVALID_DELEGATIONS_LIST', 1);
  else {
    for (let i = 0; i < snap.delegations.length; i += 1) {
      const e = snap.delegations[i];
      if (!e || typeof e !== 'object' || Array.isArray(e) || !isNonEmptyId(e.from) || !isNonEmptyId(e.to)) {
        addFindingCount(counts, 'INVALID_DELEGATION_EDGE', 1); continue;
      }
      let phantomHit = false;
      if (!nodeSet.has(e.from)) { phantomSet.add(e.from); addFindingCount(counts, 'PHANTOM_AGENT_NODE', 1); phantomHit = true; }
      if (!nodeSet.has(e.to)) { phantomSet.add(e.to); addFindingCount(counts, 'PHANTOM_AGENT_NODE', 1); phantomHit = true; }
      if (!phantomHit) {
        const targets = adjSets.get(e.from);
        if (!targets.has(e.to)) { targets.add(e.to); inDegree.set(e.to, (inDegree.get(e.to) ?? 0) + 1); edgeCount += 1; }
      }
    }
  }

  const adjSorted = new Map();
  for (let i = 0; i < sortedNodes.length; i += 1) adjSorted.set(sortedNodes[i], Array.from(adjSets.get(sortedNodes[i])).sort(cmpUtf16));

  const cycleComponents = detectCyclesIterativeTarjan(sortedNodes, adjSorted);
  if (cycleComponents > 0) addFindingCount(counts, 'FEDERATION_DELEGATION_CYCLE', cycleComponents);

  const heap = new MinStringHeap();
  for (let i = 0; i < sortedNodes.length; i += 1) if ((inDegree.get(sortedNodes[i]) ?? 0) === 0) heap.push(sortedNodes[i]);
  const kahnOrder = [];
  while (heap.size > 0) {
    const u = heap.pop(); kahnOrder.push(u);
    const neighbors = adjSorted.get(u) ?? [];
    for (let i = 0; i < neighbors.length; i += 1) {
      const w = neighbors[i], nextDeg = (inDegree.get(w) ?? 0) - 1;
      inDegree.set(w, nextDeg);
      if (nextDeg === 0) heap.push(w);
    }
  }
  if (kahnOrder.length !== sortedNodes.length && cycleComponents === 0) addFindingCount(counts, 'FEDERATION_DELEGATION_CYCLE', 1);

  const graphErrCodes = ['PHANTOM_AGENT_NODE', 'FEDERATION_DELEGATION_CYCLE', 'INVALID_AGENT_NODE', 'DUPLICATE_AGENT_NODE', 'INVALID_DELEGATION_EDGE', 'INVALID_DELEGATIONS_LIST'];
  const hasGraphError = graphErrCodes.some((k) => (counts.get(k) ?? 0) > 0);
  const topologicalOrder = !hasGraphError && sortedNodes.length > 0 && kahnOrder.length === sortedNodes.length ? kahnOrder : null;

  const unsafeActions = [], seenActionNames = new Set();
  if (!Array.isArray(snap.sharedBridgeActions)) addFindingCount(counts, 'INVALID_BRIDGE_ACTIONS_LIST', 1);
  else {
    for (let i = 0; i < snap.sharedBridgeActions.length; i += 1) {
      const act = snap.sharedBridgeActions[i];
      if (!act || typeof act !== 'object' || Array.isArray(act) || !isNonEmptyId(act.name)) {
        addFindingCount(counts, 'UNSAFE_BRIDGE_WRITE_EXPOSURE', 1); continue;
      }
      if (seenActionNames.has(act.name)) addFindingCount(counts, 'DUPLICATE_BRIDGE_ACTION', 1);
      seenActionNames.add(act.name);
      if (act.effect !== 'read') { unsafeActions.push(act.name); addFindingCount(counts, 'UNSAFE_BRIDGE_WRITE_EXPOSURE', 1); }
    }
  }
  unsafeActions.sort(cmpUtf16);
  const findings = finalizeFindings(counts);
  return deepFreeze({
    ok: findings.length === 0, nodeCount: sortedNodes.length, edgeCount, topologicalOrder,
    phantomNodes: Array.from(phantomSet).sort(cmpUtf16), unsafeBridgeActions: unsafeActions, findings,
  });
}

// PILLAR 5: RFC 8785 JCS, FIPS 180-4 SHA-256 & RFC 6962 Merkle Tree
const escapeJcsString = (str) => {
  assertWellFormedString(str, 'JCS_STRING');
  let out = '"';
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (code === 0x08) out += '\\b';
    else if (code === 0x09) out += '\\t';
    else if (code === 0x0a) out += '\\n';
    else if (code === 0x0c) out += '\\f';
    else if (code === 0x0d) out += '\\r';
    else if (code === 0x22) out += '\\"';
    else if (code === 0x5c) out += '\\\\';
    else if (code < 0x20) out += `\\u${code.toString(16).padStart(4, '0')}`;
    else out += str[i];
  }
  return `${out}"`;
};

const serializeJcsInternal = (val, depth, state, seen) => {
  if (depth > MAX_JCS_DEPTH) throw new RangeError('JCS_MAX_DEPTH_EXCEEDED');
  state.visits += 1;
  if (state.visits > MAX_JCS_VISITS) throw new RangeError('JCS_MAX_VISITS_EXCEEDED');
  if (val === null) return 'null';
  const t = typeof val;
  if (t === 'boolean') return val ? 'true' : 'false';
  if (t === 'string') return escapeJcsString(val);
  if (t === 'number') {
    if (!Number.isFinite(val)) throw new TypeError('JCS_NON_FINITE_NUMBER');
    return Object.is(val, -0) || val === 0 ? '0' : val.toString();
  }
  if (t === 'bigint' || t === 'undefined' || t === 'function' || t === 'symbol') throw new TypeError(`JCS_UNSUPPORTED_TYPE_${t.toUpperCase()}`);
  if (RationalQ.isRational(val)) return escapeJcsString(val.toFractionString());
  if (seen.has(val)) throw new TypeError('JCS_CYCLE_DETECTED');
  seen.add(val);
  try {
    if (Array.isArray(val)) {
      if (state.visits + val.length > MAX_JCS_VISITS) throw new RangeError('JCS_MAX_VISITS_EXCEEDED');
      const parts = new Array(val.length);
      for (let i = 0; i < val.length; i += 1) {
        if (!hasOwn(val, i)) throw new TypeError('JCS_SPARSE_ARRAY_REJECTED');
        const desc = Object.getOwnPropertyDescriptor(val, i);
        if (!desc || !('value' in desc)) throw new TypeError('JCS_ACCESSOR_REJECTED');
        if (desc.value === undefined || typeof desc.value === 'function' || typeof desc.value === 'symbol') throw new TypeError('JCS_INVALID_ARRAY_ELEMENT');
        parts[i] = serializeJcsInternal(desc.value, depth + 1, state, seen);
      }
      return `[${parts.join(',')}]`;
    }
    if (!isPlainObject(val)) throw new TypeError('JCS_NON_PLAIN_OBJECT');
    if (Object.getOwnPropertySymbols(val).length > 0) throw new TypeError('JCS_SYMBOL_KEY_REJECTED');
    const allProps = Object.getOwnPropertyNames(val);
    if (state.visits + allProps.length > MAX_JCS_VISITS) throw new RangeError('JCS_MAX_VISITS_EXCEEDED');
    const entries = [];
    for (let i = 0; i < allProps.length; i += 1) {
      const k = allProps[i];
      if (k === '__proto__') throw new TypeError('JCS_POISON_KEY_REJECTED');
      assertWellFormedString(k, 'JCS_KEY');
      const desc = Object.getOwnPropertyDescriptor(val, k);
      if (!desc || !('value' in desc)) throw new TypeError('JCS_ACCESSOR_REJECTED');
      if (desc.enumerable && desc.value !== undefined) {
        if (typeof desc.value === 'function' || typeof desc.value === 'symbol') throw new TypeError('JCS_UNSUPPORTED_PROPERTY_VALUE');
        entries.push([k, desc.value]);
      }
    }
    entries.sort((a, b) => cmpUtf16(a[0], b[0]));
    const pairs = new Array(entries.length);
    for (let i = 0; i < entries.length; i += 1) {
      pairs[i] = `${escapeJcsString(entries[i][0])}:${serializeJcsInternal(entries[i][1], depth + 1, state, seen)}`;
    }
    return `{${pairs.join(',')}}`;
  } finally { seen.delete(val); }
};

export function canonicalizeJcs(value) { return serializeJcsInternal(value, 0, { visits: 0 }, new Set()); }

const rotr32 = (x, n) => ((x >>> n) | (x << (32 - n))) >>> 0;
const bytesToHex = (bytes) => {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) out += HEX_CHARS[bytes[i] >>> 4] + HEX_CHARS[bytes[i] & 0x0f];
  return out;
};
const hexToBytes32 = (hex) => {
  if (typeof hex !== 'string' || !/^[0-9a-f]{64}$/.test(hex)) return null;
  const out = new Uint8Array(32);
  for (let i = 0; i < 32; i += 1) out[i] = (parseInt(hex[i << 1], 16) << 4) | parseInt(hex[(i << 1) + 1], 16);
  return out;
};
const ctBytes32Equal = (a, b) => {
  if (!(a instanceof Uint8Array) || !(b instanceof Uint8Array) || a.length !== 32 || b.length !== 32) return false;
  let diff = 0;
  for (let i = 0; i < 32; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
};

const sha256Bytes = (msgBytes) => {
  const byteLen = msgBytes.length, zeroBytes = (55 - (byteLen % 64) + 64) % 64, padLen = byteLen + 1 + zeroBytes + 8;
  const padded = new Uint8Array(padLen);
  padded.set(msgBytes, 0);
  padded[byteLen] = 0x80;
  const dv = new DataView(padded.buffer, padded.byteOffset, padLen);
  dv.setBigUint64(padLen - 8, BigInt(byteLen) << 3n, false);
  const H = new Uint32Array(SHA256_H0), W = new Uint32Array(64);

  for (let off = 0; off < padLen; off += 64) {
    for (let i = 0; i < 16; i += 1) W[i] = dv.getUint32(off + (i << 2), false);
    for (let i = 16; i < 64; i += 1) {
      const w15 = W[i - 15], w2 = W[i - 2];
      const s0 = (rotr32(w15, 7) ^ rotr32(w15, 18) ^ (w15 >>> 3)) >>> 0;
      const s1 = (rotr32(w2, 17) ^ rotr32(w2, 19) ^ (w2 >>> 10)) >>> 0;
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }
    let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
    for (let i = 0; i < 64; i += 1) {
      const S1 = (rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25)) >>> 0, ch = ((e & f) ^ ((~e) & g)) >>> 0;
      const temp1 = (h + S1 + ch + SHA256_K[i] + W[i]) >>> 0;
      const S0 = (rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22)) >>> 0, maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
      const temp2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0; d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }
  const out = new Uint8Array(32), outDv = new DataView(out.buffer);
  for (let i = 0; i < 8; i += 1) outDv.setUint32(i << 2, H[i], false);
  return out;
};

export function sha256HexUtf8(str) {
  assertWellFormedString(str, 'SHA256_INPUT');
  return bytesToHex(sha256Bytes(ENC.encode(str)));
}

const rfc6962LeafHashBytes = (leafUtf8) => {
  assertWellFormedString(leafUtf8, 'MERKLE_LEAF');
  const payload = ENC.encode(leafUtf8), framed = new Uint8Array(1 + payload.length);
  framed[0] = 0x00; framed.set(payload, 1);
  return sha256Bytes(framed);
};

const rfc6962NodeHashBytes = (left32, right32) => {
  const framed = new Uint8Array(65);
  framed[0] = 0x01; framed.set(left32, 1); framed.set(right32, 33);
  return sha256Bytes(framed);
};

const largestPowerOfTwoLessThan = (m) => { let k = 1; while ((k << 1) < m) k <<= 1; return k; };
const computeMthRange = (leafDigests, lo, hi) => {
  const m = hi - lo;
  if (m === 1) return leafDigests[lo];
  const k = largestPowerOfTwoLessThan(m);
  return rfc6962NodeHashBytes(computeMthRange(leafDigests, lo, lo + k), computeMthRange(leafDigests, lo + k, hi));
};

const validateLeavesArray = (leavesUtf8) => {
  if (!Array.isArray(leavesUtf8) || leavesUtf8.length < 1 || leavesUtf8.length > MAX_MERKLE_LEAVES) {
    throw new RangeError('MERKLE_INVALID_LEAF_COUNT');
  }
  const digests = new Array(leavesUtf8.length);
  for (let i = 0; i < leavesUtf8.length; i += 1) {
    if (!hasOwn(leavesUtf8, i)) throw new TypeError('MERKLE_SPARSE_LEAVES_REJECTED');
    digests[i] = rfc6962LeafHashBytes(leavesUtf8[i]);
  }
  return digests;
};

export function buildRfc6962MerkleTree(leavesUtf8) {
  const digests = validateLeavesArray(leavesUtf8), rootBytes = computeMthRange(digests, 0, digests.length);
  return deepFreeze({ rootHex: bytesToHex(rootBytes), leafCount: digests.length, leafHashesHex: digests.map(bytesToHex) });
}

const buildAuditPath = (digests, lo, hi, targetIdx, outProof) => {
  const m = hi - lo;
  if (m <= 1) return;
  const mid = lo + largestPowerOfTwoLessThan(m);
  if (targetIdx < mid) {
    buildAuditPath(digests, lo, mid, targetIdx, outProof);
    outProof.push({ side: 'R', hashHex: bytesToHex(computeMthRange(digests, mid, hi)) });
  } else {
    buildAuditPath(digests, mid, hi, targetIdx, outProof);
    outProof.push({ side: 'L', hashHex: bytesToHex(computeMthRange(digests, lo, mid)) });
  }
};

const computeExpectedProofSides = (index, totalLeaves) => {
  const sides = [];
  let lo = 0, hi = totalLeaves;
  while (hi - lo > 1) {
    const mid = lo + largestPowerOfTwoLessThan(hi - lo);
    if (index < mid) { sides.push('R'); hi = mid; } else { sides.push('L'); lo = mid; }
  }
  return sides.reverse();
};

export function generateInclusionProof(leavesUtf8, index) {
  const digests = validateLeavesArray(leavesUtf8);
  if (!isStrictSafeInt(index) || index < 0 || index >= digests.length) throw new RangeError('MERKLE_INVALID_LEAF_INDEX');
  const proof = [];
  buildAuditPath(digests, 0, digests.length, index, proof);
  const rootBytes = computeMthRange(digests, 0, digests.length);
  return deepFreeze({ index, totalLeaves: digests.length, leafHashHex: bytesToHex(digests[index]), rootHex: bytesToHex(rootBytes), proof });
}

export function verifyInclusionProof(leafUtf8, index, totalLeaves, proof, rootHex) {
  if (!isWellFormedString(leafUtf8) || !isStrictSafeInt(totalLeaves) || totalLeaves < 1 || totalLeaves > MAX_MERKLE_LEAVES) return false;
  if (!isStrictSafeInt(index) || index < 0 || index >= totalLeaves || !Array.isArray(proof)) return false;
  const expectedRootBytes = hexToBytes32(rootHex);
  if (!expectedRootBytes) return false;
  const expectedSides = computeExpectedProofSides(index, totalLeaves);
  if (proof.length !== expectedSides.length) return false;

  let acc = rfc6962LeafHashBytes(leafUtf8);
  for (let i = 0; i < proof.length; i += 1) {
    if (!hasOwn(proof, i)) return false;
    const desc = Object.getOwnPropertyDescriptor(proof, i);
    if (!desc || !('value' in desc) || !isPlainObject(desc.value)) return false;
    const step = desc.value, sideDesc = Object.getOwnPropertyDescriptor(step, 'side'), hashDesc = Object.getOwnPropertyDescriptor(step, 'hashHex');
    if (!sideDesc || !('value' in sideDesc) || !hashDesc || !('value' in hashDesc)) return false;
    const side = sideDesc.value, siblingBytes = hexToBytes32(hashDesc.value);
    if (!siblingBytes || side !== expectedSides[i]) return false;
    acc = side === 'R' ? rfc6962NodeHashBytes(acc, siblingBytes) : rfc6962NodeHashBytes(siblingBytes, acc);
  }
  return ctBytes32Equal(acc, expectedRootBytes);
}

// PILLAR 6: Seal & Verify Federated Agentic Voucher (Cost-Zero-Stop)
const buildSevenCanonicalLeaves = ({ voucherId, expectedVersion, currentVersion, ledgerReport, consentReport, federationReport }) => [
  { leaf: 'spec_seal', spec: SPEC_ID, voucherId },
  {
    leaf: 'pacioli_double_entry', deskId: ledgerReport.deskId, baseCurrency: ledgerReport.baseCurrency,
    lineCount: ledgerReport.lineCount, totalDebitsBase: ledgerReport.totalDebitsBase,
    totalCreditsBase: ledgerReport.totalCreditsBase, budgetCapBase: ledgerReport.budgetCapBase,
  },
  {
    leaf: 'peer_pricing_parity', targetExpenseAccountId: ledgerReport.targetExpenseAccountId,
    expectedComputeCostBase: ledgerReport.expectedComputeCostBase, expectedComputeCostDec: ledgerReport.expectedComputeCostDec,
    targetExpenseDebitedBase: ledgerReport.targetExpenseDebitedBase, targetExpenseDebitedDec: ledgerReport.targetExpenseDebitedDec,
  },
  { leaf: 'consent_privacy_guard', partnerOrigin: consentReport.partnerOrigin, charCount: consentReport.charCount, maxChars: consentReport.maxChars, ok: consentReport.ok },
  { leaf: 'federation_dag_isolation', nodeCount: federationReport.nodeCount, edgeCount: federationReport.edgeCount, topologicalOrder: federationReport.topologicalOrder, unsafeBridgeActions: federationReport.unsafeBridgeActions },
  { leaf: 'optimistic_concurrency', expectedVersion, currentVersion, versionMatch: expectedVersion === currentVersion },
  { leaf: 'verdict_summary', verdict: 'VERIFIED_FEDERATED_VOUCHER', sealedAmountBase: ledgerReport.totalDebitsBase, sealedAmountBaseDec: ledgerReport.totalDebitsBaseDec },
].map((obj, idx) => ({ index: idx, name: LEAF_NAMES[idx], jcs: canonicalizeJcs(obj) }));

const computeVoucherCommitmentHex = ({ voucherId, verdict, sealedAmountBase, sealedAmountBaseDec, expectedVersion, currentVersion, merkleRootHex }) =>
  sha256HexUtf8(canonicalizeJcs({ spec: SPEC_ID, voucherId, verdict, sealedAmountBase, sealedAmountBaseDec, expectedVersion, currentVersion, merkleRootHex }));

const makeHoldVoucherBundle = (voucherId, expectedVersion, currentVersion, snap, ledger, consent, federation, findings) => deepFreeze({
  ok: false, spec: SPEC_ID, voucherId, verdict: 'FAIL_HOLD_VOUCHER',
  sealedAmountBase: '0/1', sealedAmountBaseDec: '0.00', expectedVersion, currentVersion,
  input: snap, ledger, consent, federation, merkleCertificate: null, commitmentSha256: null, findings,
});

export function sealFederatedAgenticVoucher(rawInput) {
  const mergedCounts = new Map();
  let snap = null;
  try { snap = snapshotInput(rawInput); } catch { snap = null; }
  if (!snap || typeof snap !== 'object' || Array.isArray(snap)) {
    addFindingCount(mergedCounts, 'MALFORMED_VOUCHER_INPUT', 1);
    return makeHoldVoucherBundle('', null, null, null, null, null, null, finalizeFindings(mergedCounts));
  }

  const voucherId = isNonEmptyId(snap.voucherId) ? snap.voucherId : '';
  if (!voucherId) addFindingCount(mergedCounts, 'INVALID_VOUCHER_ID', 1);
  const expectedVersion = isStrictSafeInt(snap.expectedVersion) && snap.expectedVersion >= 0 ? snap.expectedVersion : null;
  const currentVersion = isStrictSafeInt(snap.currentVersion) && snap.currentVersion >= 0 ? snap.currentVersion : null;
  if (expectedVersion === null || currentVersion === null || expectedVersion !== currentVersion) addFindingCount(mergedCounts, 'OPTIMISTIC_VERSION_CONFLICT', 1);

  const consentReport = auditPeerConsentPayload(snap.consent);
  const ledgerReport = reconcileFederatedBudgetLedger(snap.ledger);
  const federationReport = auditFederationGraphDag(snap.federation);
  for (const rep of [consentReport, ledgerReport, federationReport]) {
    for (let i = 0; i < rep.findings.length; i += 1) addFindingCount(mergedCounts, rep.findings[i].code, rep.findings[i].count);
  }

  const findings = finalizeFindings(mergedCounts);
  if (findings.length > 0) return makeHoldVoucherBundle(voucherId, expectedVersion, currentVersion, snap, ledgerReport, consentReport, federationReport, findings);

  const leaves = buildSevenCanonicalLeaves({ voucherId, expectedVersion, currentVersion, ledgerReport, consentReport, federationReport });
  const leavesUtf8 = leaves.map((l) => l.jcs), tree = buildRfc6962MerkleTree(leavesUtf8);
  const inclusionProofs = leaves.map((l, idx) => {
    const p = generateInclusionProof(leavesUtf8, idx);
    return { index: idx, name: l.name, leafJcs: l.jcs, leafHashHex: p.leafHashHex, proof: p.proof };
  });

  const merkleCertificate = { leafCount: leaves.length, rootHex: tree.rootHex, leaves: inclusionProofs };
  const sealedAmountBase = ledgerReport.totalDebitsBase, sealedAmountBaseDec = ledgerReport.totalDebitsBaseDec;
  const verdict = 'VERIFIED_FEDERATED_VOUCHER';
  const commitmentSha256 = computeVoucherCommitmentHex({ voucherId, verdict, sealedAmountBase, sealedAmountBaseDec, expectedVersion, currentVersion, merkleRootHex: tree.rootHex });

  return deepFreeze({
    ok: true, spec: SPEC_ID, voucherId, verdict, sealedAmountBase, sealedAmountBaseDec,
    expectedVersion, currentVersion, input: snap, ledger: ledgerReport, consent: consentReport,
    federation: federationReport, merkleCertificate, commitmentSha256, findings: [],
  });
}

export function verifyFederatedAgenticVoucher(rawBundle) {
  const counts = new Map();
  let bundle = null;
  try { bundle = snapshotInput(rawBundle); } catch {
    addFindingCount(counts, 'BUNDLE_SNAPSHOT_INVALID', 1);
    return deepFreeze({ ok: false, valid: false, findings: finalizeFindings(counts) });
  }
  if (!bundle || typeof bundle !== 'object' || Array.isArray(bundle)) {
    addFindingCount(counts, 'BUNDLE_NOT_OBJECT', 1);
    return deepFreeze({ ok: false, valid: false, findings: finalizeFindings(counts) });
  }
  if (bundle.spec !== SPEC_ID) addFindingCount(counts, 'SPEC_MISMATCH', 1);
  if (bundle.ok !== true || bundle.verdict !== 'VERIFIED_FEDERATED_VOUCHER') addFindingCount(counts, 'BUNDLE_NOT_VERIFIED_STATE', 1);
  if (!Array.isArray(bundle.findings) || bundle.findings.length !== 0) addFindingCount(counts, 'BUNDLE_FINDINGS_TAMPER', 1);
  if (!isNonEmptyId(bundle.voucherId)) addFindingCount(counts, 'INVALID_VOUCHER_ID', 1);
  if (!bundle.input || typeof bundle.input !== 'object' || Array.isArray(bundle.input)) {
    addFindingCount(counts, 'MISSING_BUNDLE_INPUT', 1);
    return deepFreeze({ ok: false, valid: false, findings: finalizeFindings(counts) });
  }
  if (bundle.input.voucherId !== bundle.voucherId || bundle.input.expectedVersion !== bundle.expectedVersion || bundle.input.currentVersion !== bundle.currentVersion) {
    addFindingCount(counts, 'INPUT_HEADER_MISMATCH', 1);
  }

  const recomputed = sealFederatedAgenticVoucher(bundle.input);
  if (!recomputed.ok || recomputed.verdict !== 'VERIFIED_FEDERATED_VOUCHER') {
    addFindingCount(counts, 'RECOMPUTED_PILLAR_FAILURE', 1);
    for (let i = 0; i < recomputed.findings.length; i += 1) addFindingCount(counts, recomputed.findings[i].code, recomputed.findings[i].count);
  }
  if (bundle.sealedAmountBase !== recomputed.sealedAmountBase || bundle.sealedAmountBaseDec !== recomputed.sealedAmountBaseDec) {
    addFindingCount(counts, 'SEALED_AMOUNT_TAMPER', 1);
  }
  try {
    if (canonicalizeJcs(bundle.ledger) !== canonicalizeJcs(recomputed.ledger)) addFindingCount(counts, 'LEDGER_REPORT_TAMPER', 1);
    if (canonicalizeJcs(bundle.consent) !== canonicalizeJcs(recomputed.consent)) addFindingCount(counts, 'CONSENT_REPORT_TAMPER', 1);
    if (canonicalizeJcs(bundle.federation) !== canonicalizeJcs(recomputed.federation)) addFindingCount(counts, 'FEDERATION_REPORT_TAMPER', 1);
  } catch { addFindingCount(counts, 'REPORT_JCS_INVALID', 1); }

  const cert = bundle.merkleCertificate, expectedCert = recomputed.merkleCertificate;
  if (!cert || typeof cert !== 'object' || Array.isArray(cert) || cert.leafCount !== LEAF_NAMES.length || !Array.isArray(cert.leaves) || cert.leaves.length !== LEAF_NAMES.length || !expectedCert) {
    addFindingCount(counts, 'MERKLE_CERTIFICATE_MALFORMED', 1);
    return deepFreeze({ ok: false, valid: false, findings: finalizeFindings(counts) });
  }

  const bundleRootBytes = hexToBytes32(cert.rootHex), expectedRootBytes = hexToBytes32(expectedCert.rootHex);
  if (!bundleRootBytes || !expectedRootBytes || !ctBytes32Equal(bundleRootBytes, expectedRootBytes)) addFindingCount(counts, 'MERKLE_ROOT_MISMATCH', 1);

  for (let i = 0; i < LEAF_NAMES.length; i += 1) {
    const leafEntry = cert.leaves[i], expLeaf = expectedCert.leaves[i];
    if (!leafEntry || typeof leafEntry !== 'object' || leafEntry.index !== i || leafEntry.name !== LEAF_NAMES[i] || typeof leafEntry.leafJcs !== 'string' || leafEntry.leafJcs !== expLeaf.leafJcs) {
      addFindingCount(counts, 'MERKLE_LEAF_CONTENT_TAMPER', 1); continue;
    }
    const providedLeafHashBytes = hexToBytes32(leafEntry.leafHashHex);
    if (!providedLeafHashBytes || !ctBytes32Equal(rfc6962LeafHashBytes(leafEntry.leafJcs), providedLeafHashBytes)) addFindingCount(counts, 'MERKLE_LEAF_HASH_TAMPER', 1);
    if (!verifyInclusionProof(leafEntry.leafJcs, i, LEAF_NAMES.length, leafEntry.proof, cert.rootHex)) addFindingCount(counts, 'MERKLE_INCLUSION_PROOF_INVALID', 1);
  }

  const providedCommitBytes = hexToBytes32(bundle.commitmentSha256);
  const expectedCommitBytes = recomputed.commitmentSha256 ? hexToBytes32(recomputed.commitmentSha256) : null;
  if (!providedCommitBytes || !expectedCommitBytes || !ctBytes32Equal(providedCommitBytes, expectedCommitBytes)) addFindingCount(counts, 'COMMITMENT_SEAL_TAMPER', 1);

  const findings = finalizeFindings(counts), valid = findings.length === 0;
  return deepFreeze({ ok: valid, valid, voucherId: bundle.voucherId, merkleRootHex: cert.rootHex, commitmentSha256: bundle.commitmentSha256, findings });
}

// PILLAR 7: Self-Tests & Adversarial Mutant Hunter (M01..M08 in < 120 ms)
const makeGoldenSpecimenInput = () => ({
  voucherId: 'VOUCHER-2026-DIAMOND8-001', expectedVersion: 7, currentVersion: 7,
  consent: {
    partnerOrigin: 'https://pricing-beacon.homouniversalis.ai',
    allowedPeers: ['https://pricing-beacon.homouniversalis.ai', 'https://homouniversalis.ai', 'http://localhost:8080'],
    queryText: 'Quote aggregate token compute rate for 2M input and 500k output tokens in USD tier-1.', maxChars: 140,
  },
  ledger: {
    deskId: 'pacioli-agentic-desk-eu-01', baseCurrency: 'USD', fxRatesToBase: { USD: '1', EUR: '27/25', GBP: '5/4' },
    journalLines: [
      { id: 'JL-01', debitAccountId: '5010-compute-expense', creditAccountId: '2010-ap-federated-peers', amount: '$8.50', currency: 'USD', memo: 'Peer compute workload batch A (USD)' },
      { id: 'JL-02', debitAccountId: '5010-compute-expense', creditAccountId: '2010-ap-federated-peers', amount: '€2.50', currency: 'EUR', memo: 'Peer compute workload batch B (2.50 EUR @ 27/25 = 2.70 USD)' },
      { id: 'JL-03', debitAccountId: '5010-compute-expense', creditAccountId: '2010-ap-federated-peers', amount: '£1.20', currency: 'GBP', memo: 'Peer compute workload batch C (1.20 GBP @ 5/4 = 1.50 USD)' },
    ],
    peerPricingQuote: { inputTokens: 2000000n, outputTokens: 500000, inputRatePerMillionBase: '5.00', outputRatePerMillionBase: '5.40', targetExpenseAccountId: '5010-compute-expense' },
    budgetCapBase: '$25.00',
  },
  federation: {
    nodes: [
      { id: 'agent-alpha-desk', origin: 'https://pacioli.homouniversalis.ai', kind: 'ledger-desk' },
      { id: 'agent-beta-beacon', origin: 'https://pricing-beacon.homouniversalis.ai', kind: 'pricing-oracle' },
      { id: 'agent-gamma-diamond', origin: 'https://homouniversalis.ai', kind: 'mcp-verifier' },
    ],
    delegations: [
      { from: 'agent-alpha-desk', to: 'agent-beta-beacon' },
      { from: 'agent-alpha-desk', to: 'agent-gamma-diamond' },
      { from: 'agent-beta-beacon', to: 'agent-gamma-diamond' },
    ],
    sharedBridgeActions: [
      { name: 'get_trial_balance_digest', effect: 'read' },
      { name: 'read_pricing_tier_quote', effect: 'read' },
      { name: 'verify_merkle_inclusion', effect: 'read' },
    ],
  },
});

const hasCode = (findings, code) => Array.isArray(findings) && findings.some((f) => f && f.code === code && f.count >= 1);
const assertCond = (cond, msg) => { if (!cond) throw new Error(`SELFTEST_ASSERTION_FAILED:${msg}`); };

export function runSelfTests() {
  const startMs = Date.now(), killedMutants = [];

  assertCond(sha256HexUtf8('') === 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', 'NIST_SHA256_EMPTY');
  assertCond(sha256HexUtf8('abc') === 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad', 'NIST_SHA256_ABC');
  assertCond(sha256HexUtf8('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq') === '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1', 'NIST_SHA256_56_BYTES_TWO_BLOCK');
  assertCond(sha256HexUtf8('a'.repeat(55)).length === 64 && sha256HexUtf8('a'.repeat(64)).length === 64, 'SHA256_BLOCK_BOUNDARIES');

  assertCond(RationalQ.parse('$1,250.75').toFractionString() === '5003/4', 'RATIONAL_USD');
  assertCond(RationalQ.parse('($1,250.75)').toFractionString() === '-5003/4', 'RATIONAL_ACCOUNTING_NEG');
  assertCond(RationalQ.parse('€250.00').add('£100').sub('¥15,000').toFractionString() === '-14650/1', 'RATIONAL_MULTI_CCY_PARSE');
  assertCond(RationalQ.parse('18.5%').toFractionString() === '37/200', 'RATIONAL_PERCENT');
  assertCond(RationalQ.parse('27/25').mul(250n).equals(270), 'RATIONAL_FRACTION_MUL');
  assertCond(RationalQ.parse('0.005').toDecimalString(2) === '0.00', 'BANKERS_HALF_EVEN_DOWN');
  assertCond(RationalQ.parse('0.015').toDecimalString(2) === '0.02', 'BANKERS_HALF_EVEN_UP');
  assertCond(RationalQ.parse('-0.025').toDecimalString(2) === '-0.02', 'BANKERS_NEG_HALF_EVEN');
  let rejectedBadNum = 0;
  for (const bad of [true, false, NaN, Infinity, -Infinity, -0]) { try { RationalQ.parse(bad); } catch { rejectedBadNum += 1; } }
  assertCond(rejectedBadNum === 6, 'RATIONAL_STRICT_REJECTIONS');

  const sealed = sealFederatedAgenticVoucher(deepFreeze(makeGoldenSpecimenInput()));
  assertCond(sealed.ok === true && sealed.verdict === 'VERIFIED_FEDERATED_VOUCHER', 'GOLDEN_SEAL_OK');
  assertCond(sealed.sealedAmountBase === '127/10' && sealed.sealedAmountBaseDec === '12.70', 'GOLDEN_AMOUNT');
  assertCond(sealed.merkleCertificate.leafCount === 7, 'GOLDEN_7_LEAVES');
  assertCond(canonicalizeJcs(sealed.federation.topologicalOrder) === '["agent-alpha-desk","agent-beta-beacon","agent-gamma-diamond"]', 'GOLDEN_TOPO_ORDER');
  const verifiedGolden = verifyFederatedAgenticVoucher(sealed);
  assertCond(verifiedGolden.ok === true && verifiedGolden.valid === true, 'GOLDEN_VERIFY_OK');

  const m01Input = makeGoldenSpecimenInput();
  m01Input.ledger.journalLines[0].amount = '$8.51';
  const m01Res = sealFederatedAgenticVoucher(m01Input);
  assertCond(m01Res.ok === false && m01Res.verdict === 'FAIL_HOLD_VOUCHER' && m01Res.sealedAmountBase === '0/1' && hasCode(m01Res.findings, 'PEER_PRICING_PARITY_MISMATCH'), 'M01_PARITY_DRIFT');
  killedMutants.push('M01');

  const m02Input = makeGoldenSpecimenInput();
  m02Input.federation.delegations.push({ from: 'agent-gamma-diamond', to: 'agent-alpha-desk' });
  const m02Res = sealFederatedAgenticVoucher(m02Input);
  assertCond(m02Res.ok === false && m02Res.verdict === 'FAIL_HOLD_VOUCHER' && m02Res.sealedAmountBase === '0/1' && m02Res.federation.topologicalOrder === null && hasCode(m02Res.findings, 'FEDERATION_DELEGATION_CYCLE'), 'M02_DELEGATION_CYCLE');
  killedMutants.push('M02');

  const m03Input = makeGoldenSpecimenInput();
  m03Input.federation.sharedBridgeActions.push({ name: 'drop_ledger_partition', effect: 'irreversible' });
  const m03Res = sealFederatedAgenticVoucher(m03Input);
  assertCond(m03Res.ok === false && m03Res.verdict === 'FAIL_HOLD_VOUCHER' && m03Res.sealedAmountBase === '0/1' && hasCode(m03Res.findings, 'UNSAFE_BRIDGE_WRITE_EXPOSURE'), 'M03_UNSAFE_BRIDGE');
  killedMutants.push('M03');

  const m04Input = makeGoldenSpecimenInput();
  const syntheticKey = ['sk', 'live', 'AbCdEf123456'].join('-');
  m04Input.consent.queryText = `Audit PAC-1001 for cfo@homouniversalis.ai tel +34 600 123 456 ${syntheticKey}`;
  const m04Res = sealFederatedAgenticVoucher(m04Input);
  const findingsJson = canonicalizeJcs(m04Res.consent.findings);
  assertCond(
    m04Res.ok === false && m04Res.verdict === 'FAIL_HOLD_VOUCHER' && m04Res.sealedAmountBase === '0/1' &&
      hasCode(m04Res.findings, 'PRIVATE_VOUCHER_CODE_LEAK') && hasCode(m04Res.findings, 'PII_EMAIL_LEAK') &&
      hasCode(m04Res.findings, 'PII_PHONE_LEAK') && hasCode(m04Res.findings, 'SECRET_TOKEN_LEAK') &&
      !findingsJson.includes('PAC-1001') && !findingsJson.includes('cfo@'),
    'M04_RULE14_PRIVACY_LEAK'
  );
  killedMutants.push('M04');

  const m05Input = makeGoldenSpecimenInput();
  m05Input.consent.partnerOrigin = 'https://rogue-peer.example.org';
  m05Input.consent.queryText = 'Q'.repeat(141);
  const m05Res = sealFederatedAgenticVoucher(m05Input);
  assertCond(
    m05Res.ok === false && m05Res.verdict === 'FAIL_HOLD_VOUCHER' && m05Res.sealedAmountBase === '0/1' &&
      hasCode(m05Res.findings, 'UNAUTHORIZED_PEER_ORIGIN') && hasCode(m05Res.findings, 'CONSENT_QUERY_TOO_LONG'),
    'M05_ORIGIN_AND_LEN_GATE'
  );
  killedMutants.push('M05');

  const m06Input = makeGoldenSpecimenInput();
  m06Input.currentVersion = 8;
  const m06Res = sealFederatedAgenticVoucher(m06Input);
  assertCond(m06Res.ok === false && m06Res.verdict === 'FAIL_HOLD_VOUCHER' && m06Res.sealedAmountBase === '0/1' && hasCode(m06Res.findings, 'OPTIMISTIC_VERSION_CONFLICT'), 'M06_CONCURRENCY_CONFLICT');
  killedMutants.push('M06');

  assertCond(sha256HexUtf8(sealed.merkleCertificate.leaves[0].leafJcs) !== sealed.merkleCertificate.leaves[0].leafHashHex, 'M07_DOMAIN_SEPARATION_0x00');
  const leaf6 = sealed.merkleCertificate.leaves[6];
  const wrongSideProof = leaf6.proof.map((step, idx) => (idx === 0 ? { side: step.side === 'L' ? 'R' : 'L', hashHex: step.hashHex } : step));
  assertCond(
    verifyInclusionProof(leaf6.leafJcs, 6, 7, leaf6.proof, sealed.merkleCertificate.rootHex) === true &&
      verifyInclusionProof(leaf6.leafJcs, 6, 7, wrongSideProof, sealed.merkleCertificate.rootHex) === false &&
      verifyInclusionProof(leaf6.leafJcs, 5, 7, leaf6.proof, sealed.merkleCertificate.rootHex) === false,
    'M07_ODD_TREE_PROOF_TAMPER'
  );
  killedMutants.push('M07');

  const tamperedBundle = JSON.parse(canonicalizeJcs(sealed));
  tamperedBundle.merkleCertificate.leaves[2].leafJcs = canonicalizeJcs({ leaf: 'peer_pricing_parity', tampered: true });
  tamperedBundle.commitmentSha256 = '0'.repeat(64);
  const m08Verify = verifyFederatedAgenticVoucher(tamperedBundle);
  assertCond(
    m08Verify.ok === false && m08Verify.valid === false &&
      hasCode(m08Verify.findings, 'MERKLE_LEAF_CONTENT_TAMPER') && hasCode(m08Verify.findings, 'COMMITMENT_SEAL_TAMPER'),
    'M08_BUNDLE_TAMPER'
  );
  killedMutants.push('M08');

  const elapsedMs = Date.now() - startMs;
  assertCond(elapsedMs < 120, `SELFTEST_BUDGET_EXCEEDED_${elapsedMs}MS`);
  const allPassed = killedMutants.length === 8;

  return deepFreeze({
    ok: allPassed, allPassed, spec: SPEC_ID, killedMutants, mutantCount: killedMutants.length, mutantsKilled: killedMutants.length,
    goldenMerkleRootHex: sealed.merkleCertificate.rootHex, goldenCommitmentSha256: sealed.commitmentSha256, elapsedMs,
  });
}
