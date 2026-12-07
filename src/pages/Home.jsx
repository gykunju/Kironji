import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import { supabase } from "../lib/supabase";
import {
  Camera,
  LogOut,
  Heart,
  MapPin,
  BatteryCharging,
  BatteryMedium,
  Settings,
  Sparkles,
  X,
  Send,
  LayoutGrid,
  RefreshCw,
  Smartphone,
  Moon,
  Sun,
  FolderPlus,
  Pin,
  Plus,
  ArrowRight,
  Flame,
  Trophy,
  Download,
  Trash2,
  Bell,
} from "lucide-react";
import SharedDoodlePad from "../components/SharedDoodlePad";
import TimeCapsules from "../components/TimeCapsules";
import {
  getNotificationPermission,
  requestNotificationPermission,
} from "../lib/notifications";
import { queueableSupabaseWrite } from "../lib/offlineQueue";
import {
  getCoupleSettings,
  saveCoupleSettings,
  getLocalStatus,
  saveMyStatus,
  readDeviceBattery,
  readCurrentPosition,
  calculateDistanceKm,
  computeRelationshipTimers,
  compressImageFile,
  withTimeout,
  safeSupabaseWrite,
  getCoupleXP,
  awardCoupleXP,
  saveImageToDevice,
  loadSharedKV,
} from "../lib/coupleStore";
import { broadcastCoupleEvent } from "../lib/notifications";

const LOCAL_PHOTOS_KEY = "kironji_local_photos_v1";
const LOCAL_COLLECTIONS_KEY = "kironji_smart_collections_v1";
const LOCAL_GALLERY_PHOTOS_KEY = "kironji_smart_gallery_photos_v1";
const LOCAL_EVENTS_KEY = "kironji_local_events_v1";

