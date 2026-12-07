import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { supabase } from "../lib/supabase";
import {
  IoAdd,
  IoTrash,
  IoLink,
  IoOpenOutline,
  IoClipboardOutline,
  IoCheckmarkCircle,
  IoEllipseOutline,
  IoClose,
  IoPricetag,
} from "react-icons/io5";
import { withTimeout } from "../lib/coupleStore";
import { broadcastCoupleEvent } from "../lib/notifications";
import { queueableSupabaseWrite } from "../lib/offlineQueue";
import KiMiLoader from "../components/KiMiLoader";
import { FaInstagram, FaTiktok, FaYoutube, FaPinterest } from "react-icons/fa";

const LOCAL_WISHLIST_META_KEY = "kironji_wishlist_meta_v1";

const WISHLIST_TAGS = [
  "Gift",
  "Date Idea",
  "Food Spot",
  "Outfit",
  "Travel",
  "Home",
  "Watch Together",
  "Surprise",
];

function detectPlatform(url) {
  if (!url) return null;
  const lower = url.toLowerCase();
  if (lower.includes("instagram.com") || lower.includes("instagr.am")) return "Instagram";
  if (lower.includes("tiktok.com")) return "TikTok";
  if (lower.includes("youtube.com") || lower.includes("youtu.be")) return "YouTube";
  if (lower.includes("pinterest.")) return "Pinterest";
  return "Link";
}

function extractUrlFromText(text) {
  if (!text) return "";
  const match = text.match(/https?:\/\/[^\s]+/i);
  return match ? match[0] : "";
}

