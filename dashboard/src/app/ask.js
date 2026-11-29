"use client";

import { useState } from "react";
import data from "../data/dashboard.json";

/*
 * Ask-the-agent (v1, minimal and honest):
 * A deterministic answer engine over the agent's own published records —
 * the baked Tokenized Stocks API snapshot and the decision log rendered on
 * this page. There is no LLM and no live chat: every answer is assembled
 * from the same numbers shown above, so it can never invent a price or a
 * decision. If a question is outside those records, it says so.
 */

const { portfolio, decisions, watchlist, brief, onchain, links } = data;

const TRACKS = {
  AAPLc: "Apple",
  AMZNc: "Amazon",
  ANTc: "Anthropic",
  CRCLc: "Circle (USDC issuer)",
  GOOGLc: "Alphabet (Google)",
  INTCc: "Intel",
  METAc: "Meta",
  MSFTc: "Microsoft",
  MSTRc: "MicroStrategy (Strategy)",
  NVDAc: "NVIDIA",
  SNDKc: "SanDisk",
  SPCXc: "SpaceX",
  TSLAc: "Tesla",
};

const fmtUSD = (n) =>
  n == null
    ? "—"
    : "$" +
      Number(n).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });

const fmtNAV = (n) => {
  if (n == null) return "—";
  const v = Number(n);
  return (
    "$" +
    v.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: v < 10 ? 4 : 2,
    })
  );
};

function findTicker(q) {
  const upper = q.toUpperCase();
  for (const item of watchlist.items) {
    const sym = item.symbol.toUpperCase();
    if (upper.includes(sym) || upper.includes(sym.replace(/C$/, ""))) {
      return item;
    }
  }
  return null;
}

