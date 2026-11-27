import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import {
  ArrowLeft,
  Sun,
  Moon,
  Bell,
  Heart,
  LayoutGrid,
  LogOut,
  Check,
  MapPin,
  Copy,
} from "lucide-react";
import {
  getCoupleSettings,
  saveCoupleSettings,
  getLocalStatus,
  saveMyStatus,
  readCurrentPosition,
} from "../lib/coupleStore";
import {
  getNotificationPermission,
  requestNotificationPermission,
  sendCoupleNotification,
} from "../lib/notifications";

function Settings() {
  const { user, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [settings, setSettings] = useState(() => getCoupleSettings(user?.id));
  const [statusState, setStatusState] = useState(() => getLocalStatus(user?.id));
  const [notifPerm, setNotifPerm] = useState(() => getNotificationPermission());
  const [savedBanner, setSavedBanner] = useState(false);
  const [locating, setLocating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState(settings.pairedCode || "");

  const coupleCode =
    settings.partnerCode || `KRJ-${(user?.id || "LOVE").slice(0, 6).toUpperCase()}`;

  const handleConnectPartner = (e) => {
    e.preventDefault();
    const clean = joinCodeInput.trim().toUpperCase();
    const next = saveCoupleSettings(user?.id, {
      ...settings,
      partnerCode: coupleCode,
      pairedCode: clean,
    });
    setSettings(next);
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 1800);
  };

  const handleSaveCouple = (e) => {
    e.preventDefault();
    const saved = saveCoupleSettings(user?.id, {
      ...settings,
      partnerCode: coupleCode,
    });
    setSettings(saved);
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 1800);
  };

  const handleToggleWidget = (key, checked) => {
    const next = {
      ...settings,
      widgets: { ...settings.widgets, [key]: checked },
    };
    setSettings(next);
    saveCoupleSettings(user?.id, next);
  };

  const handleEnableNotifications = async () => {
    const res = await requestNotificationPermission();
    setNotifPerm(res);
  };

  const handleSyncLocation = async () => {
    setLocating(true);
    try {
      const pos = await readCurrentPosition();
      const next = saveMyStatus(
        user?.id,
        {
          ...statusState.myStatus,
          lat: pos.lat,
          lng: pos.lng,
          locationName: pos.locationName,
        },
        statusState
      );
      setStatusState(next);
    } catch {
      // ignore
    } finally {
      setLocating(false);
    }
  };

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(coupleCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleSignOut = async () => {
    if (confirm("Sign out?")) {
      await signOut();
      navigate("/signin");
    }
  };

  return (
    <div className="min-h-screen flex flex-col px-4 sm:px-6 pt-6 pb-28 gap-4">
      {/* Top Bar */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => navigate("/")}
          className="flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-full glass-card"
          style={{ color: "var(--text-main)" }}
        >
          <ArrowLeft size={16} />
          Home
        </button>
        <h1
          className="text-xl font-extrabold font-serif-display"
          style={{ color: "var(--text-main)" }}
        >
          Settings
        </h1>
        <div className="w-16" />
      </div>

      {savedBanner && (
        <div className="px-4 py-2 rounded-full bg-[#22A06B] text-white text-xs font-bold flex items-center justify-center gap-1.5">
          <Check size={14} />
          Saved
        </div>
      )}

      {/* Quick Pills: Theme + Notifications */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={toggleTheme}
          className="rounded-[24px] p-4 flex flex-col justify-between gap-3 border-2 border-[#18181B]/10 shadow-[0_4px_0_rgba(24,24,27,0.06)] text-left tactile-btn"
          style={{
            backgroundColor: theme === "light" ? "#FFE66D" : "#25252C",
            color: theme === "light" ? "#18181B" : "#FAFAFA",
          }}
        >
          {theme === "light" ? <Sun size={20} /> : <Moon size={20} />}
          <div>
            <p className="text-sm font-extrabold">
              {theme === "light" ? "Light" : "Dark"}
            </p>
            <p className="text-[11px] opacity-75">Tap to switch</p>
          </div>
        </button>

        <button
          type="button"
          onClick={
            notifPerm === "granted"
              ? () =>
                  sendCoupleNotification(
                    "Kironji",
                    "Notifications are active!",
                    "/",
                    "kironji-test"
                  )
              : handleEnableNotifications
          }
          className="rounded-[24px] p-4 flex flex-col justify-between gap-3 border-2 border-[#18181B]/10 shadow-[0_4px_0_rgba(24,24,27,0.06)] text-left tactile-btn"
          style={{
            backgroundColor: notifPerm === "granted" ? "#74D680" : "#FFE0E0",
            color: "#18181B",
          }}
        >
          <Bell size={20} />
          <div>
            <p className="text-sm font-extrabold">
              {notifPerm === "granted" ? "Alerts On" : "Alerts Off"}
            </p>
            <p className="text-[11px] opacity-75">
              {notifPerm === "granted" ? "Tap to test" : "Tap to enable"}
            </p>
          </div>
        </button>
      </div>

      {/* Pair with Partner */}
      <form onSubmit={handleConnectPartner} className="glass-card rounded-[24px] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span
            className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5"
            style={{ color: "var(--text-muted)" }}
          >
            <Heart size={13} className="text-[#FF6B6B]" />
            Connect Partner
          </span>
          <button
            type="button"
            onClick={handleCopyCode}
            className="text-[11px] font-mono font-bold px-2.5 py-1 rounded-full flex items-center gap-1"
            style={{ backgroundColor: "#FFE66D", color: "#18181B" }}
          >
            <Copy size={11} />
            {copied ? "Copied" : `My Code: ${coupleCode}`}
          </button>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={joinCodeInput}
            onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
            placeholder="Paste partner's code (e.g. KRJ-XXXXXX)"
            className="flex-1 rounded-full border px-3.5 py-2 text-xs font-mono font-bold outline-none"
            style={{
              backgroundColor: "var(--bg-input)",
              borderColor: "var(--border-card)",
              color: "var(--text-main)",
            }}
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-full text-xs font-bold text-white tactile-btn shrink-0"
            style={{ backgroundColor: settings.pairedCode ? "#22A06B" : "#18181B" }}
          >
            {settings.pairedCode ? "Connected" : "Connect"}
          </button>
        </div>
      </form>

      {/* Couple Details */}
      <form onSubmit={handleSaveCouple} className="glass-card rounded-[24px] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span
            className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5"
            style={{ color: "var(--text-muted)" }}
          >
            <Heart size={13} className="text-[#FF6B6B]" />
            Us
          </span>
        </div>

        <input
          type="text"
          value={settings.partnerName}
          onChange={(e) =>
            setSettings({ ...settings, partnerName: e.target.value })
          }
          placeholder="Partner's name"
          className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none"
          style={{
            backgroundColor: "var(--bg-input)",
            borderColor: "var(--border-card)",
            color: "var(--text-main)",
          }}
        />

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label
              className="block text-[10px] font-bold uppercase mb-1"
              style={{ color: "var(--text-muted)" }}
            >
              Started
            </label>
            <input
              type="date"
              value={settings.relationshipStart}
              onChange={(e) =>
                setSettings({ ...settings, relationshipStart: e.target.value })
              }
              className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
              style={{
                backgroundColor: "var(--bg-input)",
                borderColor: "var(--border-card)",
                color: "var(--text-main)",
              }}
            />
          </div>
          <div>
            <label
              className="block text-[10px] font-bold uppercase mb-1"
              style={{ color: "var(--text-muted)" }}
            >
              Anniversary
            </label>
            <input
              type="date"
              value={settings.anniversaryDate}
              onChange={(e) =>
                setSettings({ ...settings, anniversaryDate: e.target.value })
              }
              className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
              style={{
                backgroundColor: "var(--bg-input)",
                borderColor: "var(--border-card)",
                color: "var(--text-main)",
              }}
            />
          </div>
        </div>

        <button
          type="submit"
          className="w-full py-2.5 rounded-full text-white font-bold text-xs tactile-btn"
          style={{ backgroundColor: "#18181B" }}
        >
          Save
        </button>
      </form>

      {/* Home Widgets */}
      <section className="glass-card rounded-[24px] p-4 space-y-2.5">
        <span
          className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5"
          style={{ color: "var(--text-muted)" }}
        >
          <LayoutGrid size={13} />
          Widgets
        </span>
        <div className="flex flex-wrap gap-2">
          {[
            { key: "loveTimer", label: "Together Timer" },
            { key: "partnerPulse", label: "Right Now" },
            { key: "dailySnap", label: "Daily Snaps" },
          ].map((w) => {
            const on = settings.widgets[w.key];
            return (
              <button
                key={w.key}
                type="button"
                onClick={() => handleToggleWidget(w.key, !on)}
                className="px-3.5 py-2 rounded-full text-xs font-bold border transition-all"
                style={{
                  backgroundColor: on ? "#18181B" : "var(--bg-input)",
                  color: on ? "#FFFFFF" : "var(--text-muted)",
                  borderColor: "var(--border-card)",
                }}
              >
                {on ? "✓ " : ""}
                {w.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Location + Sign Out */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={handleSyncLocation}
          disabled={locating}
          className="glass-card rounded-2xl p-3.5 flex items-center justify-center gap-2 text-xs font-bold"
          style={{ color: "var(--text-main)" }}
        >
          <MapPin size={14} className="text-[#FF6B6B]" />
          {locating ? "Syncing..." : "Sync GPS"}
        </button>

        <button
          type="button"
          onClick={handleSignOut}
          className="rounded-2xl p-3.5 flex items-center justify-center gap-2 text-xs font-bold bg-[#FFE8E8] text-[#B91C1C]"
        >
          <LogOut size={14} />
          Sign Out
        </button>
      </div>
    </div>
  );
}

export default Settings;