function Home() {
  const { user, profile, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [photos, setPhotos] = useState([]);
  const [collections, setCollections] = useState([]);
  const [pinnedEvents, setPinnedEvents] = useState([]);
  const [loadingPhotos, setLoadingPhotos] = useState(true);
  const [settings, setSettings] = useState(() => getCoupleSettings(user?.id));
  const [statusState, setStatusState] = useState(() => getLocalStatus(user?.id));
  const [timers, setTimers] = useState(() =>
    computeRelationshipTimers(settings.relationshipStart, settings.anniversaryDate)
  );

  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [showSnapModal, setShowSnapModal] = useState(false);
  const [showWidgetInfoModal, setShowWidgetInfoModal] = useState(false);
  const [expandedSnap, setExpandedSnap] = useState(null);
  const [selectedSaveColId, setSelectedSaveColId] = useState("");
  const [savedToColNotice, setSavedToColNotice] = useState("");

  const [nudgeSent, setNudgeSent] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [batterySupported, setBatterySupported] = useState(false);
  const [notifPerm, setNotifPerm] = useState(() => getNotificationPermission());
  const [coupleXP, setCoupleXP] = useState(() => getCoupleXP(user?.id));

  const handleEnableNotifications = async () => {
    const res = await requestNotificationPermission();
    setNotifPerm(res);
  };

  const handleAwardXP = (pts = 15) => {
    setCoupleXP(awardCoupleXP(user?.id, pts));
  };

  const [snapPreview, setSnapPreview] = useState("");
  const [snapCaption, setSnapCaption] = useState("");
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  const [statusDraft, setStatusDraft] = useState(statusState.myStatus);
  const [settingsDraft, setSettingsDraft] = useState(settings);

  useEffect(() => {
    if (!user) return;
    const loadedSettings = getCoupleSettings(user.id);
    setSettings(loadedSettings);
    setSettingsDraft(loadedSettings);

    const loadedStatus = getLocalStatus(user.id);
    setStatusState(loadedStatus);
    setStatusDraft(loadedStatus.myStatus);

    try {
      const cols = JSON.parse(
        localStorage.getItem(`${LOCAL_COLLECTIONS_KEY}_${user.id}`) || "[]"
      );
      setCollections(cols);
      if (cols.length > 0) setSelectedSaveColId(cols[0].id);
    } catch {
      setCollections([]);
    }

    try {
      const evts = JSON.parse(
        localStorage.getItem(`${LOCAL_EVENTS_KEY}_${user.id}`) || "[]"
      );
      const upcomingPinned = evts
        .filter(
          (e) =>
            e.pinToHome && new Date(e.date) >= new Date(new Date().toDateString())
        )
        .sort((a, b) => new Date(a.date) - new Date(b.date));
      setPinnedEvents(upcomingPinned);
    } catch {
      setPinnedEvents([]);
    }

    fetchPhotos();
    fetchPartnerLiveStatus();
    syncBattery();

    // Load shared relationship & anniversary dates from Supabase couple_shared
    loadSharedKV("couple_dates").then((remoteDates) => {
      if (remoteDates?.relationshipStart || remoteDates?.anniversaryDate) {
        setSettings((prev) => {
          const merged = {
            ...prev,
            relationshipStart: remoteDates.relationshipStart || prev.relationshipStart,
            anniversaryDate: remoteDates.anniversaryDate || prev.anniversaryDate,
          };
          localStorage.setItem(
            `kironji_couple_settings_v1_${user.id}`,
            JSON.stringify(merged)
          );
          return merged;
        });
      }
    });

    const handleLiveSync = (e) => {
      const { type, payload } = e.detail || {};
      if (type === "snap" || type === "photos_db") {
        fetchPhotos();
      } else if (type === "couple_dates" && payload) {
        setSettings((prev) => {
          const merged = { ...prev, ...payload };
          localStorage.setItem(
            `kironji_couple_settings_v1_${user.id}`,
            JSON.stringify(merged)
          );
          return merged;
        });
      } else if (type === "status" && payload) {
        setStatusState((prev) => ({
          ...prev,
          partnerStatus: { ...prev.partnerStatus, ...payload },
        }));
      }
    };
    window.addEventListener("kimi-sync", handleLiveSync);

    // Realtime subscription for partner's status & shared daily snaps
    const channel = supabase
      .channel("kimi-home-sync")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "couple_status" },
        (payload) => {
          if (payload.new && payload.new.user_id !== user.id) {
            setStatusState((prev) => ({
              ...prev,
              partnerStatus: {
                mood: payload.new.mood || "happy",
                note: payload.new.note || "",
                battery: payload.new.battery ?? 100,
                charging: Boolean(payload.new.charging),
                locationName: payload.new.location_name || "Nearby",
                lat: payload.new.lat,
                lng: payload.new.lng,
                socialBattery: payload.new.social_battery ?? 80,
                updatedAt: payload.new.updated_at || new Date().toISOString(),
              },
            }));
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "photos" },
        (payload) => {
          if (payload.new && payload.new.user_id !== user.id) {
            const incoming = {
              id: payload.new.id,
              img: payload.new.image_url,
              caption: payload.new.caption,
              created_at: payload.new.created_at,
            };
            setPhotos((prev) =>
              prev.some((p) => p.id === incoming.id) ? prev : [incoming, ...prev]
            );
          }
        }
      )
      .subscribe();

    const expiryTimer = setInterval(() => {
      setPhotos((prev) => prev.filter(isSnapActive));
    }, 60000);

    return () => {
      window.removeEventListener("kimi-sync", handleLiveSync);
      clearInterval(expiryTimer);
      supabase.removeChannel(channel);
    };
  }, [user]);

  useEffect(() => {
    const interval = setInterval(() => {
      setTimers(
        computeRelationshipTimers(settings.relationshipStart, settings.anniversaryDate)
      );
    }, 1000);
    return () => clearInterval(interval);
  }, [settings.relationshipStart, settings.anniversaryDate]);

  const fetchPartnerLiveStatus = async () => {
    try {
      const { data } = await withTimeout(
        supabase
          .from("couple_status")
          .select("*")
          .neq("user_id", user.id)
          .limit(1),
        2500
      );
      const row = data?.[0];
      if (row) {
        setStatusState((prev) => ({
          ...prev,
          partnerStatus: {
            mood: row.mood || "happy",
            note: row.note || "",
            battery: row.battery ?? 100,
            charging: Boolean(row.charging),
            locationName: row.location_name || "Nearby",
            lat: row.lat,
            lng: row.lng,
            socialBattery: row.social_battery ?? 80,
            updatedAt: row.updated_at || new Date().toISOString(),
          },
        }));
      }
    } catch {
      // keep cached partner status
    }
  };

  const syncBattery = async () => {
    const bat = await readDeviceBattery();
    setBatterySupported(bat.supported);
    if (bat.supported && bat.level !== null) {
      setStatusState((prev) => {
        const updatedMy = {
          ...prev.myStatus,
          battery: bat.level,
          charging: bat.charging,
        };
        saveMyStatus(user?.id, updatedMy, prev);
        return { ...prev, myStatus: updatedMy };
      });
    }
  };

  const handleUpdateLocation = async () => {
    setLocating(true);
    setLocationError("");
    try {
      const pos = await readCurrentPosition();
      const updatedMy = {
        ...statusState.myStatus,
        lat: pos.lat,
        lng: pos.lng,
        locationName: pos.locationName,
      };
      const next = saveMyStatus(user?.id, updatedMy, statusState);
      setStatusState(next);
      setStatusDraft(next.myStatus);
    } catch (err) {
      setLocationError(
        err?.message || "Location unavailable. Type your spot in Update."
      );
    } finally {
      setLocating(false);
    }
  };

  const SNAP_TTL_MS = 24 * 60 * 60 * 1000;
  const isSnapActive = (p) =>
    p?.created_at && Date.now() - new Date(p.created_at).getTime() < SNAP_TTL_MS;

  const fetchPhotos = async () => {
    const cutoffIso = new Date(Date.now() - SNAP_TTL_MS).toISOString();
    const localRaw = localStorage.getItem(`${LOCAL_PHOTOS_KEY}_${user.id}`);
    const localPhotos = (localRaw ? JSON.parse(localRaw) : []).filter(isSnapActive);
    setPhotos(localPhotos);
    localStorage.setItem(`${LOCAL_PHOTOS_KEY}_${user.id}`, JSON.stringify(localPhotos.slice(0, 30)));
    setLoadingPhotos(false);

    // Clean up expired daily snaps (keep anything saved to a gallery memory_id)
    supabase
      .from("photos")
      .delete()
      .is("memory_id", null)
      .lt("created_at", cutoffIso)
      .eq("user_id", user.id)
      .then(() => {})
      .catch(() => {});

    try {
      const { data, error } = await withTimeout(
        supabase
          .from("photos")
          .select("*")
          .is("memory_id", null)
          .gte("created_at", cutoffIso)
          .order("created_at", { ascending: false })
          .limit(30),
        2500
      );

      if (error || !data) return;

      const remotePhotos = data.map((p) => ({
        id: p.id,
        img: p.image_url,
        caption: p.caption,
        created_at: p.created_at,
      }));

      const merged = [...remotePhotos];
      // Only keep unsynced local-only snaps so uploaded snaps never duplicate
      localPhotos.forEach((lp) => {
        if (lp.pendingSync && isSnapActive(lp) && !merged.some((rp) => rp.id === lp.id)) {
          merged.push(lp);
        }
      });
      merged.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      setPhotos(merged);
      localStorage.setItem(`${LOCAL_PHOTOS_KEY}_${user.id}`, JSON.stringify(merged.slice(0, 30)));
    } catch {
      // Keep instant localPhotos
    }
  };

  const handleFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 720, 0.72);
      setSnapPreview(compressed);
    } catch {
      const reader = new FileReader();
      reader.onload = (ev) => setSnapPreview(ev.target.result);
      reader.readAsDataURL(file);
    }
    e.target.value = "";
  };

  const handlePostDailySnap = async (e) => {
    e.preventDefault();
    if (!snapPreview) return;

    const tempId = `snap_${Date.now()}`;
    const captionText = snapCaption.trim() || "Daily snap";
    const newLocalPhoto = {
      id: tempId,
      img: snapPreview,
      caption: captionText,
      created_at: new Date().toISOString(),
      pendingSync: true,
    };

    const existing = JSON.parse(
      localStorage.getItem(`${LOCAL_PHOTOS_KEY}_${user?.id}`) || "[]"
    );
    const updated = [newLocalPhoto, ...existing].slice(0, 30);
    localStorage.setItem(`${LOCAL_PHOTOS_KEY}_${user?.id}`, JSON.stringify(updated));
    setPhotos((prev) => [newLocalPhoto, ...prev]);

    const previewCopy = snapPreview;
    setSnapPreview("");
    setSnapCaption("");
    setShowSnapModal(false);
    handleAwardXP(20);
    broadcastCoupleEvent("snap", { caption: captionText }, user?.id);

    if (user?.id) {
      const res = await queueableSupabaseWrite({
        table: "photos",
        op: "insert",
        payload: {
          user_id: user.id,
          image_url: previewCopy,
          caption: captionText,
        },
        broadcastType: "snap",
        broadcastPayload: { caption: captionText },
        userId: user.id,
      });
      if (res?.data) {
        const synced = {
          id: res.data.id,
          img: res.data.image_url,
          caption: res.data.caption,
          created_at: res.data.created_at,
          pendingSync: false,
        };
        setPhotos((prev) => prev.map((p) => (p.id === tempId ? synced : p)));
        const latestLocal = JSON.parse(
          localStorage.getItem(`${LOCAL_PHOTOS_KEY}_${user.id}`) || "[]"
        ).map((p) => (p.id === tempId ? synced : p));
        localStorage.setItem(`${LOCAL_PHOTOS_KEY}_${user.id}`, JSON.stringify(latestLocal));
      }
    }
  };

  const handleSaveSnapToCollection = () => {
    if (!expandedSnap || !selectedSaveColId) return;
    const existing = JSON.parse(
      localStorage.getItem(`${LOCAL_GALLERY_PHOTOS_KEY}_${user?.id}`) || "[]"
    );
    const savedPhoto = {
      id: `pho_${Date.now()}`,
      memory_id: selectedSaveColId,
      image: expandedSnap.img,
      caption: expandedSnap.caption || "Saved from Daily Snaps",
      tag: "Date",
      food_name: "",
      place_name: "",
      rating: 0,
      review: "",
      created_at: new Date().toISOString(),
    };
    const nextPhotos = [savedPhoto, ...existing];
    localStorage.setItem(
      `${LOCAL_GALLERY_PHOTOS_KEY}_${user?.id}`,
      JSON.stringify(nextPhotos)
    );

    const updatedCols = collections.map((c) =>
      c.id === selectedSaveColId ? { ...c, thumbnail: expandedSnap.img } : c
    );
    setCollections(updatedCols);
    localStorage.setItem(
      `${LOCAL_COLLECTIONS_KEY}_${user?.id}`,
      JSON.stringify(updatedCols)
    );

    const colTitle =
      collections.find((c) => c.id === selectedSaveColId)?.title || "Collection";
    setSavedToColNotice(`Saved to "${colTitle}"`);
    setTimeout(() => setSavedToColNotice(""), 2500);
  };

  const handleDeleteSnap = (snapId) => {
    if (!confirm("Delete this daily snap?")) return;
    const nextPhotos = photos.filter((p) => p.id !== snapId);
    setPhotos(nextPhotos);
    const existing = JSON.parse(
      localStorage.getItem(`${LOCAL_PHOTOS_KEY}_${user?.id}`) || "[]"
    );
    localStorage.setItem(
      `${LOCAL_PHOTOS_KEY}_${user?.id}`,
      JSON.stringify(existing.filter((p) => p.id !== snapId))
    );
    setExpandedSnap(null);
    if (user?.id) {
      safeSupabaseWrite("photos", () =>
        supabase.from("photos").delete().eq("id", snapId)
      );
    }
  };

  const handleSaveStatus = (e) => {
    e.preventDefault();
    const next = saveMyStatus(user?.id, statusDraft, statusState);
    setStatusState(next);
    setLocationError("");
    setShowStatusModal(false);
    broadcastCoupleEvent("status", next.myStatus, user?.id);
  };

  const handleSaveSettings = (e) => {
    e.preventDefault();
    const saved = saveCoupleSettings(user?.id, settingsDraft);
    setSettings(saved);
    setTimers(computeRelationshipTimers(saved.relationshipStart, saved.anniversaryDate));
    setShowSettingsModal(false);
  };

  const handleSendNudge = () => {
    setNudgeSent(true);
    handleAwardXP(5);
    broadcastCoupleEvent(
      "love",
      { message: `${profile?.username || "Your partner"} is thinking of you!` },
      user?.id
    );
    setTimeout(() => setNudgeSent(false), 2200);
  };

  const handleLogout = async () => {
    if (confirm("Sign out of Kironji?")) {
      await signOut();
    }
  };

  const myName = profile?.username || "You";
  const partnerName = settings.partnerName || "Partner";
  const myInitial = myName[0]?.toUpperCase() || "Y";
  const partnerInitial = partnerName[0]?.toUpperCase() || "P";

  const myBat = Number.isFinite(statusState.myStatus.battery)
    ? statusState.myStatus.battery
    : 100;
  const partnerBat = Number.isFinite(statusState.partnerStatus.battery)
    ? statusState.partnerStatus.battery
    : 100;

  const distanceKm = calculateDistanceKm(
    statusState.myStatus.lat,
    statusState.myStatus.lng,
    statusState.partnerStatus.lat,
    statusState.partnerStatus.lng
  );

  return (
    <div className="min-h-screen flex flex-col px-4 sm:px-6 pt-6 pb-28 gap-6">
      {/* Minimal Header */}
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative flex items-center shrink-0">
            <div className="w-9 h-9 rounded-full bg-[#FF6B6B] flex items-center justify-center text-xs font-bold text-white border-2 border-[#F7F7F4]">
              {myInitial}
            </div>
            <div className="w-9 h-9 rounded-full -ml-2.5 bg-[#18181B] flex items-center justify-center text-xs font-bold text-white border-2 border-[#F7F7F4]">
              {partnerInitial}
            </div>
          </div>
          <div className="min-w-0">
            <h1
              className="text-xl font-extrabold truncate"
              style={{ color: "var(--text-main)" }}
            >
              {myName} & {partnerName}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Link
            to="/settings"
            title="Settings"
            className="p-2.5 rounded-full glass-card relative"
            style={{ color: "var(--text-main)" }}
          >
            <Settings size={18} />
            {notifPerm !== "granted" && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#FF6B6B]" />
            )}
          </Link>
        </div>
      </header>

      {/* Streak & XP Strip above Together card */}
      <div className="glass-card rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-[#FFE066] text-[#18181B] whitespace-nowrap shrink-0">
          <Flame size={13} />
          {coupleXP.streak} Day Streak
        </span>
        <span
          className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full whitespace-nowrap shrink-0"
          style={{ backgroundColor: "#22A06B", color: "#FFFFFF" }}
        >
          <Trophy size={13} />
          {coupleXP.xp} XP
        </span>
      </div>

      {/* Widget 1: Playful Butter-Yellow Together Card */}
      {settings.widgets.loveTimer && (
        <section
          className="relative overflow-hidden rounded-[28px] p-6 border-2 border-[#18181B]/10 shadow-[0_6px_0_rgba(24,24,27,0.07)] space-y-4"
          style={{
            backgroundColor: theme === "light" ? "#FFE66D" : "#25252C",
            color: theme === "light" ? "#18181B" : "#FAFAFA",
          }}
        >
          {/* Subtle playful decorative shapes inspired by 2Gather */}
          <svg
            aria-hidden="true"
            viewBox="0 0 120 48"
            className="pointer-events-none absolute -bottom-1 right-3 w-28 h-11 opacity-20"
            fill="currentColor"
          >
            <ellipse cx="22" cy="30" rx="8" ry="12" transform="rotate(-18 22 30)" />
            <circle cx="19" cy="14" r="3" />
            <ellipse cx="58" cy="22" rx="8" ry="12" transform="rotate(14 58 22)" />
            <circle cx="62" cy="7" r="3" />
            <ellipse cx="96" cy="32" rx="7" ry="11" transform="rotate(-12 96 32)" />
            <circle cx="94" cy="17" r="2.8" />
          </svg>
          <div className="relative flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider opacity-75">
              Together
            </span>
            <span
              className="text-xs font-bold px-3 py-1 rounded-full"
              style={{
                backgroundColor: theme === "light" ? "#18181B" : "#FF6B6B",
                color: "#FFFFFF",
              }}
            >
              {timers.totalDays.toLocaleString()} Days
            </span>
          </div>

          <h2 className="relative text-3xl sm:text-4xl font-extrabold font-serif-display leading-none tracking-tight">
            {timers.years}y · {timers.months}m · {timers.days}d
          </h2>

          <div className="relative flex items-center justify-between pt-2 border-t border-black/10 text-xs font-semibold">
            <span>
              Anniversary in <strong>{timers.annivDays}d {timers.annivHours}h</strong>
            </span>
            <span className="font-mono tabular-nums opacity-75">
              {String(timers.hours).padStart(2, "0")}:
              {String(timers.minutes).padStart(2, "0")}:
              {String(timers.seconds).padStart(2, "0")}
            </span>
          </div>
        </section>
      )}

      {/* Widget 2: Minimal 2-Column Right Now Cards */}
      {settings.widgets.partnerPulse && (
        <section className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2
              className="text-lg font-extrabold font-serif-display"
              style={{ color: "var(--text-main)" }}
            >
              Two people. Right now.
            </h2>
            <button
              onClick={handleUpdateLocation}
              disabled={locating}
              className="text-xs font-semibold flex items-center gap-1"
              style={{ color: "var(--text-muted)" }}
            >
              <RefreshCw size={12} className={locating ? "animate-spin" : ""} />
              {locating ? "Locating..." : "Sync GPS"}
            </button>
          </div>

          {locationError && (
            <div className="px-4 py-2.5 rounded-2xl bg-[#FFE8E8] text-[#B91C1C] text-xs flex items-center justify-between gap-2 font-medium">
              <span>{locationError}</span>
              <button onClick={() => setLocationError("")}>
                <X size={15} />
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            {/* You */}
            <div className="glass-card rounded-[24px] p-3.5 sm:p-4 flex flex-col justify-between gap-4 min-w-0">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span
                    className="text-sm font-bold truncate"
                    style={{ color: "var(--text-main)" }}
                  >
                    {myName}
                  </span>
                  <span className="w-2 h-2 rounded-full bg-[#22A06B]" />
                </div>

                <div className="space-y-1.5 text-xs">
                  <div
                    className="flex items-center gap-1.5 font-bold"
                    style={{ color: "var(--text-main)" }}
                  >
                    {statusState.myStatus.charging ? (
                      <BatteryCharging size={14} className="text-[#22A06B]" />
                    ) : (
                      <BatteryMedium size={14} className="text-[#22A06B]" />
                    )}
                    {myBat}%
                  </div>
                  <div
                    className="flex items-center gap-1.5 truncate"
                    style={{ color: "var(--text-muted)" }}
                  >
                    <MapPin size={13} className="text-[#FF6B6B] shrink-0" />
                    <span className="truncate">{statusState.myStatus.locationName}</span>
                  </div>
                </div>
              </div>

              <button
                onClick={() => {
                  setStatusDraft(statusState.myStatus);
                  setShowStatusModal(true);
                }}
                className="w-full py-2 rounded-full text-xs font-bold tactile-btn"
                style={{
                  backgroundColor: "var(--bg-inset)",
                  color: "var(--text-main)",
                }}
              >
                Update
              </button>
            </div>

            {/* Partner */}
            <div
              className="relative overflow-hidden rounded-[24px] p-4 flex flex-col justify-between gap-4 border-2 border-[#18181B]/10 shadow-[0_4px_0_rgba(24,24,27,0.06)]"
              style={{
                backgroundColor: theme === "light" ? "#FFE0E0" : "#281D21",
              }}
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-3 -right-3 w-12 h-12 rounded-full opacity-30"
                style={{ backgroundColor: "#FF6B6B" }}
              />
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span
                    className="text-sm font-bold truncate"
                    style={{ color: "var(--text-main)" }}
                  >
                    {partnerName}
                  </span>
                  <span className="w-2 h-2 rounded-full bg-[#22A06B]" />
                </div>

                <div className="space-y-1.5 text-xs">
                  <div
                    className="flex items-center gap-1.5 font-bold"
                    style={{ color: "var(--text-main)" }}
                  >
                    <BatteryMedium size={14} className="text-[#FF6B6B]" />
                    {partnerBat}%
                  </div>
                  <div
                    className="flex items-center gap-1.5 truncate"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    <MapPin size={13} className="text-[#FF6B6B] shrink-0" />
                    <span className="truncate">
                      {distanceKm !== null
                        ? `${distanceKm.toFixed(1)} km away`
                        : statusState.partnerStatus.locationName}
                    </span>
                  </div>
                </div>
              </div>

              <button
                onClick={handleSendNudge}
                className="w-full py-2 rounded-full text-xs font-bold text-white tactile-btn flex items-center justify-center gap-1.5"
                style={{
                  backgroundColor: nudgeSent ? "#22A06B" : "#18181B",
                }}
              >
                <Heart size={12} fill="currentColor" />
                {nudgeSent ? "Sent!" : "Send Love"}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Pinned Countdowns */}
      {pinnedEvents.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2
              className="text-lg font-extrabold font-serif-display flex items-center gap-1.5"
              style={{ color: "var(--text-main)" }}
            >
              <Pin size={15} className="text-[#FF6B6B]" />
              Coming Up
            </h2>
            <Link
              to="/events"
              className="text-xs font-bold flex items-center gap-1"
              style={{ color: "var(--text-muted)" }}
            >
              All <ArrowRight size={13} />
            </Link>
          </div>
          <div className="space-y-2">
            {pinnedEvents.slice(0, 2).map((evt) => {
              const d = new Date(evt.date);
              const daysLeft = Math.max(
                0,
                Math.ceil((d - new Date(new Date().toDateString())) / 86400000)
              );
              return (
                <div
                  key={evt.id}
                  className="glass-card rounded-2xl p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p
                      className="text-sm font-bold truncate"
                      style={{ color: "var(--text-main)" }}
                    >
                      {evt.title}
                    </p>
                    <p className="text-xs truncate" style={{ color: "var(--text-muted)" }}>
                      {d.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                      {evt.location ? ` · ${evt.location}` : ""}
                    </p>
                  </div>
                  <span
                    className="shrink-0 text-xs font-bold px-3 py-1 rounded-full"
                    style={{ backgroundColor: "#22A06B", color: "#FFFFFF" }}
                  >
                    {daysLeft === 0 ? "Today" : `${daysLeft}d`}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Widget 3: Today's Daily Snap */}
      {settings.widgets.dailySnap && (
        <section className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2
              className="text-lg font-extrabold font-serif-display"
              style={{ color: "var(--text-main)" }}
            >
              Daily Snaps
            </h2>
            <button
              onClick={() => setShowSnapModal(true)}
              className="px-4 py-1.5 rounded-full text-xs font-bold text-white tactile-btn flex items-center gap-1.5"
              style={{ backgroundColor: "#18181B" }}
            >
              <Plus size={14} />
              Snap
            </button>
          </div>

          {loadingPhotos ? (
            <div className="grid grid-cols-2 gap-3">
              {[1, 2].map((n) => (
                <div key={n} className="h-44 rounded-[24px] bg-black/5 animate-pulse" />
              ))}
            </div>
          ) : photos.length === 0 ? (
            <div className="glass-card rounded-[28px] p-8 text-center">
              <Camera size={28} className="mx-auto mb-2 text-[#FF6B6B]" />
              <p className="text-sm font-bold" style={{ color: "var(--text-main)" }}>
                No snaps today
              </p>
              <p className="text-xs mt-1 mb-4" style={{ color: "var(--text-muted)" }}>
                Capture a moment before it's gone.
              </p>
              <button
                onClick={() => setShowSnapModal(true)}
                className="px-5 py-2.5 rounded-full text-xs font-bold text-white tactile-btn"
                style={{ backgroundColor: "#18181B" }}
              >
                Take First Snap
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {photos.map((photo) => (
                <button
                  type="button"
                  key={photo.id}
                  onClick={() => {
                    setExpandedSnap(photo);
                    setSavedToColNotice("");
                  }}
                  className="glass-card rounded-[24px] overflow-hidden text-left group"
                >
                  <div className="relative aspect-square">
                    <img
                      src={photo.img}
                      alt={photo.caption || "Daily snap"}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <span
                      className="absolute bottom-2 left-2 text-[10px] font-bold px-2.5 py-0.5 rounded-full backdrop-blur-sm"
                      style={{ backgroundColor: "rgba(24, 24, 27, 0.78)", color: "#FFFFFF" }}
                    >
                      {new Date(photo.created_at).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <div className="p-3">
                    <p
                      className="text-xs font-semibold line-clamp-1"
                      style={{ color: "var(--text-main)" }}
                    >
                      {photo.caption}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Widget 4: Live Shared Doodle Pad */}
      <SharedDoodlePad
        userId={user?.id}
        pairedCode={settings.pairedCode || settings.partnerCode}
        onAwardXP={handleAwardXP}
      />

      {/* Widget 5: Time Capsule Letters */}
      <TimeCapsules userId={user?.id} onAwardXP={handleAwardXP} />

      {/* Modal: Expanded Daily Snap Lightbox */}
      {expandedSnap && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setExpandedSnap(null)}
        >
          <div
            className="glass-card rounded-[28px] overflow-hidden w-full max-w-lg"
            style={{ backgroundColor: "var(--bg-modal)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative max-h-[60vh] bg-black flex items-center justify-center">
              <img
                src={expandedSnap.img}
                alt={expandedSnap.caption}
                className="w-full max-h-[60vh] object-contain"
              />
              <button
                onClick={() => setExpandedSnap(null)}
                className="absolute top-3 right-3 p-2 rounded-full bg-black/60 text-white"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-base font-bold" style={{ color: "var(--text-main)" }}>
                    {expandedSnap.caption || "Daily Snap"}
                  </p>
                  <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
                    {new Date(expandedSnap.created_at).toLocaleString("en-US", {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      saveImageToDevice(expandedSnap.img, `kironji-snap-${expandedSnap.id}.jpg`)
                    }
                    title="Save to Camera Roll / Device"
                    className="px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1"
                    style={{
                      backgroundColor: "var(--bg-inset)",
                      color: "var(--text-main)",
                    }}
                  >
                    <Download size={13} />
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSnap(expandedSnap.id)}
                    title="Delete Snap"
                    className="p-2 rounded-full bg-[#FFE8E8] text-[#B91C1C]"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              {collections.length > 0 ? (
                <div
                  className="pt-3 border-t space-y-2"
                  style={{ borderColor: "var(--border-card)" }}
                >
                  <label
                    className="text-xs font-bold flex items-center gap-1.5"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    <FolderPlus size={14} className="text-[#FF6B6B]" />
                    Save to Gallery Album
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={selectedSaveColId}
                      onChange={(e) => setSelectedSaveColId(e.target.value)}
                      className="flex-1 rounded-xl border px-3 py-2 text-xs outline-none"
                      style={{
                        backgroundColor: "var(--bg-input)",
                        borderColor: "var(--border-card)",
                        color: "var(--text-main)",
                      }}
                    >
                      {collections.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleSaveSnapToCollection}
                      className="px-4 py-2 rounded-full text-xs font-bold text-white shrink-0"
                      style={{ backgroundColor: "#18181B" }}
                    >
                      Save
                    </button>
                  </div>
                  {savedToColNotice && (
                    <p className="text-xs font-bold text-[#22A06B]">
                      {savedToColNotice}
                    </p>
                  )}
                </div>
              ) : (
                <p
                  className="text-xs pt-2 border-t"
                  style={{
                    borderColor: "var(--border-card)",
                    color: "var(--text-muted)",
                  }}
                >
                  Create an album in Gallery to save snaps into collections.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Post Daily Snap */}
      {showSnapModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            className="glass-card rounded-[28px] p-6 w-full max-w-md"
            style={{ backgroundColor: "var(--bg-modal)" }}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-extrabold" style={{ color: "var(--text-main)" }}>
                Post Daily Snap
              </h3>
              <button
                onClick={() => setShowSnapModal(false)}
                className="p-1.5 rounded-full"
                style={{ backgroundColor: "var(--bg-input)", color: "var(--text-muted)" }}
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handlePostDailySnap} className="space-y-4">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                className="hidden"
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileSelect}
                className="hidden"
              />
              {snapPreview ? (
                <div className="relative rounded-2xl overflow-hidden max-h-64 border">
                  <img src={snapPreview} alt="Preview" className="w-full h-60 object-cover" />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="absolute bottom-2 right-2 px-3 py-1.5 rounded-full bg-black/75 text-white text-xs font-bold"
                  >
                    Change
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="h-36 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center gap-2 p-3 text-center"
                    style={{
                      borderColor: "#FF6B6B",
                      backgroundColor: "var(--bg-pill)",
                      color: "var(--text-main)",
                    }}
                  >
                    <Camera size={24} className="text-[#FF6B6B]" />
                    <span className="text-xs font-bold">Choose Photo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="h-36 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center gap-2 p-3 text-center"
                    style={{
                      borderColor: "var(--border-card)",
                      backgroundColor: "var(--bg-input)",
                      color: "var(--text-main)",
                    }}
                  >
                    <Sparkles size={22} className="text-[#FF6B6B]" />
                    <span className="text-xs font-bold">Use Camera</span>
                  </button>
                </div>
              )}

              <div>
                <label
                  className="block text-xs font-bold mb-1.5"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Caption
                </label>
                <input
                  type="text"
                  value={snapCaption}
                  onChange={(e) => setSnapCaption(e.target.value)}
                  placeholder="What's happening right now?"
                  className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
                  style={{
                    backgroundColor: "var(--bg-input)",
                    borderColor: "var(--border-card)",
                    color: "var(--text-main)",
                  }}
                />
              </div>

              <button
                type="submit"
                disabled={!snapPreview}
                className="w-full py-3 rounded-full text-white font-bold text-sm disabled:opacity-40 flex items-center justify-center gap-2 tactile-btn"
                style={{ backgroundColor: "#18181B" }}
              >
                <Send size={15} />
                Post Snap
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Update My Status */}
      {showStatusModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            className="glass-card rounded-[28px] p-6 w-full max-w-md"
            style={{ backgroundColor: "var(--bg-modal)" }}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-extrabold" style={{ color: "var(--text-main)" }}>
                Update My Status
              </h3>
              <button
                onClick={() => setShowStatusModal(false)}
                className="p-1.5 rounded-full"
                style={{ backgroundColor: "var(--bg-input)", color: "var(--text-muted)" }}
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveStatus} className="space-y-4">
              <div>
                <label
                  className="block text-xs font-bold mb-1.5"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Location / City
                </label>
                <input
                  type="text"
                  value={statusDraft.locationName || ""}
                  onChange={(e) =>
                    setStatusDraft({ ...statusDraft, locationName: e.target.value })
                  }
                  className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
                  style={{
                    backgroundColor: "var(--bg-input)",
                    borderColor: "var(--border-card)",
                    color: "var(--text-main)",
                  }}
                />
              </div>

              <div>
                <label
                  className="block text-xs font-bold mb-1.5"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Battery ({statusDraft.battery}%)
                </label>
                <input
                  type="range"
                  min="1"
                  max="100"
                  value={statusDraft.battery}
                  onChange={(e) =>
                    setStatusDraft({ ...statusDraft, battery: Number(e.target.value) })
                  }
                  className="w-full accent-[#FF6B6B]"
                />
              </div>

              <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                {batterySupported
                  ? "Live device battery is automatically synced on this browser."
                  : "This browser (e.g. iOS Safari) blocks automatic battery reading — adjust manually above."}
              </p>

              <button
                type="submit"
                className="w-full py-3 rounded-full text-white font-bold text-sm tactile-btn"
                style={{ backgroundColor: "#18181B" }}
              >
                Save
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Couple Settings */}
      {showSettingsModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            className="glass-card rounded-[28px] p-6 w-full max-w-md"
            style={{ backgroundColor: "var(--bg-modal)" }}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-extrabold" style={{ color: "var(--text-main)" }}>
                Couple Settings
              </h3>
              <button
                onClick={() => setShowSettingsModal(false)}
                className="p-1.5 rounded-full"
                style={{ backgroundColor: "var(--bg-input)", color: "var(--text-muted)" }}
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div>
                <label
                  className="block text-xs font-bold mb-1"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Partner's Name
                </label>
                <input
                  type="text"
                  value={settingsDraft.partnerName}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, partnerName: e.target.value })
                  }
                  className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
                  style={{
                    backgroundColor: "var(--bg-input)",
                    borderColor: "var(--border-card)",
                    color: "var(--text-main)",
                  }}
                />
              </div>
              <div>
                <label
                  className="block text-xs font-bold mb-1"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Relationship Start Date
                </label>
                <input
                  type="date"
                  value={settingsDraft.relationshipStart}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      relationshipStart: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
                  style={{
                    backgroundColor: "var(--bg-input)",
                    borderColor: "var(--border-card)",
                    color: "var(--text-main)",
                  }}
                />
              </div>
              <div>
                <label
                  className="block text-xs font-bold mb-1"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Anniversary Date
                </label>
                <input
                  type="date"
                  value={settingsDraft.anniversaryDate}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      anniversaryDate: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
                  style={{
                    backgroundColor: "var(--bg-input)",
                    borderColor: "var(--border-card)",
                    color: "var(--text-main)",
                  }}
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-full text-white font-bold text-sm tactile-btn"
                style={{ backgroundColor: "#18181B" }}
              >
                Save Settings
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Widgets & iOS Support */}
      {showWidgetInfoModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            className="glass-card rounded-[28px] p-6 w-full max-w-md space-y-4"
            style={{ backgroundColor: "var(--bg-modal)" }}
          >
            <div className="flex items-center justify-between">
              <h3
                className="text-lg font-extrabold flex items-center gap-2"
                style={{ color: "var(--text-main)" }}
              >
                <Smartphone className="text-[#FF6B6B]" size={19} />
                Widgets & iOS Info
              </h3>
              <button
                onClick={() => setShowWidgetInfoModal(false)}
                className="p-1.5 rounded-full"
                style={{ backgroundColor: "var(--bg-input)", color: "var(--text-muted)" }}
              >
                <X size={18} />
              </button>
            </div>

            <div
              className="text-xs space-y-2 p-3.5 rounded-2xl"
              style={{
                backgroundColor: "var(--bg-inset)",
                color: "var(--text-secondary)",
              }}
            >
              <p>
                <strong style={{ color: "var(--text-main)" }}>
                  Will widgets work on iOS?
                </strong>{" "}
                Apple does not allow PWAs to place live widgets on the iOS Home Screen.
                On iOS, add Kironji to your Home Screen as a full-screen app, and toggle
                your Home dashboard widgets below.
              </p>
            </div>

            <div className="space-y-2">
              {[
                { key: "loveTimer", label: "Together & Anniversary Card" },
                { key: "partnerPulse", label: "Two People Right Now" },
                { key: "dailySnap", label: "Daily Snaps" },
              ].map((w) => (
                <label
                  key={w.key}
                  className="flex items-center justify-between p-3 rounded-xl border cursor-pointer"
                  style={{
                    backgroundColor: "var(--bg-input)",
                    borderColor: "var(--border-card)",
                  }}
                >
                  <span className="text-sm font-medium" style={{ color: "var(--text-main)" }}>
                    {w.label}
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.widgets[w.key]}
                    onChange={(e) => {
                      const next = {
                        ...settings,
                        widgets: { ...settings.widgets, [w.key]: e.target.checked },
                      };
                      setSettings(next);
                      saveCoupleSettings(user?.id, next);
                    }}
                    className="w-4 h-4 accent-[#FF6B6B]"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Home;
