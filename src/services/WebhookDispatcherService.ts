/**
 * WebhookDispatcherService.ts
 *
 * Formats SMC quantitative trading signals for:
 * 1. Telegram / Discord formatted alert messages
 * 2. MetaTrader 4 / 5 (MT4/MT5) single-line execution EA commands
 * 3. Structured JSON payloads for Deriv Bot / TradingView / Custom Webhook endpoints
 *
 * Provides instant HTTP POST dispatcher and webhook connection verification.
 */

import { SYNTHETIC_SYMBOLS, SyntheticSymbol } from "../data/symbols";
import { formatPrice } from "../lib/quantEngine";
import { getDerivSymbolName } from "./MarketDataService";

export interface WebhookConfig {
  url: string;
  platform: "DISCORD" | "TELEGRAM" | "TRADINGVIEW" | "DERIV_BOT" | "CUSTOM_POST";
  secretKey?: string;
  telegramChatId?: string;
  autoDispatchOnSetup?: boolean;
}

export interface SignalExecutionPayload {
  symbol: SyntheticSymbol;
  timeframe: string;
  tradingStyle: "SCALP" | "NORMAL";
  orderType: string;
  directionalBias: "BULLISH" | "BEARISH" | "NEUTRAL";
  entryZoneLow: number;
  entryZoneHigh: number;
  optimalEntry705: number;
  invalidationSL: number;
  tp1: number;
  tp2: number;
  tp3: number;
  riskRewardRatio: string;
  confluenceScorePct: number;
  alignedModulesCount: number;
  holdTime: string;
  timestamp: number;
}

const STORAGE_KEY = "synthetic_smc_webhook_config_v1";

export class WebhookDispatcherService {
  /**
   * Format signal for Telegram Channel / Discord Markdown
   */
  public static formatTelegramDiscord(p: SignalExecutionPayload): string {
    const isBull = p.directionalBias === "BULLISH";
    const dirEmoji = isBull ? "🟢" : p.directionalBias === "BEARISH" ? "🔴" : "🟡";
    const action = isBull ? "BUY LIMIT" : "SELL LIMIT";
    const slDist = Math.abs(p.optimalEntry705 - p.invalidationSL);

    return [
      `${dirEmoji} **SMC QUANT SIGNAL: ${p.symbol.ticker} (${p.timeframe})**`,
      `━━━━━━━━━━━━━━━━━━━━━━━━━━━`,
      `🎯 **Action**: \`${action}\` (${p.directionalBias})`,
      `⏳ **Style**: ${p.tradingStyle === "SCALP" ? "Scalp Setup" : "Normal Swing"} (Est: ${p.holdTime})`,
      `📍 **Entry Zone**: \`${formatPrice(p.entryZoneLow, p.symbol)} – ${formatPrice(p.entryZoneHigh, p.symbol)}\``,
      `✨ **Optimal Entry (OTE 0.705)**: \`${formatPrice(p.optimalEntry705, p.symbol)}\``,
      `🛡️ **Stop Loss**: \`${formatPrice(p.invalidationSL, p.symbol)}\` (Risk: ~${slDist.toFixed(2)} pts)`,
      `🎯 **TP1 (${p.tradingStyle === "SCALP" ? "1.2R" : "1.5R"})**: \`${formatPrice(p.tp1, p.symbol)}\` (Move SL to BE)`,
      `🎯 **TP2 (${p.tradingStyle === "SCALP" ? "1.8R" : "2.5R"})**: \`${formatPrice(p.tp2, p.symbol)}\` (Main Target)`,
      `🎯 **TP3 (${p.tradingStyle === "SCALP" ? "2.5R" : "3.5R"})**: \`${formatPrice(p.tp3, p.symbol)}\` (Runner)`,
      `━━━━━━━━━━━━━━━━━━━━━━━━━━━`,
      `⚖️ **Risk:Reward**: \`${p.riskRewardRatio}\``,
      `📊 **Confluence Score**: \`${p.confluenceScorePct}%\` (${p.alignedModulesCount}/5 Checks Passed)`,
      `🕒 **Generated**: ${new Date(p.timestamp).toUTCString()}`,
      `⚡ *Synthetic SMC Quant Workstation*`,
    ].join("\n");
  }

