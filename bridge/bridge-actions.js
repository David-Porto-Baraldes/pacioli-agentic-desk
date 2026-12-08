// Shared read-only actions exposed to peer Open Agentic Web sites via `./bridge/action-bridge.html`.
// Runs in a hidden frame on this site's origin with no access to any visitor's draft or sealed vouchers.

import { PacioliData } from "../js/pacioli-data.js";
import { trustedHtml } from "../runtime/trusted-types.js";

class BridgeActions {
  static EVERY_SITE = ["*"];
  static PAGE = new URL("../index.html", import.meta.url).href;

  static registerActions(actions) {
    actions.register(BridgeActions.getLedgerStateAction());
    actions.register(BridgeActions.quoteLineConversionAction());
  }

  static getLedgerStateAction() {
    return {
      name: "get_ledger_state",
      description: "Read Pacioli Agentic Ledger Desk's public chart of accounts, exact rational FX conversion table (USD, EUR, GBP), entry limits, accounting policies and public links. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: BridgeActions.readPublicState,
    };
  }

  static quoteLineConversionAction() {
    return {
      name: "quote_line_conversion",
      description: "Preview exact rational (BigInt p/q) USD conversion and trial-balance impact for one debit/credit journal line on a fresh ledger store. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        properties: {
          debitAccountId: {
            type: "string",
            enum: PacioliData.ACCOUNTS.map((a) => a.id),
            description: "Debit account ID from website_get_ledger_state.",
          },
          creditAccountId: {
            type: "string",
            enum: PacioliData.ACCOUNTS.map((a) => a.id),
            description: "Credit account ID from website_get_ledger_state.",
          },
          amount: {
            type: "string",
            minLength: 1,
            maxLength: 20,
            description: "Positive decimal amount up to 2 decimals.",
          },
          currency: {
            type: "string",
            enum: PacioliData.CURRENCIES.map((c) => c.code),
            description: "Currency code (USD, EUR or GBP).",
          },
          memo: {
            type: "string",
            maxLength: 120,
            description: "Optional short memo.",
          },
        },
        required: ["debitAccountId", "creditAccountId", "amount", "currency"],
        additionalProperties: false,
      },
      execute: (args) => {
        const check = PacioliData.evaluateLine({
          ...args,
          memo: args.memo === undefined ? "Peer quote preview" : args.memo,
        });
        if (!check.ok) {
          return check;
        }
        return {
          ok: true,
          evaluatedLine: check.line,
          projectedTrialBalance: PacioliData.summarizeLines([check.line]),
        };
      },
    };
  }

  static async readPublicState() {
    let contact = "";
    if (typeof DOMParser !== "undefined") {
      try {
        const page = await BridgeActions.readPage(BridgeActions.PAGE);
        contact = page.querySelector("#contact-info")?.textContent.trim() || "";
      } catch {
        contact = "";
      }
    }
    return {
      siteName: PacioliData.SITE_NAME,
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
      },
      policies: PacioliData.PUBLIC_POLICIES.map((p) => ({ ...p })),
      contact: contact,
    };
  }

  static async readPage(url) {
    if (typeof DOMParser === "undefined") {
      throw new Error("Reading the site's page needs a browser.");
    }
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`The site's page answered ${response.status}.`);
    }
    const page = new DOMParser().parseFromString(trustedHtml(await response.text()), "text/html");
    const base = page.createElement("base");
    base.href = url;
    page.head.prepend(base);
    return page;
  }
}

export const registerActions = BridgeActions.registerActions;