function PlatformBadge({ platform }) {
  if (!platform) return null;
  const styles = {
    Instagram: "bg-pink-500/20 text-pink-300 border-pink-400/30",
    TikTok: "bg-cyan-500/20 text-cyan-300 border-cyan-400/30",
    YouTube: "bg-red-500/20 text-red-300 border-red-400/30",
    Pinterest: "bg-[#D98A6C]/20 text-[#D98A6C] border-[#D98A6C]/30",
    Link: "bg-violet-500/20 text-violet-300 border-violet-400/30",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
        styles[platform] || styles.Link
      }`}
    >
      {platform === "Instagram" && <FaInstagram size={11} />}
      {platform === "TikTok" && <FaTiktok size={10} />}
      {platform === "YouTube" && <FaYoutube size={11} />}
      {platform === "Pinterest" && <FaPinterest size={11} />}
      {platform === "Link" && <IoLink size={11} />}
      {platform}
    </span>
  );
}

function WishList() {
  const { user, profile } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedPerson, setSelectedPerson] = useState("");
  const [activeTagFilter, setActiveTagFilter] = useState("All");
  const [wishlistItems, setWishlistItems] = useState([]);
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showPersonModal, setShowPersonModal] = useState(false);
  const [newPerson, setNewPerson] = useState("");

  const [newItem, setNewItem] = useState({
    item_name: "",
    priority: "medium",
    link_url: "",
    tags: ["Gift"],
    notes: "",
  });

  // Handle Web Share Target (Instagram, TikTok, or browser share -> Kironji)
  useEffect(() => {
    const sharedUrl = searchParams.get("url");
    const sharedText = searchParams.get("text");
    const sharedTitle = searchParams.get("title");

    if (sharedUrl || sharedText || sharedTitle) {
      const detectedUrl = sharedUrl || extractUrlFromText(sharedText) || "";
      const cleanTitle =
        sharedTitle ||
        (sharedText ? sharedText.replace(detectedUrl, "").trim() : "") ||
        "Shared Inspiration";

      setNewItem((prev) => ({
        ...prev,
        item_name: cleanTitle.slice(0, 80),
        link_url: detectedUrl,
        notes: sharedText && sharedText !== cleanTitle ? sharedText : "",
      }));
      setShowCreateModal(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (!user) return;
    fetchWishlistItems();
    const onSync = (e) => {
      const t = e.detail?.type;
      if (t === "wishlist" || t === "wishlist_db") {
        fetchWishlistItems();
      }
    };
    window.addEventListener("kimi-sync", onSync);
    return () => window.removeEventListener("kimi-sync", onSync);
  }, [user]);

  useEffect(() => {
    const uniquePeople = [...new Set(wishlistItems.map((i) => i.person_name))];
    if (uniquePeople.length === 0) {
      const defaultName = profile?.username || "Me";
      setPeople([defaultName, "Partner"]);
      if (!selectedPerson) setSelectedPerson(defaultName);
    } else {
      setPeople(uniquePeople);
      if (!selectedPerson || !uniquePeople.includes(selectedPerson)) {
        setSelectedPerson(uniquePeople[0]);
      }
    }
  }, [wishlistItems, profile]);

  const getLocalMeta = () => {
    try {
      return JSON.parse(
        localStorage.getItem(`${LOCAL_WISHLIST_META_KEY}_${user?.id}`) || "{}"
      );
    } catch {
      return {};
    }
  };

  const saveLocalMeta = (metaMap) => {
    localStorage.setItem(
      `${LOCAL_WISHLIST_META_KEY}_${user?.id}`,
      JSON.stringify(metaMap)
    );
  };

  const fetchWishlistItems = async () => {
    const metaMap = getLocalMeta();
    const localItems = Object.values(metaMap);
    setWishlistItems(localItems);
    if (localItems.length > 0) {
      setLoading(false);
    }

    try {
      const { data, error } = await withTimeout(
        supabase
          .from("wishlist_items")
          .select("*")
          .order("created_at", { ascending: false }),
        2500
      );

      if (error || !data) return;

      const merged = data.map((item) => ({
        ...item,
        ...(metaMap[item.id] || {}),
      }));
      localItems.forEach((li) => {
        if (!merged.some((m) => m.id === li.id)) merged.push(li);
      });
      setWishlistItems(merged);
    } catch {
      // Keep instant local items
    } finally {
      setLoading(false);
    }
  };

  const handlePasteLink = async () => {
    try {
      const text = await navigator.clipboard.readText();
      const url = extractUrlFromText(text) || text.trim();
      setNewItem((prev) => ({ ...prev, link_url: url }));
    } catch {
      alert("Clipboard access was blocked. Please paste the link manually.");
    }
  };

  const toggleTag = (tag) => {
    setNewItem((prev) => ({
      ...prev,
      tags: prev.tags.includes(tag)
        ? prev.tags.filter((t) => t !== tag)
        : [...prev.tags, tag],
    }));
  };

  const handleAddItem = (e) => {
    e.preventDefault();
    if (!newItem.item_name.trim() || !selectedPerson) return;

    const platform = detectPlatform(newItem.link_url);
    const meta = {
      link_url: newItem.link_url.trim(),
      source_platform: platform,
      tags: newItem.tags.length > 0 ? newItem.tags : ["Gift"],
      notes: newItem.notes.trim(),
    };

    const createdItem = {
      id: `wish_${Date.now()}`,
      person_name: selectedPerson,
      item_name: newItem.item_name.trim(),
      priority: newItem.priority,
      completed: false,
      created_at: new Date().toISOString(),
      ...meta,
      localOnly: true,
    };

    const metaMap = getLocalMeta();
    metaMap[createdItem.id] = createdItem;
    saveLocalMeta(metaMap);

    setWishlistItems([createdItem, ...wishlistItems]);
    setNewItem({
      item_name: "",
      priority: "medium",
      link_url: "",
      tags: ["Gift"],
      notes: "",
    });
    setShowCreateModal(false);
    broadcastCoupleEvent("wishlist", { ...createdItem, person: selectedPerson }, user.id);

    queueableSupabaseWrite({
      table: "wishlist_items",
      op: "insert",
      payload: {
        user_id: user.id,
        person_name: selectedPerson,
        item_name: createdItem.item_name,
        priority: createdItem.priority,
        icon: "TbGift",
        completed: false,
      },
      broadcastType: "wishlist",
      broadcastPayload: { ...createdItem, person: selectedPerson },
      userId: user.id,
    });
  };

  const handleToggleComplete = async (itemId, currentStatus) => {
    try {
      await supabase
        .from("wishlist_items")
        .update({ completed: !currentStatus })
        .eq("id", itemId);
    } catch {
      // ignore
    }

    setWishlistItems((prev) =>
      prev.map((item) =>
        item.id === itemId ? { ...item, completed: !currentStatus } : item
      )
    );
  };

  const handleDeleteItem = async (itemId) => {
    if (!confirm("Remove this item from the wishlist?")) return;
    try {
      await supabase.from("wishlist_items").delete().eq("id", itemId);
    } catch {
      // ignore
    }
    const metaMap = getLocalMeta();
    delete metaMap[itemId];
    saveLocalMeta(metaMap);
    setWishlistItems((prev) => prev.filter((item) => item.id !== itemId));
  };

  const handleAddPerson = (e) => {
    e.preventDefault();
    if (!newPerson.trim()) return;
    if (!people.includes(newPerson.trim())) {
      setPeople([...people, newPerson.trim()]);
    }
    setSelectedPerson(newPerson.trim());
    setNewPerson("");
    setShowPersonModal(false);
  };

  const filteredItems = wishlistItems
    .filter((i) => i.person_name === selectedPerson)
    .filter(
      (i) =>
        activeTagFilter === "All" ||
        (i.tags || []).includes(activeTagFilter)
    );

  const priorityColors = {
    high: "bg-[#D98A6C]/20 text-[#D98A6C] border-[#D98A6C]/30",
    medium: "bg-amber-500/20 text-[#E8D5B7] border-[#E8D5B7]/30",
    low: "bg-sky-500/20 text-sky-300 border-sky-400/30",
  };

  return (
    <div className="min-h-screen flex flex-col px-4 sm:px-5 pt-6 pb-32 gap-5">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold" style={{ color: "var(--text-main)" }}>Shared WishList</h1>
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>
            Save gift ideas, TikToks & Instagram finds with tags
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="shrink-0 whitespace-nowrap px-4 py-2.5 rounded-full bg-[#D98A6C] hover:bg-[#E2997D] text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-black/30"
        >
          <IoAdd size={18} />
          Add Wish
        </button>
      </div>

      {/* Person Switcher */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {people.map((person) => (
          <button
            key={person}
            onClick={() => setSelectedPerson(person)}
            className={`shrink-0 px-4 py-2 rounded-2xl text-xs font-bold transition-all border ${
              selectedPerson === person
                ? "bg-[#D98A6C] hover:bg-[#E2997D] text-white border-transparent shadow"
                : "glass-card text-[#D3C9BC] hover:text-white"
            }`}
          >
            {person}
          </button>
        ))}
        <button
          onClick={() => setShowPersonModal(true)}
          className="shrink-0 px-3 py-2 rounded-2xl border border-dashed border-white/20 text-xs font-semibold text-[#A69B8D] hover:text-white"
        >
          + Person
        </button>
      </div>

      {/* Tag Filters */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {["All", ...WISHLIST_TAGS].map((tag) => (
          <button
            key={tag}
            onClick={() => setActiveTagFilter(tag)}
            className={`shrink-0 px-3 py-1 rounded-full text-[11px] font-semibold border transition-all ${
              activeTagFilter === tag
                ? "bg-[#E8D5B7]/20 border-[#E8D5B7]/40 text-[#E8D5B7]"
                : "bg-white/[0.03] border-white/[0.07] text-[#A69B8D] hover:text-white"
            }`}
          >
            {tag}
          </button>
        ))}
      </div>

      {/* Items List */}
      {loading ? (
        <KiMiLoader label="Loading wishlist..." />
      ) : filteredItems.length === 0 ? (
        <div className="glass-card rounded-3xl p-10 text-center">
          <IoLink size={36} className="mx-auto text-[#D98A6C]/70 mb-2" />
          <p className="text-sm font-semibold text-white">Nothing saved here yet</p>
          <p className="text-xs text-[#A69B8D] mt-1 mb-4">
            Paste a link from Instagram, TikTok, or any store — or share directly to
            Kironji from your phone's Share menu!
          </p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-5 py-2.5 rounded-xl bg-[#D98A6C] hover:bg-[#E2997D] text-white text-xs font-bold"
          >
            Add First Wish
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className={`glass-card rounded-2xl p-4 transition-all ${
                item.completed ? "opacity-60" : ""
              }`}
            >
              <div className="flex items-start gap-3">
                <button
                  onClick={() => handleToggleComplete(item.id, item.completed)}
                  className="mt-0.5 text-[#D98A6C] hover:scale-110 transition-transform shrink-0"
                >
                  {item.completed ? (
                    <IoCheckmarkCircle size={24} className="text-[#8FA88B]" />
                  ) : (
                    <IoEllipseOutline size={24} />
                  )}
                </button>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h3
                      className={`text-sm font-bold text-white ${
                        item.completed ? "line-through text-[#A69B8D]" : ""
                      }`}
                    >
                      {item.item_name}
                    </h3>
                    <button
                      onClick={() => handleDeleteItem(item.id)}
                      className="text-slate-500 hover:text-[#D98A6C] transition-colors shrink-0"
                    >
                      <IoTrash size={16} />
                    </button>
                  </div>

                  {item.notes && (
                    <p className="text-xs text-[#A69B8D] mt-1">{item.notes}</p>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border uppercase ${
                        priorityColors[item.priority] || priorityColors.medium
                      }`}
                    >
                      {item.priority}
                    </span>

                    {item.source_platform && (
                      <PlatformBadge platform={item.source_platform} />
                    )}

                    {(item.tags || []).map((tag) => (
                      <span
                        key={tag}
                        className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.06] text-[#D3C9BC] border border-white/10 flex items-center gap-1"
                      >
                        <IoPricetag size={9} className="text-[#E8D5B7]" />
                        {tag}
                      </span>
                    ))}

                    {item.link_url && (
                      <a
                        href={item.link_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-auto text-xs font-semibold text-[#D98A6C] hover:text-[#E8D5B7] flex items-center gap-1 bg-[#D98A6C]/10 px-2.5 py-1 rounded-lg border border-[#D98A6C]/25"
                      >
                        Open Link
                        <IoOpenOutline size={12} />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal: Add Wishlist Item */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-card rounded-3xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto" style={{ backgroundColor: "var(--bg-modal)" }}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold" style={{ color: "var(--text-main)" }}>
                Save to {selectedPerson}'s WishList
              </h3>
              <button
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-xl"
                style={{ backgroundColor: "var(--bg-inset)", color: "var(--text-muted)" }}
              >
                <IoClose size={20} />
              </button>
            </div>
            <form onSubmit={handleAddItem} className="space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-muted)" }}>
                  What is it?
                </label>
                <input
                  type="text"
                  required
                  value={newItem.item_name}
                  onChange={(e) =>
                    setNewItem({ ...newItem, item_name: e.target.value })
                  }
                  placeholder="e.g., Matcha Cafe from TikTok, Jellycat Plush..."
                  className="themed-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-muted)" }}>
                  Attach Link (Instagram, TikTok, Store, etc.)
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={newItem.link_url}
                    onChange={(e) =>
                      setNewItem({ ...newItem, link_url: e.target.value })
                    }
                    placeholder="https://www.tiktok.com/..."
                    className="themed-input flex-1 rounded-xl px-3.5 py-2.5 text-sm"
                  />
                  <button
                    type="button"
                    onClick={handlePasteLink}
                    className="px-3 rounded-xl text-xs font-semibold flex items-center gap-1"
                    style={{ backgroundColor: "var(--bg-inset)", color: "var(--text-main)" }}
                  >
                    <IoClipboardOutline size={15} />
                    Paste
                  </button>
                </div>
                {newItem.link_url && (
                  <div className="mt-1.5">
                    <PlatformBadge platform={detectPlatform(newItem.link_url)} />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--text-muted)" }}>
                  Tag what it's about
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {WISHLIST_TAGS.map((tag) => (
                    <button
                      type="button"
                      key={tag}
                      onClick={() => toggleTag(tag)}
                      className="px-3 py-1 rounded-full text-xs font-semibold border transition-all"
                      style={{
                        backgroundColor: newItem.tags.includes(tag) ? "rgba(217,138,108,0.22)" : "var(--bg-input)",
                        borderColor: newItem.tags.includes(tag) ? "#D98A6C" : "var(--border-card)",
                        color: "var(--text-main)",
                      }}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-muted)" }}>
                  Notes (size, color, why you want it)
                </label>
                <textarea
                  rows={2}
                  value={newItem.notes}
                  onChange={(e) =>
                    setNewItem({ ...newItem, notes: e.target.value })
                  }
                  placeholder="Optional details..."
                  className="themed-input w-full rounded-xl px-3.5 py-2 text-xs resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--text-muted)" }}>
                  Priority
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {["high", "medium", "low"].map((p) => (
                    <button
                      type="button"
                      key={p}
                      onClick={() => setNewItem({ ...newItem, priority: p })}
                      className="py-2 rounded-xl text-xs font-bold uppercase border"
                      style={{
                        backgroundColor: newItem.priority === p ? "rgba(217,138,108,0.22)" : "var(--bg-input)",
                        borderColor: newItem.priority === p ? "#D98A6C" : "var(--border-card)",
                        color: "var(--text-main)",
                      }}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#D98A6C] hover:bg-[#E2997D] text-white font-bold text-sm"
              >
                Save to WishList
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add Person */}
      {showPersonModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-card rounded-3xl p-6 w-full max-w-sm" style={{ backgroundColor: "var(--bg-modal)" }}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold" style={{ color: "var(--text-main)" }}>Add Person</h3>
              <button
                onClick={() => setShowPersonModal(false)}
                className="p-1.5 rounded-xl"
                style={{ backgroundColor: "var(--bg-inset)", color: "var(--text-muted)" }}
              >
                <IoClose size={20} />
              </button>
            </div>
            <form onSubmit={handleAddPerson} className="space-y-4">
              <input
                type="text"
                required
                value={newPerson}
                onChange={(e) => setNewPerson(e.target.value)}
                placeholder="Name..."
                className="themed-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#D98A6C] hover:bg-[#E2997D] text-white font-bold text-sm"
              >
                Add
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default WishList;
