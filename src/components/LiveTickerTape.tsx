import React, { useEffect, useRef, useState } from "react";
import { Activity, Search, TrendingUp, TrendingDown, Zap } from "lucide-react";
import { SYNTHETIC_SYMBOLS, SyntheticSymbol } from "../data/symbols";
import { formatPrice, QuantitativeEvaluation } from "../lib/quantEngine";
import { StandardCandle } from "../services/MarketDataService";

interface LiveTickerTapeProps {
  activeSymbol: SyntheticSymbol;
  latestCandle: StandardCandle | null;
  quantEvaluation: QuantitativeEvaluation | null;
  onSelectSymbol: (sym: SyntheticSymbol) => void;
  onOpenCommandPalette: () => void;
}

const PINNED_TICKERS = [
  "V75",
  "V100",
  "DRIFT30",
  "B1000",
  "C1000",
  "XAUUSD",
  "EURUSD",
  "BTCUSDT.P",
  "SOLUSDT.P",
];

export const LiveTickerTape: React.FC<LiveTickerTapeProps> = ({
  activeSymbol,
  latestCandle,
  quantEvaluation,
  onSelectSymbol,
  onOpenCommandPalette,
}) => {
  const prevPriceRef = useRef<number | null>(null);
  const [tickFlash, setTickFlash] = useState<"UP" | "DOWN" | null>(null);

  const livePrice = latestCandle?.close || activeSymbol.defaultPrice;

  useEffect(() => {
    if (prevPriceRef.current !== null && livePrice !== prevPriceRef.current) {
      setTickFlash(livePrice > prevPriceRef.current ? "UP" : "DOWN");
      const timer = setTimeout(() => setTickFlash(null), 320);
      prevPriceRef.current = livePrice;
      return () => clearTimeout(timer);
    }
    prevPriceRef.current = livePrice;
  }, [livePrice, activeSymbol.ticker]);

  const pinnedSymbols = PINNED_TICKERS.map((t) =>
    SYNTHETIC_SYMBOLS.find((s) => s.ticker === t)
  ).filter((s): s is SyntheticSymbol => Boolean(s));

  const bias = quantEvaluation?.directionalBias || "NEUTRAL";
  const confluencePct = quantEvaluation?.confluenceScorePct || 0;

  return (
    <div className="border-b border-white/[0.08] bg-[#0D1116]/90 backdrop-blur-md">
      <div className="max-w-[1640px] mx-auto px-4 md:px-6 py-1.5 flex items-center justify-between gap-4">
        {/* Live Active Quote with 300ms Tick Flash */}
        <div className="flex items-center gap-3 shrink-0">
          <div
            className={`flex items-center gap-2 px-2.5 py-1 rounded-lg border transition-colors duration-300 ${
              tickFlash === "UP"
                ? "bg-emerald-500/20 border-emerald-400/50 text-emerald-300"
                : tickFlash === "DOWN"
                ? "bg-rose-500/20 border-rose-400/50 text-rose-300"
                : "bg-white/[0.03] border-white/[0.08] text-slate-100"
            }`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-mono font-bold text-xs">{activeSymbol.ticker}</span>
            <span className="font-mono text-xs font-bold tabular-nums">
              {formatPrice(livePrice, activeSymbol)}
            </span>
          </div>

          {quantEvaluation && (
            <div className="hidden sm:flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white/[0.03] border border-white/[0.06] text-[11px] font-mono">
              {bias === "BULLISH" ? (
                <TrendingUp className="h-3 w-3 text-emerald-400" />
              ) : bias === "BEARISH" ? (
                <TrendingDown className="h-3 w-3 text-rose-400" />
              ) : (
                <Activity className="h-3 w-3 text-amber-400" />
              )}
              <span
                className={
                  bias === "BULLISH"
                    ? "text-emerald-400 font-bold"
                    : bias === "BEARISH"
                    ? "text-rose-400 font-bold"
                    : "text-amber-300 font-bold"
                }
              >
                {bias}
              </span>
              <span className="text-slate-600">|</span>
              <span className="text-slate-300 font-semibold">{confluencePct}% Score</span>
            </div>
          )}
        </div>

        {/* Scrollable Pinned Quick-Switch Watchlist */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
          {pinnedSymbols.map((sym) => {
            const isActive = sym.ticker === activeSymbol.ticker;
            return (
              <button
                key={sym.ticker}
                type="button"
                onClick={() => onSelectSymbol(sym)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  isActive
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-[0_0_12px_rgba(16,185,129,0.15)]"
                    : "text-slate-400 hover:text-slate-200 hover:bg-white/[0.05] border border-transparent"
                }`}
              >
                {sym.ticker}
              </button>
            );
          })}
        </div>

        {/* Ctrl+K Command Trigger */}
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="hidden md:flex items-center gap-2 px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-[11px] text-slate-300 transition-colors cursor-pointer shrink-0"
          title="Quick Market Search (Ctrl+K / Cmd+K)"
        >
          <Search className="h-3 w-3 text-emerald-400" />
          <span>Search Markets</span>
          <kbd className="px-1.5 py-0.2 text-[9px] font-mono bg-black/40 border border-white/10 rounded text-slate-400">
            Ctrl+K
          </kbd>
        </button>
      </div>
    </div>
  );
};