  /**
   * Format single-line execution order for MetaTrader 4 / MetaTrader 5 Expert Advisors (EAs)
   */
  public static formatMetaTrader(p: SignalExecutionPayload): string {
    const action = p.directionalBias === "BULLISH" ? "BUY" : "SELL";
    return `${action} ${p.symbol.ticker} @ ${p.optimalEntry705.toFixed(2)} | SL: ${p.invalidationSL.toFixed(
      2
    )} | TP1: ${p.tp1.toFixed(2)} | TP2: ${p.tp2.toFixed(2)} | TP3: ${p.tp3.toFixed(2)} | RR: ${
      p.riskRewardRatio
    }`;
  }

  /**
   * Format JSON payload for TradingView Alert / Deriv Bot API / Custom Webhooks
   */
  public static formatJSON(p: SignalExecutionPayload): string {
    const jsonPayload = {
      bot: "Synthetic-SMC-Trader",
      version: "2.5",
      symbol: p.symbol.ticker,
      derivSymbol: p.symbol.marketType === "SYNTHETIC" ? getDerivSymbolName(p.symbol.ticker) : p.symbol.ticker,
      marketType: p.symbol.marketType,
      timeframe: p.timeframe,
      action: p.directionalBias === "BULLISH" ? "BUY" : "SELL",
      orderType: p.orderType,
      style: p.tradingStyle,
      entryRange: {
        low: p.entryZoneLow,
        high: p.entryZoneHigh,
        optimal705: p.optimalEntry705,
      },
      stopLoss: p.invalidationSL,
      takeProfits: {
        tp1: p.tp1,
        tp2: p.tp2,
        tp3: p.tp3,
      },
      riskRewardRatio: p.riskRewardRatio,
      confluenceScorePct: p.confluenceScorePct,
      alignedChecks: p.alignedModulesCount,
      timestamp: p.timestamp,
    };
    return JSON.stringify(jsonPayload, null, 2);
  }

  /**
   * Build Discord-compatible Embed JSON
   */
  public static buildDiscordPayload(p: SignalExecutionPayload): any {
    const isBull = p.directionalBias === "BULLISH";
    const color = isBull ? 0x10b981 : 0xf43f5e; // emerald or rose

    return {
      username: "SMC Quant Bot",
      avatar_url: "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/master-ball.png",
      content: `⚡ **New Live SMC Setup Alert for ${p.symbol.ticker}**`,
      embeds: [
        {
          title: `${isBull ? "🟢 BUY LIMIT" : "🔴 SELL LIMIT"} · ${p.symbol.name} (${p.symbol.ticker})`,
          description: `High-probability institutional ${p.tradingStyle} setup identified on **${p.timeframe}** timeframe.`,
          color,
          fields: [
            {
              name: "📍 Optimal Entry (OTE 0.705)",
              value: `\`${formatPrice(p.optimalEntry705, p.symbol)}\``,
              inline: true,
            },
            {
              name: "🛡️ Invalidation Stop Loss",
              value: `\`${formatPrice(p.invalidationSL, p.symbol)}\``,
              inline: true,
            },
            {
              name: "⚖️ Risk:Reward",
              value: `\`${p.riskRewardRatio}\``,
              inline: true,
            },
            {
              name: "🎯 TP1 (Partial)",
              value: `\`${formatPrice(p.tp1, p.symbol)}\``,
              inline: true,
            },
            {
              name: "🎯 TP2 (Main)",
              value: `\`${formatPrice(p.tp2, p.symbol)}\``,
              inline: true,
            },
            {
              name: "🎯 TP3 (Runner)",
              value: `\`${formatPrice(p.tp3, p.symbol)}\``,
              inline: true,
            },
            {
              name: "📊 Confluence Score",
              value: `**${p.confluenceScorePct}%** (${p.alignedModulesCount}/5 Passed)`,
              inline: true,
            },
            {
              name: "⏳ Estimated Hold",
              value: p.holdTime,
              inline: true,
            },
          ],
          footer: {
            text: "Synthetic SMC Trader · Institutional Quant Engine",
          },
          timestamp: new Date(p.timestamp).toISOString(),
        },
      ],
    };
  }