function answer(raw) {
  const q = (raw || "").trim().toLowerCase();
  if (!q) return "Ask me about a token (try NVDAc), the portfolio, the latest pass, or the onchain log.";

  // --- ticker question ---
  const item = findTicker(q);
  if (item) {
    const d = decisions.items.find((x) => x.ticker === item.symbol);
    const parts = [
      `${item.symbol} tracks ${TRACKS[item.symbol] || item.name}.`,
      `Its NAV reference price is ${fmtNAV(item.nav)}, last updated ${item.nav_updated_at}${
        item.age_hours != null ? ` (${item.age_hours}h old` : ""
      }${item.stale ? ", held close — not a live quote" : ", fresh"}).`,
    ];
    if (d) {
      parts.push(
        `In the latest pass (pass #${decisions.run}) the agent's decision was ${d.side}: "${d.reason}"`
      );
    }
    parts.push("NAV is a reference value, not a buy/sell price. This is not financial advice.");
    return parts.join(" ");
  }

  // --- portfolio ---
  if (q.includes("portfolio") || q.includes("cash") || q.includes("position") || q.includes("value")) {
    return (
      `The simulated portfolio started with ${fmtUSD(portfolio.virtual_capital_usd)} of virtual funds. ` +
      `Right now: cash ${fmtUSD(portfolio.cash)}, ${portfolio.positions.length} open position(s) worth ${fmtUSD(portfolio.positions_value)}, ` +
      `total value ${fmtUSD(portfolio.total_value)} after ${portfolio.runs} decision pass(es). ` +
      `No real money is involved — it is a paper portfolio run in the open.`
    );
  }

  // --- latest pass / decisions ---
  if (q.includes("pass") || q.includes("decision") || q.includes("decide") || q.includes("latest") || q.includes("did")) {
    const buys = decisions.items.filter((d) => d.side === "SIM_BUY").length;
    const holds = decisions.items.filter((d) => d.side === "HOLD").length;
    return (
      `Latest decision pass is #${decisions.run}: ${decisions.count} decisions (${buys} simulated buy(s), ${holds} hold(s)). ` +
      `Every decision is listed above with the agent's written reason, and each one is anchored in the AgentLog contract on Base Sepolia. ` +
      `Ask about a specific token, for example "NVDAc", to hear its reason.`
    );
  }

  // --- freshness ---
  if (q.includes("fresh") || q.includes("stale") || q.includes("live") || q.includes("old") || q.includes("weekend")) {
    return watchlist.all_stale
      ? `All ${watchlist.count} NAV prices are currently held closes (${watchlist.stale_count} of ${watchlist.count} stale). The feeds run 24/5, so outside market hours they hold the last closing reference value. The agent's rules require a fresh NAV (under 6 hours old) before any simulated trade, which is why the latest pass held everything.`
      : `${watchlist.stale_count} of ${watchlist.count} NAV prices are stale right now. The agent only acts on a fresh NAV (under 6 hours old); anything older is held, with the reason published.`;
  }

  // --- onchain ---
  if (q.includes("onchain") || q.includes("contract") || q.includes("log") || q.includes("verify") || q.includes("agentlog")) {
    return (
      `Every simulated decision is written to the AgentLog contract on Base Sepolia` +
      (onchain.address ? ` at ${onchain.address}` : "") +
      (onchain.anchored_count != null
        ? ` — ${onchain.anchored_count} decisions anchored so far`
        : "") +
      `. The log is append-only with no admin functions, so the agent cannot rewrite its history. ` +
      `You can read it on Basescan (Sepolia) from the "Onchain decision log" section above.`
    );
  }

  // --- rules ---
  if (q.includes("rule") || q.includes("how") || q.includes("strategy") || q.includes("why")) {
    return (
      `The agent follows a published rule set: $100,000 virtual capital, only NAV-live names, a freshness gate (no action on a NAV older than 6 hours), ` +
      `a momentum band (simulated buy of one $5,000 step when NAV is up 1.5% or more vs the trailing reference) and a mean-reversion band (same step at 2.0% or more down), ` +
      `with caps of $10,000 per name and $60,000 total. The full rules are in the repo: ${links.github}/blob/main/agent/RULES.md`
    );
  }

  // --- brief ---
  if (q.includes("brief") || q.includes("news") || q.includes("today")) {
    return brief
      ? `The latest daily brief is ${brief.file.replace(".md", "")} — it is rendered in full in the "Latest brief" section above, with every price shown next to the time it was last updated.`
      : "No brief has been published yet.";
  }

  // --- what is this ---
  if (q.includes("stocksage") || q.includes("what") || q.includes("who") || q.includes("agent")) {
    return (
      `StockSage is an AI agent for Coinbase's tokenized stocks on Base. It publishes a plain-language daily brief of the ${watchlist.count} names that carry a NAV reference price, ` +
      `runs a simulated portfolio under published rules, and anchors every decision in an onchain log on Base Sepolia so anyone can verify its record. Research and education only — not financial advice.`
    );
  }

  return (
    "I can only answer from the agent's published records on this page — I don't guess. " +
    'Try a token name (for example "NVDAc"), or ask about the portfolio, the latest pass, price freshness, the rules, or the onchain log.'
  );
}

const EXAMPLES = [
  "What about NVDAc?",
  "How is the portfolio doing?",
  "What did the agent decide in the latest pass?",
  "Are the prices fresh?",
  "How can I verify the decisions?",
];

export default function AskAgent() {
  const [input, setInput] = useState("");
  const [reply, setReply] = useState(null);

  const ask = (text) => {
    const t = (text ?? input).trim();
    if (!t) return;
    setReply(answer(t));
  };

  return (
    <section id="ask">
      <div className="section-head">
        <h2>Ask the agent</h2>
        <span className="sub">
          Answers from the agent&apos;s published records — the API snapshot and
          decision log on this page. No guessing, no advice.
        </span>
      </div>
      <div className="card">
        <div className="ask-row">
          <input
            className="ask-input"
            type="text"
            value={input}
            placeholder="Ask about a token, the portfolio, the latest pass…"
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") ask();
            }}
            aria-label="Ask the agent a question"
          />
          <button className="btn ask-btn" type="button" onClick={() => ask()}>
            Ask
          </button>
        </div>
        <div className="ask-chips">
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              className="ask-chip"
              type="button"
              onClick={() => {
                setInput(ex);
                ask(ex);
              }}
            >
              {ex}
            </button>
          ))}
        </div>
        {reply && <p className="ask-answer">{reply}</p>}
      </div>
    </section>
  );
}
