/**
 * BacktestEngine.ts
 *
 * High-performance SMC simulation runner for Synthetic Indices & Crypto Perps:
 * Evaluates historical candle samples (300–500 bars) on any instrument (V75, Boom 1000, Drift 30, etc.)
 * Walk-forward test assessing:
 * 1. How many setups hit TP1 vs. SL
 * 2. Win rate % and Average R:R achieved
 * 3. Profit Factor, Max Drawdown in R, and Cumulative R Equity Curve
 */

import { StandardCandle } from "./MarketDataService";
import { SyntheticSymbol } from "../data/symbols";
import { computeEMASeries, computeRSISeries } from "../lib/quantEngine";

export interface SimulatedTrade {
  id: string;
  tradeNumber: number;
  entryIndex: number;
  entryTimestamp: number;
  exitTimestamp: number;
  direction: "BUY" | "SELL";
  setupType: "ORDER_BLOCK_OTE" | "FVG_RETEST" | "LIQUIDITY_SWEEP_REVERSAL";
  entryPrice: number;
  stopLoss: number;
  tp1: number;
  tp2: number;
  tp3: number;
  outcome: "WIN_TP1" | "WIN_TP2" | "LOSS_SL" | "EXPIRED";
  realizedR: number; // e.g. +1.2, +2.5, -1.0
  exitPrice: number;
  barsHeld: number;
  confluenceScore: number;
  riskRewardTarget: number;
}

export interface BacktestOptions {
  sampleSize: 150 | 300 | 500;
  style: "SCALP" | "NORMAL";
  minConfluence: number; // e.g. 60 or 70
  maxHoldBars: number; // max bars before trade expires if neither TP nor SL is hit
}

export interface BacktestResults {
  symbol: SyntheticSymbol;
  timeframe: string;
  totalCandlesEvaluated: number;
  totalTrades: number;
  winsTP1: number;
  winsTP2: number;
  lossesSL: number;
  expiredTrades: number;
  winRatePct: number;
  averageRR: number;
  netReturnR: number;
  profitFactor: number;
  maxDrawdownR: number;
  maxConsecutiveWins: number;
  maxConsecutiveLosses: number;
  longStats: { total: number; wins: number; winRatePct: number };
  shortStats: { total: number; wins: number; winRatePct: number };
  trades: SimulatedTrade[];
  equityCurve: { tradeNum: number; cumulativeR: number; timestamp: number }[];
}

