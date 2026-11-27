import { useState, useEffect } from "react";
import { Lock, Unlock, Plus, Mail, X, Trash2 } from "lucide-react";
import { sendCoupleNotification } from "../lib/notifications";
import { loadSharedKV, saveSharedKV } from "../lib/coupleStore";

const CAPSULES_KEY = "kironji_time_capsules_v1";

function TimeCapsules({ userId, onAwardXP }) {
  const [capsules, setCapsules] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [readingCapsule, setReadingCapsule] = useState(null);
  const [draft, setDraft] = useState({
    title: "",
    message: "",
    unlockDate: new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0],
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(`${CAPSULES_KEY}_${userId || "guest"}`);
      setCapsules(raw ? JSON.parse(raw) : []);
    } catch {
      setCapsules([]);
    }
    loadSharedKV("time_capsules").then((remote) => {
      if (Array.isArray(remote)) {
        setCapsules(remote);
        localStorage.setItem(`${CAPSULES_KEY}_${userId || "guest"}`, JSON.stringify(remote));
      }
    });
  }, [userId]);

  const saveCapsules = (next) => {
    setCapsules(next);
    localStorage.setItem(`${CAPSULES_KEY}_${userId || "guest"}`, JSON.stringify(next));
    saveSharedKV("time_capsules", next, userId);
  };

  const handleCreate = (e) => {
    e.preventDefault();
    if (!draft.title.trim() || !draft.message.trim()) return;
    const item = {
      id: `cap_${Date.now()}`,
      title: draft.title.trim(),
      message: draft.message.trim(),
      unlockDate: draft.unlockDate,
      createdAt: new Date().toISOString(),
    };
    saveCapsules([item, ...capsules]);
    setDraft({
      title: "",
      message: "",
      unlockDate: new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0],
    });
    setShowModal(false);
    onAwardXP?.(25);
    sendCoupleNotification(
      "Time Capsule Sealed",
      `"${item.title}" unlocks on ${item.unlockDate}.`,
      "/",
      "kironji-capsule"
    );
  };

  const handleDelete = (id, e) => {
    e.stopPropagation();
    saveCapsules(capsules.filter((c) => c.id !== id));
  };

  const today = new Date().toISOString().split("T")[0];

  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between px-1">
        <h2
          className="text-lg font-extrabold font-serif-display flex items-center gap-2"
          style={{ color: "var(--text-main)" }}
        >
          <Mail size={16} className="text-[#4D96FF]" />
          Time Capsules
        </h2>
        <button
          onClick={() => setShowModal(true)}
          className="px-3.5 py-1.5 rounded-full text-xs font-bold text-white tactile-btn flex items-center gap-1"
          style={{ backgroundColor: "#18181B" }}
        >
          <Plus size={13} />
          Seal Letter
        </button>
      </div>

      {capsules.length === 0 ? (
        <div className="glass-card rounded-[24px] p-5 text-center">
          <p className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
            Write a letter locked until a future date or anniversary.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {capsules.map((cap) => {
            const isUnlocked = cap.unlockDate <= today;
            const daysLeft = Math.max(
              0,
              Math.ceil((new Date(cap.unlockDate) - new Date(today)) / 86400000)
            );
            return (
              <div
                key={cap.id}
                onClick={() => isUnlocked && setReadingCapsule(cap)}
                className={`glass-card rounded-2xl p-3.5 flex items-center justify-between gap-3 ${
                  isUnlocked ? "cursor-pointer" : "opacity-85"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: isUnlocked ? "#74D680" : "var(--bg-inset)",
                      color: isUnlocked ? "#14532D" : "var(--text-muted)",
                    }}
                  >
                    {isUnlocked ? <Unlock size={16} /> : <Lock size={16} />}
                  </div>
                  <div className="min-w-0">
                    <p
                      className="text-sm font-bold truncate"
                      style={{ color: "var(--text-main)" }}
                    >
                      {cap.title}
                    </p>
                    <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                      {isUnlocked
                        ? "Ready to open — tap to read"
                        : `Unlocks ${cap.unlockDate} (${daysLeft}d left)`}
                    </p>
                  </div>
                </div>
                <button
                  onClick={(e) => handleDelete(cap.id, e)}
                  className="p-1.5 text-[#71717A] hover:text-[#FF6B6B]"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Seal Letter */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            className="glass-card rounded-[28px] p-6 w-full max-w-md"
            style={{ backgroundColor: "var(--bg-modal)" }}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-extrabold" style={{ color: "var(--text-main)" }}>
                Seal a Time Capsule
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-full"
                style={{ backgroundColor: "var(--bg-input)", color: "var(--text-muted)" }}
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-4">
              <input
                type="text"
                required
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                placeholder="Letter title (e.g., For our 4th Anniversary)"
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
                style={{
                  backgroundColor: "var(--bg-input)",
                  borderColor: "var(--border-card)",
                  color: "var(--text-main)",
                }}
              />
              <div>
                <label
                  className="block text-xs font-bold mb-1"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Unlock Date
                </label>
                <input
                  type="date"
                  required
                  value={draft.unlockDate}
                  onChange={(e) => setDraft({ ...draft, unlockDate: e.target.value })}
                  className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
                  style={{
                    backgroundColor: "var(--bg-input)",
                    borderColor: "var(--border-card)",
                    color: "var(--text-main)",
                  }}
                />
              </div>
              <textarea
                rows={4}
                required
                value={draft.message}
                onChange={(e) => setDraft({ ...draft, message: e.target.value })}
                placeholder="Write something from the heart..."
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none resize-none"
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
                Lock Time Capsule (+25 XP)
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Read Unlocked Letter */}
      {readingCapsule && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setReadingCapsule(null)}
        >
          <div
            className="glass-card rounded-[28px] p-6 w-full max-w-md space-y-4"
            style={{ backgroundColor: "var(--bg-modal)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold" style={{ color: "var(--text-main)" }}>
                {readingCapsule.title}
              </h3>
              <button
                onClick={() => setReadingCapsule(null)}
                className="p-1.5 rounded-full"
                style={{ backgroundColor: "var(--bg-input)", color: "var(--text-muted)" }}
              >
                <X size={18} />
              </button>
            </div>
            <p
              className="text-sm leading-relaxed whitespace-pre-wrap p-4 rounded-2xl"
              style={{
                backgroundColor: "var(--bg-inset)",
                color: "var(--text-main)",
              }}
            >
              {readingCapsule.message}
            </p>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              Written on {new Date(readingCapsule.createdAt).toLocaleDateString()}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}

export default TimeCapsules;