  /**
   * Dispatch signal over HTTP POST to target Webhook
   */
  public static async dispatch(
    config: WebhookConfig,
    payload: SignalExecutionPayload
  ): Promise<{ success: boolean; statusCode: number; message: string }> {
    if (!config.url || !config.url.startsWith("http")) {
      return { success: false, statusCode: 0, message: "Invalid or empty Webhook URL." };
    }

    try {
      let bodyData: any;
      let headers: Record<string, string> = {
        "Content-Type": "application/json",
      };

      if (config.secretKey) {
        headers["Authorization"] = `Bearer ${config.secretKey}`;
        headers["X-Webhook-Secret"] = config.secretKey;
      }

      if (config.platform === "DISCORD") {
        bodyData = this.buildDiscordPayload(payload);
      } else if (config.platform === "TELEGRAM") {
        if (config.telegramChatId) {
          bodyData = {
            chat_id: config.telegramChatId,
            text: this.formatTelegramDiscord(payload),
            parse_mode: "Markdown",
          };
        } else {
          bodyData = {
            text: this.formatTelegramDiscord(payload),
            payload: JSON.parse(this.formatJSON(payload)),
          };
        }
      } else {
        // TradingView / Deriv Bot / Generic JSON Webhook
        bodyData = JSON.parse(this.formatJSON(payload));
      }

      const res = await fetch(config.url, {
        method: "POST",
        headers,
        body: JSON.stringify(bodyData),
      });

      if (res.ok || res.status === 204) {
        return {
          success: true,
          statusCode: res.status,
          message: `Dispatched successfully to ${config.platform} (${res.status} OK).`,
        };
      }

      const text = await res.text().catch(() => "");
      return {
        success: false,
        statusCode: res.status,
        message: `HTTP ${res.status}: ${text.slice(0, 100) || res.statusText}`,
      };
    } catch (err: any) {
      return {
        success: false,
        statusCode: 0,
        message: `Network Error: ${err?.message || "Failed to reach endpoint"}`,
      };
    }
  }

  /**
   * Send a test ping to verify connectivity
   */
  public static async testPing(
    config: WebhookConfig
  ): Promise<{ success: boolean; statusCode: number; message: string; latencyMs: number }> {
    const startTime = performance.now();
    try {
      const testSymbol: SyntheticSymbol =
        SYNTHETIC_SYMBOLS.find((s) => s.ticker === "V75") || SYNTHETIC_SYMBOLS[0];
      const dummyPayload: SignalExecutionPayload = {
        symbol: testSymbol,
        timeframe: "M5",
        tradingStyle: "SCALP",
        orderType: "BUY LIMIT",
        directionalBias: "BULLISH",
        entryZoneLow: 650000,
        entryZoneHigh: 650200,
        optimalEntry705: 650100,
        invalidationSL: 645000,
        tp1: 656000,
        tp2: 662500,
        tp3: 667500,
        riskRewardRatio: "2.5:1",
        confluenceScorePct: 92,
        alignedModulesCount: 5,
        holdTime: "15–45m",
        timestamp: Date.now(),
      };

      const result = await this.dispatch(config, dummyPayload);
      const latencyMs = Math.round(performance.now() - startTime);

      return {
        ...result,
        latencyMs,
      };
    } catch (err: any) {
      return {
        success: false,
        statusCode: 0,
        message: err?.message || "Ping failed",
        latencyMs: Math.round(performance.now() - startTime),
      };
    }
  }

  public static loadConfig(): WebhookConfig {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          url: typeof parsed.url === "string" ? parsed.url : "",
          platform: parsed.platform || "DISCORD",
          autoDispatchOnSetup: Boolean(parsed.autoDispatchOnSetup),
        };
      }
    } catch {
      // fallback
    }
    return {
      url: "",
      platform: "DISCORD",
      autoDispatchOnSetup: false,
    };
  }

  public static saveConfig(cfg: WebhookConfig): void {
    try {
      // Never persist secretKey or telegramChatId in plaintext localStorage
      const safeConfig = {
        url: cfg.url,
        platform: cfg.platform,
        autoDispatchOnSetup: Boolean(cfg.autoDispatchOnSetup),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(safeConfig));
    } catch {
      // Ignore
    }
  }
}
