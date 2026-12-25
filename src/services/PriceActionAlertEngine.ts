import { SyntheticSymbol } from "../data/symbols";
import { formatPrice, QuantitativeEvaluation } from "../lib/quantEngine";
import { StandardCandle } from "./MarketDataService";

export type AlertType =
  | "ENTRY_ZONE_TOUCH"
  | "LIQUIDITY_SWEEP_EQH"
  | "LIQUIDITY_SWEEP_EQL"
  | "LIQUIDITY_SWEEP_ASIAN"
  | "INVALIDATION_STOP_LOSS"
  | "TAKE_PROFIT_HIT";

export interface LivePriceAlert {
  id: string;
  timestamp: number;
  symbol: string;
  timeframe: string;
  type: AlertType;
  title: string;
  message: string;
  price: number;
  level: number;
  severity: "INFO" | "SUCCESS" | "WARNING" | "CRITICAL";
}

class AlertSoundSynthesizer {
  private ctx: AudioContext | null = null;

  private getAudioContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  play(type: AlertType) {
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;

      if (type === "ENTRY_ZONE_TOUCH") {
        // High-low two-tone entry chime (587Hz -> 880Hz)
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.frequency.setValueAtTime(587.33, now); // D5
        osc.frequency.setValueAtTime(880, now + 0.15); // A5
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

        osc.start(now);
        osc.stop(now + 0.45);
      } else if (type.startsWith("LIQUIDITY_SWEEP")) {
        // Rapid 3-pip sweep pulse (740Hz -> 659Hz -> 880Hz)
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.frequency.setValueAtTime(740, now);
        osc.frequency.setValueAtTime(659, now + 0.1);
        osc.frequency.setValueAtTime(880, now + 0.2);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

        osc.start(now);
        osc.stop(now + 0.5);
      } else if (type === "INVALIDATION_STOP_LOSS") {
        // Low cautionary warning buzz (260Hz -> 220Hz)
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sawtooth";
        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.frequency.setValueAtTime(260, now);
        osc.frequency.linearRampToValueAtTime(200, now + 0.4);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

        osc.start(now);
        osc.stop(now + 0.45);
      } else if (type === "TAKE_PROFIT_HIT") {
        // Bright victory ascending arpeggio (523Hz -> 659Hz -> 1046Hz)
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.12);
        osc.frequency.setValueAtTime(1046.5, now + 0.24);
        gain.gain.setValueAtTime(0.22, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

        osc.start(now);
        osc.stop(now + 0.6);
      }
    } catch {
      // Audio autoplay restricted or unavailable
    }
  }
}

export const alertSoundSynthesizer = new AlertSoundSynthesizer();

export class PriceActionAlertEngine {
  private lastTriggerMap = new Map<string, number>();
  private activeAlerts: LivePriceAlert[] = [];
  private listeners: Array<(alerts: LivePriceAlert[]) => void> = [];
  private soundEnabled: boolean = true;
  private desktopNotificationsEnabled: boolean = false;

  constructor() {
    this.checkNotificationPermission();
  }

  setSoundEnabled(enabled: boolean) {
    this.soundEnabled = enabled;
  }

  isSoundEnabled(): boolean {
    return this.soundEnabled;
  }

  private checkNotificationPermission() {
    if (typeof window !== "undefined" && "Notification" in window) {
      this.desktopNotificationsEnabled = Notification.permission === "granted";
    }
  }

  async requestNotificationPermission(): Promise<boolean> {
    if (typeof window === "undefined" || !("Notification" in window)) return false;
    try {
      const permission = await Notification.requestPermission();
      this.desktopNotificationsEnabled = permission === "granted";
      return this.desktopNotificationsEnabled;
    } catch {
      return false;
    }
  }