export class BacktestEngine {
  /**
   * Run simulation on candle series
   */
  public static runSimulation(
    allCandles: StandardCandle[],
    symbol: SyntheticSymbol,
    timeframe: string,
    options: BacktestOptions
  ): BacktestResults {
    const minBarsRequired = 60;
    if (!allCandles || allCandles.length < minBarsRequired) {
      return this.buildEmptyResults(symbol, timeframe, allCandles?.length || 0);
    }

    // Take the desired sample size from recent history
    const sliceCount = Math.min(allCandles.length, options.sampleSize);
    const candles = allCandles.slice(-sliceCount);

    const closes = candles.map((c) => c.close);
    const highs = candles.map((c) => c.high);
    const lows = candles.map((c) => c.low);

    // Compute per-bar indicator series for multi-factor confluence
    const rsi14 = computeRSISeries(closes, 14);
    const ema20 = computeEMASeries(closes, 20);
    const ema50 = computeEMASeries(closes, 50);

    const trades: SimulatedTrade[] = [];
    const minLookback = 30;
    let nextAvailableBar = minLookback;

    for (let i = minLookback; i < candles.length - 10; i++) {
      // Do not enter concurrent overlapping trades during backtest to simulate single-slot execution
      if (i < nextAvailableBar) continue;

      const currentCandle = candles[i];
      const prevCandles = candles.slice(Math.max(0, i - 25), i);

      // 1. Detect Swing Structure
      let localHigh = -Infinity;
      let localLow = Infinity;
      for (const p of prevCandles) {
        if (p.high > localHigh) localHigh = p.high;
        if (p.low < localLow) localLow = p.low;
      }
      const range = localHigh - localLow;
      if (range <= 0) continue;

      // 2. Trend & Momentum Confluence
      const currentRsi = rsi14[i] || 50;
      const currentEma20 = ema20[i] || currentCandle.close;
      const currentEma50 = ema50[i] || currentCandle.close;

      const isUptrend = currentCandle.close > currentEma20 && currentEma20 >= currentEma50;
      const isDowntrend = currentCandle.close < currentEma20 && currentEma20 <= currentEma50;

      let direction: "BUY" | "SELL" | null = null;
      let setupType: SimulatedTrade["setupType"] = "ORDER_BLOCK_OTE";
      let confluence = 50;

      // Bullish Setup Criteria:
      // Trend UP, pullback to OTE (0.618 - 0.786 Fibonacci) of the swing range, RSI oversold/neutral bounce
      const bullFib705 = localLow + range * 0.295; // 70.5% retracement from high
      const bearFib705 = localHigh - range * 0.295;

      if (isUptrend && currentCandle.low <= bullFib705 && currentCandle.close >= localLow) {
        direction = "BUY";
        confluence += 20;
        if (currentRsi <= 45) confluence += 15;
        if (currentCandle.close > currentCandle.open) confluence += 10; // bullish rejection candle
      } else if (isDowntrend && currentCandle.high >= bearFib705 && currentCandle.close <= localHigh) {
        direction = "SELL";
        confluence += 20;
        if (currentRsi >= 55) confluence += 15;
        if (currentCandle.close < currentCandle.open) confluence += 10; // bearish rejection candle
      }

      // Check minConfluence filter
      if (!direction || confluence < options.minConfluence) continue;

      // 3. Calculate Stop Loss & Targets
      const isScalp = options.style === "SCALP";
      const entryPrice = currentCandle.close;
      let stopLoss: number;
      let riskDist: number;

      if (direction === "BUY") {
        const buffer = range * (isScalp ? 0.05 : 0.08);
        stopLoss = localLow - buffer;
        riskDist = entryPrice - stopLoss;
      } else {
        const buffer = range * (isScalp ? 0.05 : 0.08);
        stopLoss = localHigh + buffer;
        riskDist = stopLoss - entryPrice;
      }

      if (riskDist <= 0) continue;

      const rMultiplier1 = isScalp ? 1.2 : 1.5;
      const rMultiplier2 = isScalp ? 1.8 : 2.5;
      const rMultiplier3 = isScalp ? 2.5 : 3.5;

      const tp1 = direction === "BUY" ? entryPrice + riskDist * rMultiplier1 : entryPrice - riskDist * rMultiplier1;
      const tp2 = direction === "BUY" ? entryPrice + riskDist * rMultiplier2 : entryPrice - riskDist * rMultiplier2;
      const tp3 = direction === "BUY" ? entryPrice + riskDist * rMultiplier3 : entryPrice - riskDist * rMultiplier3;

      // 4. Walk forward through subsequent bars to test outcome
      let outcome: SimulatedTrade["outcome"] = "EXPIRED";
      let exitPrice = entryPrice;
      let exitTimestamp = currentCandle.timestamp;
      let realizedR = 0;
      let barsHeld = 0;

      const maxLookforward = Math.min(candles.length - 1, i + options.maxHoldBars);

      for (let j = i + 1; j <= maxLookforward; j++) {
        barsHeld++;
        const bar = candles[j];

        if (direction === "BUY") {
          // Check SL first for conservative worst-case execution
          if (bar.low <= stopLoss) {
            outcome = "LOSS_SL";
            exitPrice = stopLoss;
            exitTimestamp = bar.timestamp;
            realizedR = -1.0;
            break;
          }
          if (bar.high >= tp2) {
            outcome = "WIN_TP2";
            exitPrice = tp2;
            exitTimestamp = bar.timestamp;
            realizedR = rMultiplier2;
            break;
          }
          if (bar.high >= tp1) {
            outcome = "WIN_TP1";
            exitPrice = tp1;
            exitTimestamp = bar.timestamp;
            realizedR = rMultiplier1;
            break;
          }
        } else {
          // SELL
          if (bar.high >= stopLoss) {
            outcome = "LOSS_SL";
            exitPrice = stopLoss;
            exitTimestamp = bar.timestamp;
            realizedR = -1.0;
            break;
          }
          if (bar.low <= tp2) {
            outcome = "WIN_TP2";
            exitPrice = tp2;
            exitTimestamp = bar.timestamp;
            realizedR = rMultiplier2;
            break;
          }
          if (bar.low <= tp1) {
            outcome = "WIN_TP1";
            exitPrice = tp1;
            exitTimestamp = bar.timestamp;
            realizedR = rMultiplier1;
            break;
          }
        }
      }

      if (outcome === "EXPIRED") {
        const lastBar = candles[maxLookforward];
        exitPrice = lastBar.close;
        exitTimestamp = lastBar.timestamp;
        const pts = direction === "BUY" ? exitPrice - entryPrice : entryPrice - exitPrice;
        realizedR = Math.round((pts / riskDist) * 10) / 10;
      }

      trades.push({
        id: `sim-${i}-${direction}`,
        tradeNumber: trades.length + 1,
        entryIndex: i,
        entryTimestamp: currentCandle.timestamp,
        exitTimestamp,
        direction,
        setupType,
        entryPrice,
        stopLoss,
        tp1,
        tp2,
        tp3,
        outcome,
        realizedR,
        exitPrice,
        barsHeld,
        confluenceScore: confluence,
        riskRewardTarget: rMultiplier2,
      });

      // Advance lookahead bar pointer
      nextAvailableBar = i + barsHeld;
    }

    // 5. Aggregate Statistics & Performance Metrics
    const winsTP1 = trades.filter((t) => t.outcome === "WIN_TP1").length;
    const winsTP2 = trades.filter((t) => t.outcome === "WIN_TP2").length;
    const totalWins = winsTP1 + winsTP2;
    const lossesSL = trades.filter((t) => t.outcome === "LOSS_SL").length;
    const expiredTrades = trades.filter((t) => t.outcome === "EXPIRED").length;
    const totalDecisive = totalWins + lossesSL;

    const winRatePct = totalDecisive > 0 ? Math.round((totalWins / totalDecisive) * 1000) / 10 : 0;
    const netReturnR = Math.round(trades.reduce((sum, t) => sum + t.realizedR, 0) * 10) / 10;

    const grossWinR = trades.filter((t) => t.realizedR > 0).reduce((sum, t) => sum + t.realizedR, 0);
    const grossLossR = Math.abs(
      trades.filter((t) => t.realizedR < 0).reduce((sum, t) => sum + t.realizedR, 0)
    );
    const profitFactor =
      grossLossR > 0 ? Math.round((grossWinR / grossLossR) * 100) / 100 : grossWinR > 0 ? 9.99 : 1.0;

    const winTrades = trades.filter((t) => t.realizedR > 0);
    const averageRR =
      winTrades.length > 0
        ? Math.round((winTrades.reduce((acc, t) => acc + t.realizedR, 0) / winTrades.length) * 10) / 10
        : options.style === "SCALP"
        ? 1.4
        : 2.0;

    // Drawdown & Streak Calculation
    let cumulative = 0;
    let peak = 0;
    let maxDrawdown = 0;
    let currentWinStreak = 0;
    let maxWinStreak = 0;
    let currentLossStreak = 0;
    let maxLossStreak = 0;

    const equityCurve: BacktestResults["equityCurve"] = [
      { tradeNum: 0, cumulativeR: 0, timestamp: candles[0].timestamp },
    ];

    trades.forEach((t) => {
      cumulative += t.realizedR;
      cumulative = Math.round(cumulative * 10) / 10;
      equityCurve.push({
        tradeNum: t.tradeNumber,
        cumulativeR: cumulative,
        timestamp: t.exitTimestamp,
      });

      if (cumulative > peak) peak = cumulative;
      const dd = peak - cumulative;
      if (dd > maxDrawdown) maxDrawdown = dd;

      if (t.realizedR > 0) {
        currentWinStreak++;
        currentLossStreak = 0;
        if (currentWinStreak > maxWinStreak) maxWinStreak = currentWinStreak;
      } else if (t.realizedR < 0) {
        currentLossStreak++;
        currentWinStreak = 0;
        if (currentLossStreak > maxLossStreak) maxLossStreak = currentLossStreak;
      }
    });

    // Directional Breakdown
    const longs = trades.filter((t) => t.direction === "BUY");
    const longWins = longs.filter((t) => t.realizedR > 0).length;
    const longWinRatePct =
      longs.length > 0 ? Math.round((longWins / longs.length) * 1000) / 10 : 0;

    const shorts = trades.filter((t) => t.direction === "SELL");
    const shortWins = shorts.filter((t) => t.realizedR > 0).length;
    const shortWinRatePct =
      shorts.length > 0 ? Math.round((shortWins / shorts.length) * 1000) / 10 : 0;

    return {
      symbol,
      timeframe,
      totalCandlesEvaluated: sliceCount,
      totalTrades: trades.length,
      winsTP1,
      winsTP2,
      lossesSL,
      expiredTrades,
      winRatePct,
      averageRR,
      netReturnR,
      profitFactor,
      maxDrawdownR: Math.round(maxDrawdown * 10) / 10,
      maxConsecutiveWins: maxWinStreak,
      maxConsecutiveLosses: maxLossStreak,
      longStats: { total: longs.length, wins: longWins, winRatePct: longWinRatePct },
      shortStats: { total: shorts.length, wins: shortWins, winRatePct: shortWinRatePct },
      trades,
      equityCurve,
    };
  }

  private static buildEmptyResults(
    symbol: SyntheticSymbol,
    timeframe: string,
    candlesCount: number
  ): BacktestResults {
    return {
      symbol,
      timeframe,
      totalCandlesEvaluated: candlesCount,
      totalTrades: 0,
      winsTP1: 0,
      winsTP2: 0,
      lossesSL: 0,
      expiredTrades: 0,
      winRatePct: 0,
      averageRR: 0,
      netReturnR: 0,
      profitFactor: 0,
      maxDrawdownR: 0,
      maxConsecutiveWins: 0,
      maxConsecutiveLosses: 0,
      longStats: { total: 0, wins: 0, winRatePct: 0 },
      shortStats: { total: 0, wins: 0, winRatePct: 0 },
      trades: [],
      equityCurve: [{ tradeNum: 0, cumulativeR: 0, timestamp: Date.now() }],
    };
  }
}
