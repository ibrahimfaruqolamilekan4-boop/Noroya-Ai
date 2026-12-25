import React, { useState, useEffect } from "react";
import {
  Bell,
  BellOff,
  CheckCircle2,
  AlertTriangle,
  Flame,
  Volume2,
  VolumeX,
  X,
  Trash2,
  ShieldAlert,
} from "lucide-react";
import {
  priceActionAlertEngine,
  LivePriceAlert,
} from "../services/PriceActionAlertEngine";

export const PriceActionAlertBanner: React.FC = () => {
  const [alerts, setAlerts] = useState<LivePriceAlert[]>([]);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [notificationsGranted, setNotificationsGranted] = useState<boolean>(false);
  const [isOpen, setIsOpen] = useState<boolean>(false);

  useEffect(() => {
    const unsub = priceActionAlertEngine.subscribe((newAlerts) => {
      setAlerts(newAlerts);
    });
    setSoundEnabled(priceActionAlertEngine.isSoundEnabled());
    if (typeof window !== "undefined" && "Notification" in window) {
      setNotificationsGranted(Notification.permission === "granted");
    }
    return unsub;
  }, []);

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    priceActionAlertEngine.setSoundEnabled(next);
  };

  const handleEnableDesktopNotifications = async () => {
    const granted = await priceActionAlertEngine.requestNotificationPermission();
    setNotificationsGranted(granted);
  };

  const latestAlert = alerts[0];

  return (
    <div className="space-y-2">
      {/* 1. Live Floating Notification Bar when alert triggers */}
      {latestAlert && (
        <div
          className={`rounded-xl border p-3.5 shadow-md flex items-center justify-between gap-3 text-xs animate-in fade-in slide-in-from-top-2 ${
            latestAlert.severity === "CRITICAL"
              ? "bg-rose-50 border-rose-300 text-rose-950"
              : latestAlert.severity === "WARNING"
              ? "bg-amber-50 border-amber-300 text-amber-950"
              : "bg-emerald-50 border-emerald-300 text-emerald-950"
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span
              className={`p-1.5 rounded-lg shrink-0 ${
                latestAlert.severity === "CRITICAL"
                  ? "bg-rose-200 text-rose-900"
                  : latestAlert.severity === "WARNING"
                  ? "bg-amber-200 text-amber-900"
                  : "bg-emerald-200 text-emerald-900"
              }`}
            >
              {latestAlert.severity === "CRITICAL" ? (
                <ShieldAlert className="h-4 w-4" />
              ) : latestAlert.severity === "WARNING" ? (
                <Flame className="h-4 w-4" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
            </span>
            <div>
              <span className="font-bold block">{latestAlert.title}</span>
              <p className="text-[11px] opacity-90">{latestAlert.message}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsOpen(true)}
              className="text-[11px] font-semibold underline hover:opacity-80 cursor-pointer"
            >
              View All ({alerts.length})
            </button>
            <button
              type="button"
              onClick={() => priceActionAlertEngine.dismissAlert(latestAlert.id)}
              className="p-1 rounded hover:bg-black/10 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* 2. Top Control Pill Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[#E8ECF2] border border-slate-300 rounded-xl px-3.5 py-2 text-xs">
        <div className="flex items-center gap-2 font-mono">
          <Bell className="h-3.5 w-3.5 text-emerald-700" />
          <span className="font-semibold text-slate-900">
            Price-Action Alert Engine:
          </span>
          <span className="text-slate-600">
            {alerts.length > 0 ? `${alerts.length} events logged` : "Listening live for Entry & Sweeps"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {!notificationsGranted && (
            <button
              type="button"
              onClick={handleEnableDesktopNotifications}
              className="px-2.5 py-1 text-[11px] font-semibold bg-white border border-slate-300 rounded-lg text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              Enable Browser Alerts
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleSound}
            title={soundEnabled ? "Mute audio alarms" : "Enable audio alarms"}
            className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
              soundEnabled
                ? "bg-emerald-600 text-white border-emerald-600"
                : "bg-white border-slate-300 text-slate-600"
            }`}
          >
            {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            className="px-2.5 py-1 text-[11px] font-semibold bg-white border border-slate-300 rounded-lg text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            {isOpen ? "Close Log" : `Alert History (${alerts.length})`}
          </button>
        </div>
      </div>

      {/* 3. Expanded Alert Log Drawer */}
      {isOpen && (
        <div className="rounded-xl bg-[#F1F4F8] border border-slate-300 p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-300 pb-2">
            <h4 className="font-bold text-xs font-display text-slate-900">
              Live Price-Action Trigger History
            </h4>
            {alerts.length > 0 && (
              <button
                type="button"
                onClick={() => priceActionAlertEngine.clearAllAlerts()}
                className="text-[11px] font-semibold text-rose-600 hover:text-rose-800 flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="h-3 w-3" />
                <span>Clear All</span>
              </button>
            )}
          </div>

          {alerts.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500 font-mono">
              No price-action alerts triggered yet. Monitoring OTE 0.705 zones, liquidity sweeps, and invalidation stops in real-time.
            </div>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {alerts.map((a) => (
                <div
                  key={a.id}
                  className="p-2.5 rounded-lg bg-white border border-slate-300 flex items-start justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">{a.title}</span>
                      <span className="text-[10px] font-mono text-slate-400">
                        {new Date(a.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 font-sans">{a.message}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => priceActionAlertEngine.dismissAlert(a.id)}
                    className="p-1 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
