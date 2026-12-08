// Registers Pacioli Agentic Ledger Desk's operations with the browser agent runtime.
// Each action listed in `agent-manifest.json` -> `actions.agentTools` becomes `website_<name>`.

import { App } from "./js/app.js";
import { PacioliData } from "./js/pacioli-data.js";

class SiteActions {
  static accountIds() {
    return PacioliData.ACCOUNTS.map((a) => a.id);
  }

  static currencyCodes() {
    return PacioliData.CURRENCIES.map((c) => c.code);
  }

  static registerActions(actions) {
    actions.register(SiteActions.getLedgerStateAction());
    actions.register(SiteActions.quoteLineConversionAction());
    actions.register(SiteActions.checkSealedVoucherAction());
    actions.register(SiteActions.addJournalLineAction());
    actions.register(SiteActions.clearDraftAction());
    actions.register(SiteActions.sealMerkleVoucherAction());
  }

  static getLedgerStateAction() {
    return {
      name: "get_ledger_state",
      description: "Read the chart of accounts, exact rational FX conversion table (USD, EUR, GBP), entry limits, accounting policies, today's date, partner and verifier links, the current draft lines with trial-balance totals, preview RFC 6962 Merkle root and draft version, plus any voucher sealed or verified in this tab. Never shows other preparers' vouchers. Call it before answering catalog or draft questions, and call it again in the same turn before sealing.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: () => App.page.readState(),
    };
  }

  static quoteLineConversionAction() {
    return {
      name: "quote_line_conversion",
      description: "Preview exact rational (BigInt p/q) USD conversion and projected trial balance for one candidate debit/credit line without changing the draft or the page. Call this when a visitor asks how much an EUR or GBP entry equals in USD or how it would affect Assets = Liabilities + Equity.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {
          debitAccountId: {
            type: "string",
            enum: SiteActions.accountIds(),
            description: "Debit account ID from website_get_ledger_state.",
          },
          creditAccountId: {
            type: "string",
            enum: SiteActions.accountIds(),
            description: "Credit account ID from website_get_ledger_state (must differ from debitAccountId).",
          },
          amount: {
            type: "string",
            minLength: 1,
            maxLength: 20,
            description: "Positive decimal amount up to 2 decimals, such as 1250.00.",
          },
          currency: {
            type: "string",
            enum: SiteActions.currencyCodes(),
            description: "Currency code (USD, EUR or GBP).",
          },
          memo: {
            type: "string",
            maxLength: 120,
            description: "Optional short memo for the preview.",
          },
        },
        required: ["debitAccountId", "creditAccountId", "amount", "currency"],
        additionalProperties: false,
      },
      execute: (args) => App.page.quoteConversion(args),
    };
  }

  static checkSealedVoucherAction() {
    return {
      name: "check_sealed_voucher",
      description: "Read and cryptographically verify a sealed voucher by exact voucherCode and preparerEmail without modifying the page. Ask the visitor for both voucherCode and preparerEmail first if either is missing.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {
          voucherCode: {
            type: "string",
            minLength: 1,
            maxLength: 40,
            description: "Exact voucher code given by the visitor, such as PAC-1001 or PAC-DEMO-101.",
          },
          preparerEmail: {
            type: "string",
            minLength: 1,
            maxLength: 120,
            description: "Preparer email address associated with the voucher.",
          },
        },
        required: ["voucherCode", "preparerEmail"],
        additionalProperties: false,
      },
      execute: (args) => App.page.checkStoredVoucher(args),
    };
  }

  static addJournalLineAction() {
    return {
      name: "add_journal_line",
      description: "Append one balanced double-entry line (debit account, credit account, positive amount, currency and 3–90 char memo) to the working draft and increment the draft version. Call this only when the visitor asks to add or draft a journal line.",
      effect: "write",
      inputSchema: {
        type: "object",
        properties: {
          debitAccountId: {
            type: "string",
            enum: SiteActions.accountIds(),
            description: "Debit account ID from website_get_ledger_state.",
          },
          creditAccountId: {
            type: "string",
            enum: SiteActions.accountIds(),
            description: "Credit account ID from website_get_ledger_state.",
          },
          amount: {
            type: "string",
            minLength: 1,
            maxLength: 20,
            description: "Positive decimal amount up to 2 decimals, such as 500.00.",
          },
          currency: {
            type: "string",
            enum: SiteActions.currencyCodes(),
            description: "Currency code (USD, EUR or GBP).",
          },
          memo: {
            type: "string",
            minLength: 1,
            maxLength: 120,
            description: "Line memo from the visitor (site requires 3 to 90 characters after trimming).",
          },
        },
        required: ["debitAccountId", "creditAccountId", "amount", "currency", "memo"],
        additionalProperties: false,
      },
      execute: (args) => App.page.addJournalLine(args),
    };
  }

  static clearDraftAction() {
    return {
      name: "clear_draft",
      description: "Remove all lines from the working draft journal and increment the draft version. Call this only when the visitor asks to clear or reset the draft.",
      effect: "write",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: () => App.page.clearDraft(),
    };
  }

  static sealMerkleVoucherAction() {
    return {
      name: "seal_merkle_voucher",
      description: "Irreversibly seal the current non-empty draft into a numbered RFC 6962 SHA-256 Merkle voucher and reset the working draft. Ask the visitor for preparerName and preparerEmail first if missing. Call website_get_ledger_state again in the same turn (or use the version returned by website_add_journal_line in the same turn) and pass that exact expectedVersion.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        properties: {
          preparerName: {
            type: "string",
            minLength: 1,
            maxLength: 80,
            description: "Preparer full name provided by the visitor (2–60 characters with letters).",
          },
          preparerEmail: {
            type: "string",
            minLength: 1,
            maxLength: 120,
            description: "Preparer email address provided by the visitor.",
          },
          note: {
            type: "string",
            maxLength: 180,
            description: "Optional audit note up to 140 characters.",
          },
          expectedVersion: {
            type: "integer",
            minimum: 0,
            maximum: 1000000,
            description: "Current draft version from website_get_ledger_state or website_add_journal_line in this turn.",
          },
        },
        required: ["preparerName", "preparerEmail", "expectedVersion"],
        additionalProperties: false,
      },
      execute: (args) => App.page.sealVoucher(args),
    };
  }
}

export const registerActions = SiteActions.registerActions;