  subscribe(listener: (alerts: LivePriceAlert[]) => void): () => void {
    this.listeners.push(listener);
    listener([...this.activeAlerts]);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify() {
    this.listeners.forEach((l) => l([...this.activeAlerts]));
  }

  dismissAlert(id: string) {
    this.activeAlerts = this.activeAlerts.filter((a) => a.id !== id);
    this.notify();
  }

  clearAllAlerts() {
    this.activeAlerts = [];
    this.notify();
  }

  /**
   * Evaluates live tick against the quant evaluation structural scan.
   */
  evaluateTick(
    candle: StandardCandle,
    symbol: SyntheticSymbol,
    timeframe: string,
    quantEvaluation?: QuantitativeEvaluation | null
  ) {
    if (!quantEvaluation) return;

    const price = candle.close;
    const now = Date.now();
    const ticker = symbol.ticker;
    const smc = quantEvaluation.smcStructure;
    const exec = quantEvaluation.executionCard;
    const fib = quantEvaluation.fibonacci;

    // Rate-limit identical alerts per symbol: 3 minutes cooldown
    const canTrigger = (key: string, cooldownMs: number = 180000): boolean => {
      const fullKey = `${ticker}:${key}`;
      const last = this.lastTriggerMap.get(fullKey) || 0;
      if (now - last > cooldownMs) {
        this.lastTriggerMap.set(fullKey, now);
        return true;
      }
      return false;
    };

    // ------------------------------------------------------------------------
    // 1. Entry Zone Touch Alert (OTE 0.705 or Order Block zone boundary)
    // ------------------------------------------------------------------------
    if (exec && exec.entryZoneLow > 0 && exec.entryZoneHigh > 0) {
      const inZone = price >= exec.entryZoneLow && price <= exec.entryZoneHigh;
      const nearOte = Math.abs(price - fib.ote705SweetSpot) <= (quantEvaluation.fibonacci.swingHigh - quantEvaluation.fibonacci.swingLow) * 0.02;

      if ((inZone || nearOte) && canTrigger("ENTRY_ZONE", 180000)) {
        this.emitAlert({
          id: `entry-${ticker}-${now}`,
          timestamp: now,
          symbol: ticker,
          timeframe,
          type: "ENTRY_ZONE_TOUCH",
          title: `🎯 ${ticker} Entry Zone Touched`,
          message: `Live price ${formatPrice(price, symbol)} reached institutional entry boundary [${formatPrice(exec.entryZoneLow, symbol)} – ${formatPrice(exec.entryZoneHigh, symbol)}] (OTE 0.705: ${formatPrice(fib.ote705SweetSpot, symbol)}).`,
          price,
          level: exec.optimalEntry705 || fib.ote705SweetSpot,
          severity: "SUCCESS",
        });
      }
    }

    // ------------------------------------------------------------------------
    // 2. Liquidity Sweep Alerts (Equal Highs, Equal Lows, Asian High/Low)
    // ------------------------------------------------------------------------
    if (quantEvaluation.overlays?.liquidityPools) {
      for (const pool of quantEvaluation.overlays.liquidityPools) {
        if (!pool.swept && pool.price > 0) {
          const isHighSweep = pool.kind === "EQH" || pool.kind === "PDH" || pool.kind === "ASIAN_HIGH" || pool.kind === "BSL";
          const sweptNow = isHighSweep ? candle.high >= pool.price : candle.low <= pool.price;

          if (sweptNow && canTrigger(`SWEEP_${pool.kind}_${pool.price.toFixed(2)}`, 240000)) {
            const sweepType: AlertType = pool.kind === "EQH"
              ? "LIQUIDITY_SWEEP_EQH"
              : pool.kind === "EQL"
              ? "LIQUIDITY_SWEEP_EQL"
              : "LIQUIDITY_SWEEP_ASIAN";

            this.emitAlert({
              id: `sweep-${ticker}-${pool.kind}-${now}`,
              timestamp: now,
              symbol: ticker,
              timeframe,
              type: sweepType,
              title: `🌊 Liquidity Sweep Detected on ${ticker}`,
              message: `Institutional liquidity sweep of ${pool.label} at ${formatPrice(pool.price, symbol)} just executed. Watch for immediate reaction wicks.`,
              price,
              level: pool.price,
              severity: "WARNING",
            });
            break;
          }
        }
      }
    }

    // ------------------------------------------------------------------------
    // 3. Invalidation Stop Loss Alert
    // ------------------------------------------------------------------------
    if (exec && exec.invalidationSL > 0 && exec.optimalEntry705 > 0) {
      const isBull = exec.tp1_1272 > exec.optimalEntry705;
      const slBreached = isBull ? price <= exec.invalidationSL : price >= exec.invalidationSL;

      if (slBreached && canTrigger("SL_INVALIDATION", 300000)) {
        this.emitAlert({
          id: `sl-${ticker}-${now}`,
          timestamp: now,
          symbol: ticker,
          timeframe,
          type: "INVALIDATION_STOP_LOSS",
          title: `🛑 ${ticker} Stop Loss Invalidation`,
          message: `Live bar breached structural stop loss level at ${formatPrice(exec.invalidationSL, symbol)}. Setup invalidated — preserve capital.`,
          price,
          level: exec.invalidationSL,
          severity: "CRITICAL",
        });
      }
    }

    // ------------------------------------------------------------------------
    // 4. Take Profit 1 Target Alert
    // ------------------------------------------------------------------------
    if (exec && exec.tp1_1272 > 0 && exec.optimalEntry705 > 0) {
      const isBull = exec.tp1_1272 > exec.optimalEntry705;
      const tp1Hit = isBull ? price >= exec.tp1_1272 : price <= exec.tp1_1272;

      if (tp1Hit && canTrigger("TP1_TARGET", 300000)) {
        this.emitAlert({
          id: `tp1-${ticker}-${now}`,
          timestamp: now,
          symbol: ticker,
          timeframe,
          type: "TAKE_PROFIT_HIT",
          title: `🚀 Take Profit 1 (1.272 Ext) Hit!`,
          message: `${ticker} reached TP1 at ${formatPrice(exec.tp1_1272, symbol)}. Secure 50% partials and move Stop Loss to Breakeven!`,
          price,
          level: exec.tp1_1272,
          severity: "SUCCESS",
        });
      }
    }
  }

  private emitAlert(alert: LivePriceAlert) {
    this.activeAlerts.unshift(alert);
    if (this.activeAlerts.length > 20) {
      this.activeAlerts = this.activeAlerts.slice(0, 20);
    }

    if (this.soundEnabled) {
      alertSoundSynthesizer.play(alert.type);
    }

    if (this.desktopNotificationsEnabled && typeof window !== "undefined" && "Notification" in window) {
      try {
        new Notification(alert.title, {
          body: alert.message,
          icon: "/favicon.ico",
        });
      } catch {}
    }

    this.notify();
  }
}

export const priceActionAlertEngine = new PriceActionAlertEngine();
