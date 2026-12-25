import React, { useState, useMemo, useEffect } from "react";
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  Shield,
  Target,
  Play,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Clock,
  Sparkles,
  Zap,
  Info,
} from "lucide-react";
import { SyntheticSymbol } from "../data/symbols";
import { StandardCandle } from "../services/MarketDataService";
import {
  BacktestEngine,
  BacktestOptions,
  BacktestResults,
  SimulatedTrade,
} from "../services/BacktestEngine";
import { formatPrice } from "../lib/quantEngine";

interface BacktestSimulatorPanelProps {
  symbol: SyntheticSymbol;
  timeframe: string;
  candles: StandardCandle[];
  tradingStyle?: "SCALP" | "NORMAL";
  onTradingStyleChange?: (style: "SCALP" | "NORMAL") => void;
}

export const BacktestSimulatorPanel: React.FC<BacktestSimulatorPanelProps> = ({
  symbol,
  timeframe,
  candles,
  tradingStyle = "SCALP",
  onTradingStyleChange,
}) => {
  const [sampleSize, setSampleSize] = useState<150 | 300 | 500>(300);
  const [style, setStyle] = useState<"SCALP" | "NORMAL">(tradingStyle);
  const [minConfluence, setMinConfluence] = useState<number>(60);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [activeFilter, setActiveFilter] = useState<"ALL" | "WINS" | "LOSSES">("ALL");

  // Run backtest simulation
  const [results, setResults] = useState<BacktestResults | null>(() => {
    if (candles && candles.length >= 60) {
      return BacktestEngine.runSimulation(candles, symbol, timeframe, {
        sampleSize: 300,
        style: tradingStyle,
        minConfluence: 60,
        maxHoldBars: tradingStyle === "SCALP" ? 25 : 45,
      });
    }
    return null;
  });

  // Keep execution style synced with parent workspace toggle
  useEffect(() => {
    setStyle(tradingStyle);
  }, [tradingStyle]);

  // Recompute or clear results whenever symbol, timeframe, or loaded candles change
  useEffect(() => {
    if (!candles || candles.length < 60) {
      setResults(null);
      return;
    }
    setResults(
      BacktestEngine.runSimulation(candles, symbol, timeframe, {
        sampleSize,
        style,
        minConfluence,
        maxHoldBars: style === "SCALP" ? 25 : 45,
      })
    );
  }, [symbol.ticker, timeframe, candles.length]);

  const handleRunBacktest = () => {
    setIsRunning(true);
    setTimeout(() => {
      const res = BacktestEngine.runSimulation(candles, symbol, timeframe, {
        sampleSize,
        style,
        minConfluence,
        maxHoldBars: style === "SCALP" ? 25 : 45,
      });
      setResults(res);
      setIsRunning(false);
    }, 300);
  };

  const filteredTrades = useMemo(() => {
    if (!results) return [];
    if (activeFilter === "WINS") {
      return results.trades.filter((t) => t.outcome === "WIN_TP1" || t.outcome === "WIN_TP2");
    }
    if (activeFilter === "LOSSES") {
      return results.trades.filter((t) => t.outcome === "LOSS_SL");
    }
    return results.trades;
  }, [results, activeFilter]);

  // Equity Curve SVG path generator
  const svgData = useMemo(() => {
    if (!results || results.equityCurve.length < 2) return null;

    const curve = results.equityCurve;
    const width = 640;
    const height = 160;
    const padding = 20;

    const rValues = curve.map((c) => c.cumulativeR);
    const minR = Math.min(0, ...rValues);
    const maxR = Math.max(5, ...rValues);
    const rSpan = maxR - minR || 1;

    const getX = (idx: number) =>
      padding + (idx / (curve.length - 1)) * (width - padding * 2);
    const getY = (val: number) =>
      height - padding - ((val - minR) / rSpan) * (height - padding * 2);

    const points = curve.map((c, idx) => `${getX(idx)},${getY(c.cumulativeR)}`).join(" ");

    const zeroY = getY(0);

    const areaPoints = `${getX(0)},${zeroY} ${points} ${getX(curve.length - 1)},${zeroY}`;

    return {
      points,
      areaPoints,
      zeroY,
      width,
      height,
      minR,
      maxR,
      latestR: curve[curve.length - 1]?.cumulativeR ?? 0,
    };
  }, [results]);

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* Header & Simulation Control Strip */}
      <div className="bg-[#F1F4F8] border border-slate-300 rounded-xl p-5 space-y-4 shadow-2xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-300 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <span className="font-mono text-slate-800">{symbol.ticker}</span>
              <span>·</span>
              <span className="font-mono text-slate-800">{timeframe}</span>
              <span>·</span>
              <span>Synthetic Historical Backtest</span>
            </div>
            <h2 className="text-xl font-bold font-display text-slate-900 flex items-center gap-2.5">
              <BarChart3 className="h-5 w-5 text-emerald-600" />
              <span>Hit-Rate &amp; Expectancy Simulator</span>
            </h2>
            <p className="text-xs text-slate-600">
              Walk-forward evaluation testing order entries against structural Stop Loss and TP1 / TP2 targets.
            </p>
          </div>

          <button
            type="button"
            onClick={handleRunBacktest}
            disabled={isRunning || !candles || candles.length < 50}
            className="flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition-all disabled:opacity-50 cursor-pointer shrink-0"
          >
            {isRunning ? (
              <RotateCcw className="h-4 w-4 animate-spin" />
            ) : (
              <Play className="h-4 w-4 fill-white" />
            )}
            <span>{isRunning ? "Simulating Bars..." : `Run ${sampleSize}-Candle Backtest`}</span>
          </button>
        </div>

        {/* Configuration Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          {/* Candle Sample Size */}
          <div className="space-y-1.5">
            <label className="font-semibold text-slate-700 uppercase tracking-wider text-[11px]">
              Candle Sample Size
            </label>
            <div className="grid grid-cols-3 gap-1 bg-[#DFE4EB] p-1 rounded-lg border border-slate-300 font-mono">
              {([150, 300, 500] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setSampleSize(cnt)}
                  className={`py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                    sampleSize === cnt
                      ? "bg-emerald-600 text-white shadow-2xs"
                      : "text-slate-700 hover:text-slate-900"
                  }`}
                >
                  {cnt} bars
                </button>
              ))}
            </div>
          </div>

          {/* Strategy Profile */}
          <div className="space-y-1.5">
            <label className="font-semibold text-slate-700 uppercase tracking-wider text-[11px]">
              Execution Profile
            </label>
            <div className="grid grid-cols-2 gap-1 bg-[#DFE4EB] p-1 rounded-lg border border-slate-300">
              <button
                type="button"
                onClick={() => {
                  setStyle("SCALP");
                  onTradingStyleChange?.("SCALP");
                }}
                className={`py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                  style === "SCALP"
                    ? "bg-emerald-600 text-white shadow-2xs"
                    : "text-slate-700 hover:text-slate-900"
                }`}
              >
                Scalp (1.2R / 1.8R)
              </button>
              <button
                type="button"
                onClick={() => {
                  setStyle("NORMAL");
                  onTradingStyleChange?.("NORMAL");
                }}
                className={`py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                  style === "NORMAL"
                    ? "bg-emerald-600 text-white shadow-2xs"
                    : "text-slate-700 hover:text-slate-900"
                }`}
              >
                Normal (1.5R / 2.5R)
              </button>
            </div>
          </div>

          {/* Minimum Confluence */}
          <div className="space-y-1.5">
            <label className="font-semibold text-slate-700 uppercase tracking-wider text-[11px]">
              Min Confluence Filter
            </label>
            <div className="grid grid-cols-3 gap-1 bg-[#DFE4EB] p-1 rounded-lg border border-slate-300 font-mono">
              {[50, 60, 70].map((cnf) => (
                <button
                  key={cnf}
                  type="button"
                  onClick={() => setMinConfluence(cnf)}
                  className={`py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                    minConfluence === cnf
                      ? "bg-emerald-600 text-white shadow-2xs"
                      : "text-slate-700 hover:text-slate-900"
                  }`}
                >
                  ≥ {cnf}%
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Main Results Display */}
      {results && results.totalTrades > 0 ? (
        <div className="space-y-5">
          {/* Top Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Win Rate Card */}
            <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-300 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-emerald-800 font-semibold">
                <span>Overall Win Rate</span>
                <Sparkles className="h-4 w-4 text-emerald-600" />
              </div>
              <div className="text-3xl font-mono font-bold text-emerald-950 tabular-nums">
                {results.winRatePct}%
              </div>
              <div className="text-[11px] text-emerald-800 font-medium flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                <span>
                  {results.winsTP1 + results.winsTP2} Wins / {results.lossesSL} Losses ({results.totalTrades} Setups)
                </span>
              </div>
            </div>

            {/* Net Return R Card */}
            <div className="p-4 rounded-xl bg-[#E8ECF2] border border-slate-300 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                <span>Cumulative Net Gain</span>
                <TrendingUp className="h-4 w-4 text-emerald-600" />
              </div>
              <div
                className={`text-3xl font-mono font-bold tabular-nums ${
                  results.netReturnR >= 0 ? "text-emerald-700" : "text-rose-600"
                }`}
              >
                {results.netReturnR >= 0 ? `+${results.netReturnR} R` : `${results.netReturnR} R`}
              </div>
              <div className="text-[11px] text-slate-600 font-mono">
                Avg Trade Return: ~{(results.netReturnR / results.totalTrades).toFixed(2)} R
              </div>
            </div>

            {/* Profit Factor & R:R */}
            <div className="p-4 rounded-xl bg-[#E8ECF2] border border-slate-300 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                <span>Profit Factor</span>
                <Target className="h-4 w-4 text-emerald-600" />
              </div>
              <div className="text-3xl font-mono font-bold text-slate-900 tabular-nums">
                {results.profitFactor >= 9 ? "> 9.0" : results.profitFactor.toFixed(2)}
              </div>
              <div className="text-[11px] text-slate-600 font-mono">
                Realized R:R: {results.averageRR}:1
              </div>
            </div>

            {/* Max Drawdown & Consistency */}
            <div className="p-4 rounded-xl bg-[#E8ECF2] border border-slate-300 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                <span>Max Drawdown</span>
                <Shield className="h-4 w-4 text-slate-600" />
              </div>
              <div className="text-3xl font-mono font-bold text-rose-600 tabular-nums">
                -{results.maxDrawdownR} R
              </div>
              <div className="text-[11px] text-slate-600">
                Max Consecutive Wins: {results.maxConsecutiveWins}
              </div>
            </div>
          </div>

          {/* Long vs Short Breakdown Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 bg-[#F1F4F8] border border-slate-300 rounded-xl flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-emerald-600" />
                <span className="font-bold text-slate-900">Bullish Long Setups:</span>
                <span className="text-slate-600">
                  {results.longStats.wins}/{results.longStats.total} Won
                </span>
              </div>
              <span className="font-mono font-bold text-emerald-700">
                {results.longStats.winRatePct}% Win Rate
              </span>
            </div>

            <div className="p-3.5 bg-[#F1F4F8] border border-slate-300 rounded-xl flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrendingDown className="h-4 w-4 text-rose-600" />
                <span className="font-bold text-slate-900">Bearish Short Setups:</span>
                <span className="text-slate-600">
                  {results.shortStats.wins}/{results.shortStats.total} Won
                </span>
              </div>
              <span className="font-mono font-bold text-emerald-700">
                {results.shortStats.winRatePct}% Win Rate
              </span>
            </div>
          </div>

          {/* Cumulative R Equity Curve Chart */}
          {svgData && (
            <div className="bg-[#F1F4F8] border border-slate-300 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-300 pb-2.5">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-emerald-600" />
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider font-display">
                    Cumulative Account Growth Curve (in R)
                  </h3>
                </div>
                <div className="text-xs font-mono font-bold text-emerald-700">
                  Net Gain: +{svgData.latestR} R
                </div>
              </div>

              <div className="w-full overflow-x-auto">
                <svg
                  viewBox={`0 0 ${svgData.width} ${svgData.height}`}
                  className="w-full h-40 overflow-visible"
                >
                  <defs>
                    <linearGradient id="equityGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10b981" stopOpacity="0.35" />
                      <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                    </linearGradient>
                  </defs>

                  {/* Zero Line */}
                  <line
                    x1="20"
                    y1={svgData.zeroY}
                    x2={svgData.width - 20}
                    y2={svgData.zeroY}
                    stroke="#cbd5e1"
                    strokeDasharray="4 4"
                    strokeWidth="1"
                  />

                  {/* Gradient Area */}
                  <polygon points={svgData.areaPoints} fill="url(#equityGrad)" />

                  {/* Trend Polyline */}
                  <polyline
                    points={svgData.points}
                    fill="none"
                    stroke="#059669"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 pt-1">
                <span>Start: Bar 1 (0.0 R)</span>
                <span>Sample: {results.totalCandlesEvaluated} candles</span>
                <span className="font-bold text-emerald-700">End: Trade #{results.totalTrades}</span>
              </div>
            </div>
          )}

          {/* Trade History Log Table */}
          <div className="bg-[#F1F4F8] border border-slate-300 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-300 pb-3">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-emerald-600" />
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider font-display">
                  Simulated Trade Log ({filteredTrades.length} Setups)
                </h3>
              </div>

              {/* Filter Tabs */}
              <div className="flex items-center gap-1 bg-[#DFE4EB] p-1 rounded-lg border border-slate-300 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setActiveFilter("ALL")}
                  className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
                    activeFilter === "ALL" ? "bg-emerald-600 text-white" : "text-slate-600"
                  }`}
                >
                  All ({results.trades.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveFilter("WINS")}
                  className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
                    activeFilter === "WINS" ? "bg-emerald-600 text-white" : "text-slate-600"
                  }`}
                >
                  Wins ({results.winsTP1 + results.winsTP2})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveFilter("LOSSES")}
                  className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
                    activeFilter === "LOSSES" ? "bg-emerald-600 text-white" : "text-slate-600"
                  }`}
                >
                  Losses ({results.lossesSL})
                </button>
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead>
                  <tr className="border-b border-slate-300 text-slate-500 font-sans text-[11px] uppercase tracking-wider">
                    <th className="py-2.5 pr-3">#</th>
                    <th className="py-2.5 px-3">Direction</th>
                    <th className="py-2.5 px-3">Entry</th>
                    <th className="py-2.5 px-3">Stop Loss</th>
                    <th className="py-2.5 px-3">TP1 / Target</th>
                    <th className="py-2.5 px-3">Outcome</th>
                    <th className="py-2.5 px-3 text-right">Realized R</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredTrades.map((t) => (
                    <tr key={t.id} className="hover:bg-[#E8ECF2] transition-colors">
                      <td className="py-2.5 pr-3 text-slate-500 font-semibold">{t.tradeNumber}</td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                            t.direction === "BUY"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-rose-100 text-rose-800"
                          }`}
                        >
                          {t.direction === "BUY" ? (
                            <TrendingUp className="h-3 w-3" />
                          ) : (
                            <TrendingDown className="h-3 w-3" />
                          )}
                          {t.direction}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-800">
                        {formatPrice(t.entryPrice, symbol)}
                      </td>
                      <td className="py-2.5 px-3 text-rose-700">
                        {formatPrice(t.stopLoss, symbol)}
                      </td>
                      <td className="py-2.5 px-3 text-emerald-700">
                        {formatPrice(t.tp1, symbol)}
                      </td>
                      <td className="py-2.5 px-3">
                        {t.outcome === "WIN_TP1" || t.outcome === "WIN_TP2" ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                            {t.outcome === "WIN_TP2" ? "TP2 RUNNER" : "TP1 HIT"}
                          </span>
                        ) : t.outcome === "LOSS_SL" ? (
                          <span className="inline-flex items-center gap-1 text-rose-600 font-bold">
                            <XCircle className="h-3.5 w-3.5 text-rose-600" />
                            SL BREACH
                          </span>
                        ) : (
                          <span className="text-slate-500">EXPIRED</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold tabular-nums">
                        <span
                          className={
                            t.realizedR > 0
                              ? "text-emerald-700"
                              : t.realizedR < 0
                              ? "text-rose-600"
                              : "text-slate-500"
                          }
                        >
                          {t.realizedR > 0 ? `+${t.realizedR} R` : `${t.realizedR} R`}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="p-8 text-center bg-[#F1F4F8] border border-slate-300 rounded-xl space-y-3">
          <Info className="h-8 w-8 text-slate-400 mx-auto" />
          <h3 className="text-sm font-bold text-slate-800">No Backtest Results Yet</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Click <strong>"Run {sampleSize}-Candle Backtest"</strong> above to walk forward through
            the last {sampleSize} historical candles of {symbol.ticker} and simulate SMC setups.
          </p>
        </div>
      )}
    </div>
  );
};
