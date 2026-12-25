import React, { useState, useEffect } from "react";
import {
  X,
  Copy,
  Check,
  Send,
  Zap,
  Globe,
  Radio,
  FileCode,
  MessageSquare,
  Terminal,
  ShieldAlert,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";
import {
  WebhookDispatcherService,
  WebhookConfig,
  SignalExecutionPayload,
} from "../services/WebhookDispatcherService";

interface SignalExecutionModalProps {
  isOpen: boolean;
  onClose: () => void;
  signalPayload: SignalExecutionPayload | null;
}

export const SignalExecutionModal: React.FC<SignalExecutionModalProps> = ({
  isOpen,
  onClose,
  signalPayload,
}) => {
  const [activeFormatTab, setActiveFormatTab] = useState<"telegram" | "mt5" | "json">("telegram");
  const [copied, setCopied] = useState<boolean>(false);

  // Webhook settings
  const [webhookConfig, setWebhookConfig] = useState<WebhookConfig>(() =>
    WebhookDispatcherService.loadConfig()
  );
  const [isTesting, setIsTesting] = useState<boolean>(false);
  const [isDispatching, setIsDispatching] = useState<boolean>(false);
  const [dispatchStatus, setDispatchStatus] = useState<{
    type: "idle" | "success" | "error";
    message: string;
    latency?: number;
  }>({ type: "idle", message: "" });

  useEffect(() => {
    WebhookDispatcherService.saveConfig(webhookConfig);
  }, [webhookConfig]);

  if (!isOpen || !signalPayload) return null;

  const telegramText = WebhookDispatcherService.formatTelegramDiscord(signalPayload);
  const mt5Text = WebhookDispatcherService.formatMetaTrader(signalPayload);
  const jsonText = WebhookDispatcherService.formatJSON(signalPayload);

  const currentFormattedText =
    activeFormatTab === "telegram"
      ? telegramText
      : activeFormatTab === "mt5"
      ? mt5Text
      : jsonText;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(currentFormattedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch (err) {
      console.error("Clipboard copy failed:", err);
    }
  };

  const handleTestPing = async () => {
    setIsTesting(true);
    setDispatchStatus({ type: "idle", message: "Pinging webhook endpoint..." });
    const res = await WebhookDispatcherService.testPing(webhookConfig);
    setIsTesting(false);
    if (res.success) {
      setDispatchStatus({
        type: "success",
        message: `${res.message} (Round-trip: ${res.latencyMs}ms)`,
        latency: res.latencyMs,
      });
    } else {
      setDispatchStatus({
        type: "error",
        message: res.message,
      });
    }
  };

  const handleDispatchSignal = async () => {
    setIsDispatching(true);
    setDispatchStatus({ type: "idle", message: "Dispatching live trade signal..." });
    const res = await WebhookDispatcherService.dispatch(webhookConfig, signalPayload);
    setIsDispatching(false);
    if (res.success) {
      setDispatchStatus({
        type: "success",
        message: `Signal broadcasted! ${res.message}`,
      });
    } else {
      setDispatchStatus({
        type: "error",
        message: res.message,
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="w-full max-w-2xl bg-[#F8FAFC] border border-slate-300 rounded-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#F1F4F8] border-b border-slate-300">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-emerald-600 text-white shadow-xs">
              <Zap className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 font-display flex items-center gap-2">
                One-Click Copy &amp; Webhook Order Execution
              </h2>
              <p className="text-xs text-slate-500">
                Export signal formatted for Telegram, Discord, MT5, or dispatch directly via Webhook
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {/* Active Setup Badge */}
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-[#E8ECF2] border border-slate-300 rounded-xl text-xs font-mono">
            <div className="flex items-center gap-2">
              <span
                className={`px-2 py-0.5 rounded font-bold text-[11px] ${
                  signalPayload.directionalBias === "BULLISH"
                    ? "bg-emerald-600 text-white"
                    : "bg-rose-600 text-white"
                }`}
              >
                {signalPayload.orderType}
              </span>
              <span className="font-bold text-slate-800">
                {signalPayload.symbol.ticker} ({signalPayload.timeframe})
              </span>
              <span className="text-slate-500">· {signalPayload.tradingStyle} Setup</span>
            </div>
            <div className="flex items-center gap-3 font-semibold">
              <span className="text-slate-700">R:R {signalPayload.riskRewardRatio}</span>
              <span className="text-emerald-700">Confluence {signalPayload.confluenceScorePct}%</span>
            </div>
          </div>

          {/* Section 1: Format Switcher & One-Click Copy */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 bg-[#E8ECF2] p-1 rounded-xl border border-slate-300">
                <button
                  type="button"
                  onClick={() => setActiveFormatTab("telegram")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    activeFormatTab === "telegram"
                      ? "bg-emerald-600 text-white shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>Telegram / Discord</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveFormatTab("mt5")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    activeFormatTab === "mt5"
                      ? "bg-emerald-600 text-white shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Terminal className="h-3.5 w-3.5" />
                  <span>MetaTrader (MT4/5)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveFormatTab("json")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    activeFormatTab === "json"
                      ? "bg-emerald-600 text-white shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <FileCode className="h-3.5 w-3.5" />
                  <span>JSON / Deriv Bot</span>
                </button>
              </div>

              {/* Copy Button */}
              <button
                type="button"
                onClick={handleCopy}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer ${
                  copied
                    ? "bg-emerald-600 text-white"
                    : "bg-slate-900 hover:bg-slate-800 text-white"
                }`}
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                <span>{copied ? "Copied to Clipboard!" : "Copy Order Signal"}</span>
              </button>
            </div>

            {/* Formatted Code Box */}
            <div className="relative rounded-xl border border-slate-300 bg-[#E8ECF2] p-4 font-mono text-xs text-slate-800 max-h-48 overflow-y-auto whitespace-pre-wrap leading-relaxed shadow-inner">
              {currentFormattedText}
            </div>
          </div>

          {/* Section 2: Automated Webhook Dispatcher */}
          <div className="p-4 bg-[#F1F4F8] border border-slate-300 rounded-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-300/80 pb-2.5">
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-emerald-600" />
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider font-display">
                  Live Webhook Dispatcher (Discord / Bot / Deriv / TV)
                </h3>
              </div>
              <span className="text-[10px] font-mono font-semibold text-slate-500">
                HTTP POST
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Platform Preset */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1">
                  Target Service
                </label>
                <select
                  value={webhookConfig.platform}
                  onChange={(e) =>
                    setWebhookConfig({
                      ...webhookConfig,
                      platform: e.target.value as any,
                    })
                  }
                  className="w-full bg-[#E8ECF2] border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-emerald-600 font-medium"
                >
                  <option value="DISCORD">Discord Webhook</option>
                  <option value="TELEGRAM">Telegram Bot API</option>
                  <option value="TRADINGVIEW">TradingView Alert Webhook</option>
                  <option value="DERIV_BOT">Deriv Bot / API Endpoint</option>
                  <option value="CUSTOM_POST">Custom HTTP POST Server</option>
                </select>
              </div>

              {/* URL */}
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1">
                  Webhook URL
                </label>
                <input
                  type="text"
                  placeholder="https://discord.com/api/webhooks/... or https://your-server.com/api"
                  value={webhookConfig.url}
                  onChange={(e) =>
                    setWebhookConfig({ ...webhookConfig, url: e.target.value.trim() })
                  }
                  className="w-full bg-[#E8ECF2] border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 font-mono"
                />
              </div>
            </div>

            {/* Optional Secret / Telegram Chat ID */}
            {webhookConfig.platform === "TELEGRAM" ? (
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1">
                  Telegram Chat ID / Group ID (Optional)
                </label>
                <input
                  type="text"
                  placeholder="@yourchannel or -100123456789"
                  value={webhookConfig.telegramChatId || ""}
                  onChange={(e) =>
                    setWebhookConfig({
                      ...webhookConfig,
                      telegramChatId: e.target.value.trim(),
                    })
                  }
                  className="w-full bg-[#E8ECF2] border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-800 font-mono focus:outline-none focus:border-emerald-600"
                />
              </div>
            ) : (
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1">
                  Bearer Token / Secret Header (Optional)
                </label>
                <input
                  type="password"
                  placeholder="Secret token sent via Authorization header"
                  value={webhookConfig.secretKey || ""}
                  onChange={(e) =>
                    setWebhookConfig({
                      ...webhookConfig,
                      secretKey: e.target.value.trim(),
                    })
                  }
                  className="w-full bg-[#E8ECF2] border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-800 font-mono focus:outline-none focus:border-emerald-600"
                />
                <p className="text-[10px] text-slate-500 mt-1">
                  Kept in memory only for this session — never saved to localStorage.
                </p>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={handleTestPing}
                disabled={isTesting || !webhookConfig.url}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-[#E8ECF2] hover:bg-[#DFE4EB] text-slate-800 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Radio className={`h-3.5 w-3.5 ${isTesting ? "animate-pulse text-amber-600" : ""}`} />
                <span>{isTesting ? "Testing Ping..." : "Send Test Ping"}</span>
              </button>

              <button
                type="button"
                onClick={handleDispatchSignal}
                disabled={isDispatching || !webhookConfig.url}
                className="flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-xs disabled:opacity-50 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{isDispatching ? "Dispatching..." : "Dispatch Signal Now"}</span>
              </button>
            </div>

            {/* Status Feedback Banner */}
            {dispatchStatus.type !== "idle" && (
              <div
                className={`p-3 rounded-lg border text-xs flex items-center gap-2.5 ${
                  dispatchStatus.type === "success"
                    ? "bg-emerald-50 border-emerald-300 text-emerald-900"
                    : "bg-rose-50 border-rose-300 text-rose-900"
                }`}
              >
                {dispatchStatus.type === "success" ? (
                  <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                ) : (
                  <ShieldAlert className="h-4 w-4 text-rose-600 shrink-0" />
                )}
                <span className="font-medium">{dispatchStatus.message}</span>
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3.5 bg-[#F1F4F8] border-t border-slate-300 flex items-center justify-between text-xs text-slate-500">
          <span>Signals include institutional OTE 0.705 entries with tight structural SL</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
