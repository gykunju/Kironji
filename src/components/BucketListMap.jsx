import { useState, useEffect } from "react";
import { MapPin, Plus, CheckCircle2, Circle, Trash2, X, Globe } from "lucide-react";
import { loadSharedKV, saveSharedKV } from "../lib/coupleStore";

const BUCKET_KEY = "kironji_bucket_list_v1";

const DEFAULT_PINS = [
  { id: "b1", title: "Watch Northern Lights", place: "Iceland", x: 44, y: 20, visited: false },
  { id: "b2", title: "Sunset Ramen Tour", place: "Tokyo, Japan", x: 82, y: 38, visited: false },
];

function BucketListMap({ userId }) {
  const [pins, setPins] = useState([]);
  const [showAdd, setShowAdd] = useState(false);
  const [draft, setDraft] = useState({ title: "", place: "", x: 52, y: 45 });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(`${BUCKET_KEY}_${userId || "guest"}`);
      setPins(raw ? JSON.parse(raw) : DEFAULT_PINS);
    } catch {
      setPins(DEFAULT_PINS);
    }
    loadSharedKV("bucket_list").then((remote) => {
      if (Array.isArray(remote)) {
        setPins(remote);
        localStorage.setItem(`${BUCKET_KEY}_${userId || "guest"}`, JSON.stringify(remote));
      }
    });
  }, [userId]);

  const savePins = (next) => {
    setPins(next);
    localStorage.setItem(`${BUCKET_KEY}_${userId || "guest"}`, JSON.stringify(next));
    saveSharedKV("bucket_list", next, userId);
  };

  const handleMapClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 100);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 100);
    setDraft((prev) => ({ ...prev, x, y }));
    setShowAdd(true);
  };

  const handleAdd = (e) => {
    e.preventDefault();
    if (!draft.title.trim()) return;
    const item = {
      id: `pin_${Date.now()}`,
      title: draft.title.trim(),
      place: draft.place.trim() || "Dream Spot",
      x: draft.x,
      y: draft.y,
      visited: false,
    };
    savePins([item, ...pins]);
    setDraft({ title: "", place: "", x: 50, y: 45 });
    setShowAdd(false);
  };

  const toggleVisited = (id) => {
    savePins(pins.map((p) => (p.id === id ? { ...p, visited: !p.visited } : p)));
  };

  const deletePin = (id) => {
    savePins(pins.filter((p) => p.id !== id));
  };

  const visitedCount = pins.filter((p) => p.visited).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between px-1">
        <span className="text-xs font-bold" style={{ color: "var(--text-muted)" }}>
          {visitedCount}/{pins.length} Visited · Tap map to drop a pin
        </span>
        <button
          onClick={() => setShowAdd(true)}
          className="px-3.5 py-1.5 rounded-full text-xs font-bold text-white flex items-center gap-1 tactile-btn"
          style={{ backgroundColor: "#18181B" }}
        >
          <Plus size={13} />
          Add Pin
        </button>
      </div>

      {/* Interactive Stylized Map */}
      <div
        onClick={handleMapClick}
        className="relative w-full h-52 rounded-[26px] overflow-hidden border-2 cursor-crosshair select-none"
        style={{
          backgroundColor: "#E6F2FA",
          borderColor: "var(--border-card)",
        }}
      >
        {/* Stylized Minimalist Continents */}
        <svg viewBox="0 0 400 200" className="w-full h-full opacity-85">
          {/* North America */}
          <path d="M40,35 Q75,20 110,45 Q115,75 85,95 Q60,85 40,65 Z" fill="#B8E0B6" />
          {/* South America */}
          <path d="M95,108 Q125,110 130,145 Q115,180 95,175 Q85,140 95,108 Z" fill="#FFE066" />
          {/* Europe */}
          <path d="M175,35 Q210,25 225,50 Q205,70 180,62 Z" fill="#FFD6D6" />
          {/* Africa */}
          <path d="M180,75 Q220,72 232,112 Q215,155 190,150 Q175,115 180,75 Z" fill="#FFE066" />
          {/* Asia */}
          <path d="M232,32 Q305,22 340,60 Q325,105 275,100 Q245,85 232,32 Z" fill="#B8E0B6" />
          {/* Australia */}
          <path d="M300,130 Q340,125 348,155 Q325,172 298,155 Z" fill="#FFD6D6" />
        </svg>

        {pins.map((pin) => (
          <div
            key={pin.id}
            style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
            className="absolute -translate-x-1/2 -translate-y-full group"
            onClick={(e) => {
              e.stopPropagation();
              toggleVisited(pin.id);
            }}
          >
            <div
              className="w-6 h-6 rounded-full flex items-center justify-center shadow-md border-2 border-white transition-transform hover:scale-125"
              style={{ backgroundColor: pin.visited ? "#22A06B" : "#FF6B6B" }}
            >
              <MapPin size={12} className="text-white" />
            </div>
          </div>
        ))}
      </div>

      {/* Pin List */}
      <div className="space-y-2.5">
        {pins.map((pin) => (
          <div
            key={pin.id}
            className="glass-card rounded-2xl p-3.5 flex items-center justify-between gap-3"
          >
            <button
              type="button"
              onClick={() => toggleVisited(pin.id)}
              className="flex items-center gap-3 min-w-0 text-left flex-1"
            >
              {pin.visited ? (
                <CheckCircle2 size={20} className="text-[#22A06B] shrink-0" />
              ) : (
                <Circle size={20} className="text-[#FF6B6B] shrink-0" />
              )}
              <div className="min-w-0">
                <p
                  className={`text-sm font-bold truncate ${
                    pin.visited ? "line-through opacity-60" : ""
                  }`}
                  style={{ color: "var(--text-main)" }}
                >
                  {pin.title}
                </p>
                <p
                  className="text-xs flex items-center gap-1"
                  style={{ color: "var(--text-muted)" }}
                >
                  <Globe size={11} />
                  {pin.place}
                </p>
              </div>
            </button>
            <button
              onClick={() => deletePin(pin.id)}
              className="p-1.5 text-[#71717A] hover:text-[#FF6B6B]"
            >
              <Trash2 size={15} />
            </button>
          </div>
        ))}
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            className="glass-card rounded-[28px] p-6 w-full max-w-md"
            style={{ backgroundColor: "var(--bg-modal)" }}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-extrabold" style={{ color: "var(--text-main)" }}>
                Pin Bucket List Goal
              </h3>
              <button
                onClick={() => setShowAdd(false)}
                className="p-1.5 rounded-full"
                style={{ backgroundColor: "var(--bg-input)", color: "var(--text-muted)" }}
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleAdd} className="space-y-4">
              <input
                type="text"
                required
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                placeholder="What do you want to do? (e.g., Ride a Gondola)"
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
                style={{
                  backgroundColor: "var(--bg-input)",
                  borderColor: "var(--border-card)",
                  color: "var(--text-main)",
                }}
              />
              <input
                type="text"
                value={draft.place}
                onChange={(e) => setDraft({ ...draft, place: e.target.value })}
                placeholder="Where? (e.g., Venice, Italy)"
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
                style={{
                  backgroundColor: "var(--bg-input)",
                  borderColor: "var(--border-card)",
                  color: "var(--text-main)",
                }}
              />
              <button
                type="submit"
                className="w-full py-3 rounded-full text-white font-bold text-sm tactile-btn"
                style={{ backgroundColor: "#18181B" }}
              >
                Drop Pin on Map
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default BucketListMap;
