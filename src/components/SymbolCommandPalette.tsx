import React, { useState, useEffect, useMemo, useRef } from "react";
import { Search, X, Command, TrendingUp, Flame, Layers, Globe, Zap } from "lucide-react";
import { SYNTHETIC_SYMBOLS, SyntheticSymbol, MarketClassType } from "../data/symbols";
import { formatPrice } from "../lib/quantEngine";

interface SymbolCommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  activeSymbol: SyntheticSymbol;
  onSelectSymbol: (sym: SyntheticSymbol) => void;
}

const MARKET_CLASSES: { id: "ALL" | MarketClassType; label: string }[] = [
  { id: "ALL", label: "All Markets" },
  { id: "SYNTHETIC", label: "Synthetics & Drift" },
  { id: "CRYPTO_PERP", label: "Crypto Perps" },
  { id: "FOREX", label: "Forex" },
  { id: "COMMODITY", label: "Gold & Metals" },
  { id: "INDEX", label: "Indices" },
];

export const SymbolCommandPalette: React.FC<SymbolCommandPaletteProps> = ({
  isOpen,
  onClose,
  activeSymbol,
  onSelectSymbol,
}) => {
  const [query, setQuery] = useState("");
  const [marketFilter, setMarketFilter] = useState<"ALL" | MarketClassType>("ALL");
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setHighlightedIdx(0);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isOpen]);

  const filteredSymbols = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SYNTHETIC_SYMBOLS.filter((s) => {
      if (marketFilter !== "ALL" && s.marketType !== marketFilter) return false;
      if (!q) return true;
      return (
        s.ticker.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        (s.subCategory && s.subCategory.toLowerCase().includes(q))
      );
    });
  }, [query, marketFilter]);

  useEffect(() => {
    setHighlightedIdx(0);
  }, [filteredSymbols.length, marketFilter, query]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setHighlightedIdx((prev) => (prev + 1) % Math.max(1, filteredSymbols.length));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setHighlightedIdx((prev) =>
          (prev - 1 + Math.max(1, filteredSymbols.length)) % Math.max(1, filteredSymbols.length)
        );
      } else if (e.key === "Enter" && filteredSymbols[highlightedIdx]) {
        e.preventDefault();
        onSelectSymbol(filteredSymbols[highlightedIdx]);
        onClose();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, filteredSymbols, highlightedIdx, onSelectSymbol, onClose]);

  if (!isOpen) return null;

  const getBadgeIcon = (mt: MarketClassType) => {
    if (mt === "SYNTHETIC") return <Zap className="h-3.5 w-3.5 text-emerald-400" />;
    if (mt === "CRYPTO_PERP") return <Flame className="h-3.5 w-3.5 text-amber-400" />;
    if (mt === "COMMODITY") return <Layers className="h-3.5 w-3.5 text-yellow-400" />;
    if (mt === "INDEX") return <TrendingUp className="h-3.5 w-3.5 text-cyan-400" />;
    return <Globe className="h-3.5 w-3.5 text-emerald-300" />;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl obsidian-glass border border-white/10 shadow-[0_24px_60px_rgba(0,0,0,0.7)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Header */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/10 bg-[#12161C]/90">
          <Search className="h-4.5 w-4.5 text-emerald-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to market: V75, DRIFT30, B1000, XAUUSD, BTCUSDT.P, EURUSD..."
            className="w-full bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none font-medium"
          />
          <div className="flex items-center gap-1.5 shrink-0">
            <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono text-slate-400 bg-white/5 border border-white/10 rounded">
              ESC
            </kbd>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Filter Chips */}
        <div className="flex items-center gap-1.5 px-4 py-2.5 border-b border-white/10 bg-[#0D1116]/80 overflow-x-auto">
          {MARKET_CLASSES.map((mc) => (
            <button
              key={mc.id}
              type="button"
              onClick={() => setMarketFilter(mc.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all whitespace-nowrap cursor-pointer ${
                marketFilter === mc.id
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                  : "text-slate-400 hover:text-slate-200 bg-white/[0.03] border border-transparent"
              }`}
            >
              {mc.label}
            </button>
          ))}
        </div>

        {/* Results List */}
        <div className="max-h-[52vh] overflow-y-auto divide-y divide-white/[0.05] bg-[#0B0E11]/95">
          {filteredSymbols.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              No markets match "{query}". Try "Drift", "V75", "Boom", "BTC", or "Gold".
            </div>
          ) : (
            filteredSymbols.map((sym, idx) => {
              const isSelected = sym.ticker === activeSymbol.ticker;
              const isHighlighted = idx === highlightedIdx;
              return (
                <button
                  key={sym.ticker}
                  type="button"
                  onMouseEnter={() => setHighlightedIdx(idx)}
                  onClick={() => {
                    onSelectSymbol(sym);
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-4 py-3 text-left transition-colors cursor-pointer ${
                    isHighlighted
                      ? "bg-emerald-500/10"
                      : "hover:bg-white/[0.04]"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-8 w-8 rounded-lg bg-white/[0.04] border border-white/10 flex items-center justify-center shrink-0">
                      {getBadgeIcon(sym.marketType)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-xs text-slate-100">
                          {sym.ticker}
                        </span>
                        <span className="text-xs font-medium text-slate-300 truncate">
                          {sym.name}
                        </span>
                        {isSelected && (
                          <span className="px-1.5 py-0.5 text-[9px] font-mono font-bold rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                            ACTIVE
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {sym.category} {sym.subCategory ? `· ${sym.subCategory}` : ""}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0 font-mono">
                    <div className="text-xs font-semibold text-slate-200 tabular-nums">
                      ~{formatPrice(sym.defaultPrice, sym)}
                    </div>
                    <div className="text-[10px] text-slate-500">{sym.marketType}</div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-4 py-2.5 bg-[#12161C]/90 border-t border-white/10 text-[11px] text-slate-500">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <Command className="h-3 w-3 text-emerald-400" /> Quick Switch ({filteredSymbols.length} feeds)
            </span>
          </div>
          <div className="hidden sm:flex items-center gap-3 font-mono text-[10px]">
            <span>↑↓ Navigate</span>
            <span>↵ Select</span>
            <span>ESC Close</span>
          </div>
        </div>
      </div>
    </div>
  );
};
