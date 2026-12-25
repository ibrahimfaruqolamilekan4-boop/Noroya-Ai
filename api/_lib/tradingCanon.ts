/**
 * tradingCanon.ts
 *
 * Enforces foundational principles from seminal Forex, Price Action,
 * Japanese Candlestick, and Trading Psychology literature into the AI engine.
 */

export interface ScholarBookPrinciple {
  id: string;
  title: string;
  author: string;
  era: string;
  coreDoctrine: string[];
}

export const FOREX_SCHOLAR_CANON: ScholarBookPrinciple[] = [
  {
    id: "trading_in_the_zone",
    title: "Trading in the Zone",
    author: "Mark Douglas",
    era: "Trading Psychology & Probabilities",
    coreDoctrine: [
      "Think in probabilities: any single trade has an uncertain outcome, even with a proven edge.",
      "Pre-define risk before entry and accept the Stop Loss completely as a normal business expense.",
      "Never chase extended candles out of FOMO or widen a Stop Loss out of fear of being wrong.",
    ],
  },
  {
    id: "sakata_five_methods",
    title: "Sakata's 5 Methods (Sakata Goho)",
    author: "Munehisa Homma (18th-Century Japanese Rice Master)",
    era: "Origin of Candlesticks & Market Sentiment",
    coreDoctrine: [
      "Sanzan (Three Mountains) & Sanzen (Three Rivers): triple top/bottom structural exhaustion reversals.",
      "Sanku (Three Gaps): three consecutive impulse gaps signal overextension and impending snapback.",
      "Sanpei (Three Soldiers/Crows) & Sanpo (Rising/Falling Three Methods): strong trend momentum and brief flag pauses.",
      "Prices reflect collective human fear and greed; fade emotional extremes at key structural boundaries.",
    ],
  },
  {
    id: "japanese_candlesticks",
    title: "Japanese Candlestick Charting Techniques",
    author: "Steve Nison",
    era: "Candlestick Price Action",
    coreDoctrine: [
      "Read the buyer-vs-seller battle inside every bar: Dojis signal indecision, Hammers/Shooting Stars signal wick rejection, Engulfing bars signal control shift.",
      "Context is mandatory: a candlestick signal ONLY has high edge when it forms at major support/resistance, a liquidity sweep, or an Order Block.",
    ],
  },
  {
    id: "ichimoku_kinko_hyo",
    title: "Ichimoku Kinko Hyo (One-Glance Equilibrium)",
    author: "Goichi Hosoda (Ichimoku Sanjin)",
    era: "Japanese Equilibrium & Trend System",
    coreDoctrine: [
      "Respect market equilibrium: price above trend cloud/EMA stack favors longs; price trapped inside equilibrium favors WAIT.",
      "Watch for momentum alignment across timeframes before committing full position size.",
    ],
  },
  {
    id: "vpa_coulling",
    title: "Volume Price Analysis (VPA)",
    author: "Anna Coulling",
    era: "Volume & Effort-vs-Result",
    coreDoctrine: [
      "Compare effort (volume / tick activity) against result (candle body spread): high volume on a tiny body with long wicks reveals absorption / fakeout traps.",
      "Validate genuine breakouts with expanding volume/momentum; fade low-volume breakouts.",
    ],
  },
  {
    id: "price_action_brooks",
    title: "Trading Price Action (Trends, Ranges & Reversals)",
    author: "Al Brooks",
    era: "Bar-by-Bar Structural Context",
    coreDoctrine: [
      "Context overrides single bars: in strong trends, most counter-trend reversal attempts fail and become continuation flags.",
      "In trading ranges, buy low, sell high, scalp quickly, and avoid buying breakouts at the top of the range.",
    ],
  },
  {
    id: "currency_market_lien",
    title: "Day Trading and Swing Trading the Currency Market",
    author: "Kathy Lien",
    era: "FX Macro & Session Timing",
    coreDoctrine: [
      "Align setups with peak liquidity windows (London Open, New York Open) and respect scheduled high-impact news catalysts.",
      "Never place tight scalp stops immediately ahead of CPI, NFP, or Central Bank rate decisions.",
    ],
  },
  {
    id: "stock_operator",
    title: "Reminiscences of a Stock Operator",
    author: "Edwin Lefèvre (Jesse Livermore)",
    era: "Speculation & Trend Riding",
    coreDoctrine: [
      "The big money is made by sitting patiently on aligned trends (scaling out at TP1, letting runners ride to TP2/TP3) rather than overtrading.",
      "Cut losses swiftly when invalidated; never average down into a losing position.",
    ],
  },
];

export function buildScholarCanonPrompt(mode: "ANALYZER" | "COACH"): string {
  const header =
    mode === "ANALYZER"
      ? `MANDATORY TRADING SCHOLAR KNOWLEDGE CANON (APPLY THESE CLASSICS TO YOUR ANALYSIS & EDUCATIONAL INSIGHT):`
      : `MASTER TRADING LITERATURE CANON (WEAVE THESE TIMELESS PRINCIPLES INTO YOUR COACHING WHEN RELEVANT):`;

  const lines = FOREX_SCHOLAR_CANON.map(
    (b, idx) =>
      `${idx + 1}. "${b.title}" (${b.author}): ${b.coreDoctrine.join(" ")}`
  ).join("\n");

  const enforcement =
    mode === "ANALYZER"
      ? `\nENFORCEMENT RULE:
- Ground your "candlestickPatterns", "marketStructure", "doActions", "dontActions", and "educationalInsight" fields in these exact classical principles (e.g., Mark Douglas's probabilistic mindset & strict SL discipline, Homma's Sakata patterns / Nison's wick rejections at S/R, Hosoda's equilibrium, Coulling's effort-vs-result fakeout check, and Al Brooks's trend-vs-range context).`
      : `\nCOACHING ENFORCEMENT:
- Whenever advising on entries, psychology, candlestick signals, or risk management, actively reference and apply lessons from these masters (e.g., Mark Douglas's probabilistic discipline, Munehisa Homma & Steve Nison's candlestick psychology, Goichi Hosoda's equilibrium, Al Brooks's context, Anna Coulling's effort-vs-result, and Jesse Livermore's patience) in plain, actionable English.`;

  return `\n${header}\n${lines}\n${enforcement}\n`;
}
