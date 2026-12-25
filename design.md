# design.md — QuantSMC

## Identity
Institutional "quant terminal" for retail SMC traders. Credibility over decoration.

## Users
1. Synthetic/volatility index scalper (Deriv) — Boom/Crash, V75/V100, 1s indices
2. FX + gold intraday trader — London/NY sessions, news-aware
3. Crypto perp trader — funding, OI, BTC-correlated alts

## Voice
Precise, probabilistic, never promises. "WAIT" is a first-class answer.
No hype, no win-rate claims unless backtested.

## Tokens
```
--surface-page     #E4E8EE
--surface-raised   #F1F4F8
--surface-recessed #DFE4EB
--surface-header   rgba(236, 239, 244, 0.95)
--border-subtle    rgba(148, 163, 184, 0.35)
--border-strong    rgba(148, 163, 184, 0.55)
--text-primary     #0F172A
--text-secondary   #334155
--text-tertiary    #64748B
--accent           #059669
--accent-strong    #047857
--accent-soft      rgba(5, 150, 105, 0.10)
--state-long       #047857
--state-short      #BE123C
--state-warn       #B45309
--radius-control   8px
--radius-panel     12px
```
Type: Bricolage Grotesque (display) / Plus Jakarta Sans (UI) / JetBrains Mono (numerals)
Minimum body: **12px**. Numerals always `tabular-nums`.

## Flows
1. Land → "Scan a chart" → Verdict
2. Verdict → Why (modules, structure, liquidity) → Plan (entry/SL/3TP) → Log trade
3. Journal → stats → coach debrief → repeat

## Navigation
- Desktop (`md+`): top segmented tab strip — Analyze / Risk / Journal / Sync
- Mobile (`< md`): fixed bottom tab bar — Analyze / Risk / Journal / Sync, with
  `env(safe-area-inset-bottom)` padding. Primary reach target is the thumb zone.
- Coach opens as a slide-over sheet from every screen.

## Non-negotiables
- One primary action per screen, thumb-reachable on mobile
- Every number traceable to a visible input
- No score without a stated meaning (setup completeness ≠ win probability)
- Theme reads tokens only; components should not hardcode new hexes
- Type floor 12px — `text-[9px]`..`text-[11px]` are raised by the type-floor rule
