import { useState, useEffect, useRef } from "react";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import { supabase } from "../lib/supabase";
import {
  Plus,
  Trash2,
  MapPin,
  Camera,
  Star,
  ArrowLeft,
  Utensils,
  Search,
  X,
  Images,
  Heart,
  Plane,
  Award,
  Sparkles,
  Users,
  User,
  Download,
} from "lucide-react";
import {
  compressImageFile,
  readCurrentPosition,
  withTimeout,
  safeSupabaseWrite,
  getCoupleSettings,
  saveImageToDevice,
} from "../lib/coupleStore";
import { broadcastCoupleEvent } from "../lib/notifications";
import { queueableSupabaseWrite } from "../lib/offlineQueue";
import KiMiLoader from "../components/KiMiLoader";

const LOCAL_COLLECTIONS_KEY = "kironji_smart_collections_v1";
const LOCAL_GALLERY_PHOTOS_KEY = "kironji_smart_gallery_photos_v1";

const CATEGORIES = [
  { id: "all", label: "All", Icon: Sparkles, lightBg: "#FFE66D", darkBg: "#2E2614", accent: "#FFE066" },
  { id: "date", label: "Date Night", Icon: Heart, lightBg: "#FFE0E0", darkBg: "#331B1E", accent: "#FF6B6B" },
  { id: "food", label: "Food & Drinks", Icon: Utensils, lightBg: "#FFE66D", darkBg: "#2E2614", accent: "#FFE066" },
  { id: "trip", label: "Trips", Icon: Plane, lightBg: "#D8EEFE", darkBg: "#172738", accent: "#66B2FF" },
  { id: "milestone", label: "Milestones", Icon: Award, lightBg: "#B8E8C2", darkBg: "#162C20", accent: "#74D680" },
];

const PHOTO_TAGS = ["Date", "Food", "Dessert", "Drinks", "Selfie", "View", "Cozy"];

function Memories() {
  const { user, profile } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const settings = getCoupleSettings(user?.id);

  const [albumOwner, setAlbumOwner] = useState("us"); // 'us' | 'me' | 'partner'
  const [viewMode, setViewMode] = useState("collections"); // 'collections' | 'foodie'
  const [activeCategory, setActiveCategory] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [collections, setCollections] = useState([]);
  const [photos, setPhotos] = useState([]);
  const [selectedCollection, setSelectedCollection] = useState(null);
  const [loading, setLoading] = useState(true);

  const [showCreateCollection, setShowCreateCollection] = useState(false);
  const [showAddPhoto, setShowAddPhoto] = useState(false);
  const [expandedPhoto, setExpandedPhoto] = useState(null);
  const [locating, setLocating] = useState(false);

  const [newCollection, setNewCollection] = useState({
    title: "",
    category: "date",
    owner: "us",
    location: "",
    event_date: new Date().toISOString().split("T")[0],
  });

  const [newPhoto, setNewPhoto] = useState({
    image: "",
    caption: "",
    tag: "Date",
    food_name: "",
    place_name: "",
    rating: 5,
    review: "",
  });

  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!user) return;
    loadGalleryData();
    const onSync = (e) => {
      const t = e.detail?.type;
      if (t === "collection" || t === "collection_photo" || t === "memories_db" || t === "photos_db") {
        loadGalleryData();
      }
    };
    window.addEventListener("kimi-sync", onSync);
    return () => window.removeEventListener("kimi-sync", onSync);
  }, [user]);

  const loadGalleryData = async () => {
    const localColRaw = localStorage.getItem(`${LOCAL_COLLECTIONS_KEY}_${user.id}`);
    const localCols = localColRaw ? JSON.parse(localColRaw) : [];

    const localPhoRaw = localStorage.getItem(`${LOCAL_GALLERY_PHOTOS_KEY}_${user.id}`);
    const localPhos = localPhoRaw ? JSON.parse(localPhoRaw) : [];

    setCollections(localCols);
    setPhotos(localPhos);
    if (localCols.length > 0 || localPhos.length > 0) {
      setLoading(false);
    }

    try {
      const [{ data: memData }, { data: photoData }] = await withTimeout(
        Promise.all([
          supabase
            .from("memories")
            .select("*")
            .order("created_at", { ascending: false }),
          supabase
            .from("photos")
            .select("*")
            .order("created_at", { ascending: false }),
        ]),
        2500
      );

      const remoteCols = (memData || []).map((m) => ({
        id: m.id,
        title: m.title,
        category: m.category || "date",
        owner: m.owner || "us",
        location: m.location || "",
        event_date: m.event_date || m.created_at?.split("T")[0],
        thumbnail: m.thumbnail_url,
        created_at: m.created_at,
      }));

      const mergedCols = [...remoteCols];
      localCols.forEach((lc) => {
        const idx = mergedCols.findIndex((rc) => rc.id === lc.id);
        if (idx >= 0) mergedCols[idx] = { ...mergedCols[idx], ...lc };
        else mergedCols.push(lc);
      });
      setCollections(mergedCols);

      const remotePhos = (photoData || []).map((p) => ({
        id: p.id,
        memory_id: p.memory_id,
        image: p.image_url,
        caption: p.caption || "",
        tag: p.tag || "Date",
        food_name: p.food_name || "",
        place_name: p.place_name || "",
        rating: p.rating || 0,
        review: p.review || "",
        created_at: p.created_at,
      }));

      const mergedPhos = [...remotePhos];
      localPhos.forEach((lp) => {
        const idx = mergedPhos.findIndex((rp) => rp.id === lp.id);
        if (idx >= 0) mergedPhos[idx] = { ...mergedPhos[idx], ...lp };
        else mergedPhos.push(lp);
      });
      setPhotos(mergedPhos);
    } catch {
      // Keep instant local data
    } finally {
      setLoading(false);
    }
  };

  const persistLocalCollections = (list) => {
    localStorage.setItem(`${LOCAL_COLLECTIONS_KEY}_${user.id}`, JSON.stringify(list));
  };

  const persistLocalPhotos = (list) => {
    localStorage.setItem(`${LOCAL_GALLERY_PHOTOS_KEY}_${user.id}`, JSON.stringify(list));
  };

  const handleDetectLocation = async () => {
    setLocating(true);
    try {
      const pos = await readCurrentPosition();
      setNewCollection((prev) => ({ ...prev, location: pos.locationName }));
    } catch {
      // Keep manual input
    } finally {
      setLocating(false);
    }
  };

  const handleCreateCollection = (e) => {
    e.preventDefault();
    if (!newCollection.title.trim()) return;

    const fallbackThumb = `https://picsum.photos/seed/${encodeURIComponent(
      newCollection.title
    )}/600/400`;

    const created = {
      id: `col_${Date.now()}`,
      title: newCollection.title.trim(),
      category: newCollection.category,
      owner: newCollection.owner || albumOwner,
      location: newCollection.location.trim(),
      event_date: newCollection.event_date,
      thumbnail: fallbackThumb,
      created_at: new Date().toISOString(),
    };

    const updated = [created, ...collections];
    setCollections(updated);
    persistLocalCollections(updated);
    setAlbumOwner(created.owner);
    setNewCollection({
      title: "",
      category: "date",
      owner: created.owner,
      location: "",
      event_date: new Date().toISOString().split("T")[0],
    });
    setShowCreateCollection(false);
    broadcastCoupleEvent("collection", created, user.id);

    queueableSupabaseWrite({
      table: "memories",
      op: "insert",
      payload: {
        user_id: user.id,
        title: created.title,
        thumbnail_url: fallbackThumb,
      },
      broadcastType: "collection",
      broadcastPayload: created,
      userId: user.id,
    });
  };

  const handleDeleteCollection = (colId, e) => {
    e.stopPropagation();
    if (!confirm("Delete this collection?")) return;
    safeSupabaseWrite("memories", () =>
      supabase.from("memories").delete().eq("id", colId)
    );
    const updated = collections.filter((c) => c.id !== colId);
    setCollections(updated);
    persistLocalCollections(updated);
  };

  const handlePhotoSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 720, 0.72);
      setNewPhoto((prev) => ({ ...prev, image: compressed }));
    } catch {
      const reader = new FileReader();
      reader.onload = (ev) =>
        setNewPhoto((prev) => ({ ...prev, image: ev.target.result }));
      reader.readAsDataURL(file);
    }
    e.target.value = "";
  };

  const handleAddPhotoToCollection = (e) => {
    e.preventDefault();
    if (!newPhoto.image || !selectedCollection) return;

    const savedPhoto = {
      id: `pho_${Date.now()}`,
      memory_id: selectedCollection.id,
      image: newPhoto.image,
      caption: newPhoto.caption.trim(),
      tag: newPhoto.tag,
      food_name: newPhoto.food_name.trim(),
      place_name: newPhoto.place_name.trim() || selectedCollection.location || "",
      rating:
        newPhoto.food_name.trim() ||
        newPhoto.tag === "Food" ||
        newPhoto.tag === "Dessert" ||
        newPhoto.tag === "Drinks"
          ? newPhoto.rating
          : 0,
      review: newPhoto.review.trim(),
      created_at: new Date().toISOString(),
    };

    const updatedPhotos = [savedPhoto, ...photos];
    setPhotos(updatedPhotos);
    persistLocalPhotos(updatedPhotos);

    const updatedCols = collections.map((c) =>
      c.id === selectedCollection.id ? { ...c, thumbnail: savedPhoto.image } : c
    );
    setCollections(updatedCols);
    persistLocalCollections(updatedCols);
    setSelectedCollection((prev) =>
      prev ? { ...prev, thumbnail: savedPhoto.image } : null
    );

    setNewPhoto({
      image: "",
      caption: "",
      tag: "Date",
      food_name: "",
      place_name: "",
      rating: 5,
      review: "",
    });
    setShowAddPhoto(false);
    broadcastCoupleEvent(
      "collection_photo",
      { ...savedPhoto, albumTitle: selectedCollection.title },
      user.id
    );

    queueableSupabaseWrite({
      table: "photos",
      op: "insert",
      payload: {
        user_id: user.id,
        memory_id: selectedCollection.id,
        image_url: savedPhoto.image,
        caption: savedPhoto.caption || savedPhoto.food_name || "Memory",
      },
      broadcastType: "collection_photo",
      broadcastPayload: { ...savedPhoto, albumTitle: selectedCollection.title },
      userId: user.id,
    });
  };

  const handleDeletePhoto = (photoId) => {
    if (!confirm("Delete this photo from the collection?")) return;
    const updatedPhotos = photos.filter((p) => p.id !== photoId);
    setPhotos(updatedPhotos);
    persistLocalPhotos(updatedPhotos);
    setExpandedPhoto(null);
    safeSupabaseWrite("photos", () =>
      supabase.from("photos").delete().eq("id", photoId)
    );
  };

  const filteredCollections = collections.filter((col) => {
    const owner = col.owner || "us";
    const matchesOwner = owner === albumOwner;
    const matchesCat = activeCategory === "all" || col.category === activeCategory;
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      !q ||
      col.title.toLowerCase().includes(q) ||
      (col.location || "").toLowerCase().includes(q);
    return matchesOwner && matchesCat && matchesSearch;
  });

  const foodiePhotos = photos
    .filter(
      (p) =>
        p.food_name ||
        p.tag === "Food" ||
        p.tag === "Dessert" ||
        p.tag === "Drinks" ||
        p.rating > 0
    )
    .filter((p) => {
      const q = searchTerm.toLowerCase();
      if (!q) return true;
      return (
        (p.food_name || "").toLowerCase().includes(q) ||
        (p.place_name || "").toLowerCase().includes(q) ||
        (p.review || "").toLowerCase().includes(q) ||
        (p.caption || "").toLowerCase().includes(q)
      );
    })
    .sort((a, b) => (b.rating || 0) - (a.rating || 0));

  const collectionPhotos = selectedCollection
    ? photos.filter((p) => p.memory_id === selectedCollection.id)
    : [];

  const isFoodTag =
    newPhoto.tag === "Food" || newPhoto.tag === "Dessert" || newPhoto.tag === "Drinks";

  const OWNER_TABS = [
    { id: "us", label: "Together", Icon: Users },
    { id: "me", label: profile?.username || "Me", Icon: User },
    { id: "partner", label: settings.partnerName || "Partner", Icon: Heart },
  ];

  // Detail View for Selected Collection
  if (selectedCollection) {
    const cat = CATEGORIES.find((c) => c.id === selectedCollection.category);
    const CatIcon = cat?.Icon || Sparkles;
    return (
      <div className="min-h-screen flex flex-col px-5 pt-7 pb-32 gap-5">
        <div className="flex items-center justify-between">
          <button
            onClick={() => setSelectedCollection(null)}
            className="flex items-center gap-1.5 text-sm font-semibold text-[#D3C9BC] hover:text-white px-3.5 py-2 rounded-xl glass-card"
          >
            <ArrowLeft size={17} />
            Back
          </button>
          <button
            onClick={() => setShowAddPhoto(true)}
            className="px-4 py-2.5 rounded-xl bg-[#D98A6C] hover:bg-[#E2997D] text-[#14110F] text-xs font-bold flex items-center gap-1.5"
          >
            <Camera size={15} />
            Add Photo / Food
          </button>
        </div>

        <div className="glass-card rounded-3xl p-6">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-[#D98A6C] inline-flex items-center gap-1.5">
            <CatIcon size={13} />
            {cat?.label || "Memory"}
          </span>
          <h1 className="text-2xl font-bold text-[#F5EFE6] mt-1">
            {selectedCollection.title}
          </h1>
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#A69B8D] mt-2">
            {selectedCollection.location && (
              <span className="flex items-center gap-1 text-[#E8D5B7]">
                <MapPin size={13} className="text-[#D98A6C]" />
                {selectedCollection.location}
              </span>
            )}
            <span>{selectedCollection.event_date}</span>
            <span>{collectionPhotos.length} photos</span>
          </div>
        </div>

        {collectionPhotos.length === 0 ? (
          <div className="glass-card rounded-3xl p-10 text-center">
            <Images size={34} className="mx-auto text-[#D98A6C]/70 mb-2" />
            <p className="text-sm font-semibold text-[#F5EFE6]">Empty collection</p>
            <p className="text-xs text-[#A69B8D] mt-1 mb-4">
              Add date photos or snap your food with a dish name & star rating.
            </p>
            <button
              onClick={() => setShowAddPhoto(true)}
              className="px-5 py-2.5 rounded-xl bg-[#D98A6C] hover:bg-[#E2997D] text-[#14110F] text-xs font-bold"
            >
              Add First Photo
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 auto-rows-[135px] gap-3 grid-flow-dense">
            {collectionPhotos.map((p, idx) => {
              const spanPattern = [
                "col-span-2 row-span-2",
                "col-span-1 row-span-1",
                "col-span-1 row-span-2",
                "col-span-2 row-span-1",
                "col-span-1 row-span-1",
                "col-span-1 row-span-1",
              ];
              const tileSpan = spanPattern[idx % spanPattern.length];
              return (
                <button
                  type="button"
                  key={p.id}
                  onClick={() => setExpandedPhoto(p)}
                  className={`${tileSpan} group relative rounded-[22px] overflow-hidden glass-card text-left`}
                >
                  <img
                    src={p.image}
                    alt={p.food_name || p.caption}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                  <span
                    className="absolute top-2.5 left-2.5 text-[10px] font-bold px-2.5 py-0.5 rounded-full backdrop-blur-md"
                    style={{ backgroundColor: "rgba(24, 24, 27, 0.78)", color: "#FFFFFF" }}
                  >
                    {p.tag}
                  </span>
                  {p.rating > 0 && (
                    <span className="absolute top-2.5 right-2.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FFE066] text-[#18181B] flex items-center gap-0.5">
                      <Star size={10} fill="currentColor" />
                      {p.rating}
                    </span>
                  )}
                  {(p.food_name || p.caption) && (
                    <div className="absolute bottom-2.5 left-2.5 right-2.5">
                      <p className="text-xs font-bold text-white truncate">
                        {p.food_name || p.caption}
                      </p>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Lightbox Modal: Expanded Collection Photo */}
        {expandedPhoto && (
          <div
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setExpandedPhoto(null)}
          >
            <div
              className="glass-card rounded-[28px] overflow-hidden w-full max-w-lg"
              style={{ backgroundColor: "var(--bg-modal)" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="relative max-h-[55vh] bg-black flex items-center justify-center">
                <img
                  src={expandedPhoto.image}
                  alt={expandedPhoto.food_name || expandedPhoto.caption}
                  className="w-full max-h-[55vh] object-contain"
                />
                <button
                  onClick={() => setExpandedPhoto(null)}
                  className="absolute top-3 right-3 p-2 rounded-full bg-black/65 text-white"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold" style={{ color: "var(--text-main)" }}>
                      {expandedPhoto.food_name || expandedPhoto.caption || "Memory"}
                    </h3>
                    {expandedPhoto.place_name && (
                      <p className="text-xs text-[#FF6B6B] flex items-center gap-1 mt-0.5">
                        <MapPin size={12} /> {expandedPhoto.place_name}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        saveImageToDevice(
                          expandedPhoto.image,
                          `kironji-${expandedPhoto.id}.jpg`
                        )
                      }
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
                      onClick={() => handleDeletePhoto(expandedPhoto.id)}
                      className="p-2 rounded-full bg-[#FFE8E8] text-[#B91C1C]"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
                {expandedPhoto.caption && expandedPhoto.food_name && (
                  <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                    {expandedPhoto.caption}
                  </p>
                )}
                {expandedPhoto.review && (
                  <p
                    className="text-xs italic p-3 rounded-2xl"
                    style={{
                      backgroundColor: "var(--bg-inset)",
                      color: "var(--text-secondary)",
                    }}
                  >
                    "{expandedPhoto.review}"
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Modal: Add Photo / Food Review */}
        {showAddPhoto && (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="glass-card bg-[#1B1613] rounded-3xl p-6 w-full max-w-md border border-white/10 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold text-[#F5EFE6]">Add Photo & Tag</h3>
                <button
                  onClick={() => setShowAddPhoto(false)}
                  className="p-1.5 rounded-xl bg-white/5 text-[#A69B8D] hover:text-white"
                >
                  <X size={20} />
                </button>
              </div>
              <form onSubmit={handleAddPhotoToCollection} className="space-y-4">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoSelect}
                  className="hidden"
                />
                {newPhoto.image ? (
                  <div className="relative rounded-2xl overflow-hidden h-44 border border-white/10">
                    <img
                      src={newPhoto.image}
                      alt="Preview"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="absolute bottom-2 right-2 px-3 py-1 rounded-lg bg-black/70 text-white text-xs"
                    >
                      Change
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full h-36 rounded-2xl border border-dashed border-[#D98A6C]/40 bg-[#D98A6C]/5 flex flex-col items-center justify-center gap-1.5 text-[#E8D5B7]"
                  >
                    <Camera size={26} className="text-[#D98A6C]" />
                    <span className="text-xs font-semibold">Choose or Take Photo</span>
                  </button>
                )}

                <div>
                  <label className="block text-xs font-medium text-[#D3C9BC] mb-1.5">
                    Photo Tag
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {PHOTO_TAGS.map((tag) => (
                      <button
                        type="button"
                        key={tag}
                        onClick={() => setNewPhoto({ ...newPhoto, tag })}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                          newPhoto.tag === tag
                            ? "bg-[#D98A6C]/25 border-[#D98A6C] text-white"
                            : "bg-white/5 border-white/10 text-[#D3C9BC]"
                        }`}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>

                {(isFoodTag || newPhoto.food_name) && (
                  <div className="space-y-3 p-3.5 rounded-2xl bg-[#E8D5B7]/5 border border-[#E8D5B7]/20">
                    <p className="text-xs font-semibold text-[#E8D5B7] flex items-center gap-1.5">
                      <Utensils size={14} className="text-[#D98A6C]" />
                      Food & Spot Details
                    </p>
                    <input
                      type="text"
                      value={newPhoto.food_name}
                      onChange={(e) =>
                        setNewPhoto({ ...newPhoto, food_name: e.target.value })
                      }
                      placeholder="Dish / Drink name (e.g., Truffle Ramen)"
                      className="themed-input w-full rounded-xl px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      value={newPhoto.place_name}
                      onChange={(e) =>
                        setNewPhoto({ ...newPhoto, place_name: e.target.value })
                      }
                      placeholder="Restaurant / Cafe name"
                      className="themed-input w-full rounded-xl px-3 py-2 text-xs"
                    />
                    <div>
                      <span className="text-xs block mb-1" style={{ color: "var(--text-muted)" }}>
                        Rating: {newPhoto.rating}/5
                      </span>
                      <div className="flex gap-1.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            type="button"
                            key={star}
                            onClick={() => setNewPhoto({ ...newPhoto, rating: star })}
                            className="text-[#E8D5B7]"
                          >
                            <Star
                              size={20}
                              fill={star <= newPhoto.rating ? "currentColor" : "none"}
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                    <textarea
                      rows={2}
                      value={newPhoto.review}
                      onChange={(e) =>
                        setNewPhoto({ ...newPhoto, review: e.target.value })
                      }
                      placeholder="Review notes (e.g., Amazing broth, order again)"
                      className="themed-input w-full rounded-xl px-3 py-2 text-xs resize-none"
                    />
                  </div>
                )}

                <input
                  type="text"
                  value={newPhoto.caption}
                  onChange={(e) =>
                    setNewPhoto({ ...newPhoto, caption: e.target.value })
                  }
                  placeholder="Caption (optional)"
                  className="themed-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                />

                <button
                  type="submit"
                  disabled={!newPhoto.image}
                  className="w-full py-3 rounded-xl bg-[#D98A6C] hover:bg-[#E2997D] text-[#14110F] font-bold text-sm disabled:opacity-40"
                >
                  Save to Collection
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col px-4 sm:px-6 pt-6 pb-28 gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h1
            className="text-2xl font-extrabold font-serif-display"
            style={{ color: "var(--text-main)" }}
          >
            Smart Gallery
          </h1>
          <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
            Albums, date locations & food reviews
          </p>
        </div>
        <button
          onClick={() => {
            setNewCollection((prev) => ({ ...prev, owner: albumOwner }));
            setShowCreateCollection(true);
          }}
          className="shrink-0 whitespace-nowrap px-4 py-2 rounded-full text-white text-xs font-bold flex items-center gap-1.5 tactile-btn"
          style={{ backgroundColor: "#18181B" }}
        >
          <Plus size={15} />
          New Album
        </button>
      </div>

      {/* Mode Switcher: Albums vs Foodie Reviews */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-full glass-card">
        <button
          onClick={() => setViewMode("collections")}
          className="py-2 px-2 rounded-full text-[11px] sm:text-xs font-bold transition-all flex items-center justify-center gap-1.5 whitespace-nowrap truncate min-w-0"
          style={{
            backgroundColor: viewMode === "collections" ? "#18181B" : "transparent",
            color: viewMode === "collections" ? "#FFFFFF" : "var(--text-muted)",
          }}
        >
          <Images size={14} className="shrink-0" />
          <span className="truncate">Photo Albums</span>
        </button>
        <button
          onClick={() => setViewMode("foodie")}
          className="py-2 px-2 rounded-full text-[11px] sm:text-xs font-bold transition-all flex items-center justify-center gap-1.5 whitespace-nowrap truncate min-w-0"
          style={{
            backgroundColor: viewMode === "foodie" ? "#FFE66D" : "transparent",
            color: viewMode === "foodie" ? "#18181B" : "var(--text-muted)",
          }}
        >
          <Utensils size={14} className="shrink-0" />
          <span className="truncate">Food & Reviews ({foodiePhotos.length})</span>
        </button>
      </div>

      {/* Dedicated Partner / Together Tabs */}
      {viewMode === "collections" && (
        <div className="grid grid-cols-3 gap-2">
          {OWNER_TABS.map((tab, idx) => {
            const TabIcon = tab.Icon;
            const lightColors = ["#FFE0E0", "#FFE66D", "#D8EEFE"];
            const darkColors = ["#331B1E", "#2E2614", "#172738"];
            const accents = ["#FF6B6B", "#FFE066", "#66B2FF"];
            const active = albumOwner === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setAlbumOwner(tab.id)}
                className="min-w-0 py-2.5 px-1.5 sm:px-2 rounded-2xl text-[11px] sm:text-xs font-extrabold border-2 flex items-center justify-center gap-1 transition-all"
                style={{
                  backgroundColor: active
                    ? isDark
                      ? darkColors[idx % 3]
                      : lightColors[idx % 3]
                    : "var(--bg-card)",
                  borderColor: active
                    ? isDark
                      ? accents[idx % 3]
                      : "#18181B"
                    : "var(--border-card)",
                  color: active
                    ? isDark
                      ? "#FAFAFA"
                      : "#18181B"
                    : "var(--text-muted)",
                }}
              >
                <TabIcon size={13} style={{ color: active && isDark ? accents[idx % 3] : undefined }} />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Search */}
      <div className="relative">
        <Search
          size={17}
          className="absolute left-3.5 top-1/2 -translate-y-1/2"
          style={{ color: "var(--text-muted)" }}
        />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder={
            viewMode === "collections"
              ? "Search albums or locations..."
              : "Search dish name, restaurant, or review..."
          }
          className="w-full pl-10 pr-4 py-2.5 rounded-full border text-sm outline-none"
          style={{
            backgroundColor: "var(--bg-card)",
            borderColor: "var(--border-card)",
            color: "var(--text-main)",
          }}
        />
      </div>

      {viewMode === "collections" ? (
        <>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {CATEGORIES.map((catItem) => {
              const CatIcon = catItem.Icon;
              const active = activeCategory === catItem.id;
              return (
                <button
                  key={catItem.id}
                  onClick={() => setActiveCategory(catItem.id)}
                  className="shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold border-2 transition-all flex items-center gap-1.5"
                  style={{
                    backgroundColor: active
                      ? isDark
                        ? catItem.darkBg
                        : catItem.lightBg
                      : "var(--bg-card)",
                    borderColor: active
                      ? isDark
                        ? catItem.accent
                        : "#18181B"
                      : "var(--border-card)",
                    color: active
                      ? isDark
                        ? "#FAFAFA"
                        : "#18181B"
                      : "var(--text-muted)",
                  }}
                >
                  <CatIcon size={12} style={{ color: active && isDark ? catItem.accent : undefined }} />
                  {catItem.label}
                </button>
              );
            })}
          </div>

          {loading ? (
            <KiMiLoader label="Loading your albums..." />
          ) : filteredCollections.length === 0 ? (
            <div className="glass-card rounded-3xl p-10 text-center">
              <Images size={34} className="mx-auto text-[#D98A6C]/70 mb-2" />
              <p className="text-sm font-semibold text-[#F5EFE6]">
                No albums in {OWNER_TABS.find((t) => t.id === albumOwner)?.label}
              </p>
              <p className="text-xs text-[#A69B8D] mt-1 mb-4">
                Create a collection for dates, solo portraits, or trips together.
              </p>
              <button
                onClick={() => {
                  setNewCollection((prev) => ({ ...prev, owner: albumOwner }));
                  setShowCreateCollection(true);
                }}
                className="px-5 py-2.5 rounded-xl bg-[#D98A6C] hover:bg-[#E2997D] text-[#14110F] text-xs font-bold"
              >
                Create Album
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3.5">
              {filteredCollections.map((col) => {
                const count = photos.filter((p) => p.memory_id === col.id).length;
                const cat = CATEGORIES.find((c) => c.id === col.category) || CATEGORIES[1];
                const CatIcon = cat.Icon || Sparkles;
                return (
                  <div
                    key={col.id}
                    onClick={() => setSelectedCollection(col)}
                    className="group rounded-[24px] overflow-hidden cursor-pointer border-2 tactile-btn flex flex-col"
                    style={{
                      backgroundColor: isDark ? cat.darkBg : cat.lightBg,
                      borderColor: isDark ? `${cat.accent}55` : "#18181B",
                    }}
                  >
                    <div className="relative h-32">
                      <img
                        src={col.thumbnail}
                        alt={col.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <span
                        className="absolute top-2.5 left-2.5 text-[10px] font-bold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1"
                        style={{ backgroundColor: cat.accent, color: "#18181B" }}
                      >
                        <CatIcon size={10} />
                        {cat.label}
                      </span>
                      <button
                        onClick={(e) => handleDeleteCollection(col.id, e)}
                        className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-black/65 text-white opacity-0 group-hover:opacity-100 hover:bg-[#FF6B6B] transition-all"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <div
                      className="p-3"
                      style={{ color: isDark ? "#FAFAFA" : "#18181B" }}
                    >
                      <h3 className="text-sm font-extrabold truncate">
                        {col.title}
                      </h3>
                      <div className="flex items-center justify-between text-[10px] opacity-80 mt-0.5 font-semibold">
                        <span className="truncate flex items-center gap-0.5">
                          {col.location && <MapPin size={10} />}
                          {col.location || col.event_date}
                        </span>
                        <span className="shrink-0 ml-1">{count} pics</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-3">
          {foodiePhotos.length === 0 ? (
            <div className="glass-card rounded-3xl p-10 text-center">
              <Utensils size={34} className="mx-auto text-[#E8D5B7]/80 mb-2" />
              <p className="text-sm font-semibold text-[#F5EFE6]">No food reviews yet</p>
              <p className="text-xs text-[#A69B8D] mt-1">
                Open any Album and add a photo tagged as Food or Dessert with a dish name
                and star rating.
              </p>
            </div>
          ) : (
            foodiePhotos.map((item) => (
              <div
                key={item.id}
                className="glass-card rounded-2xl p-3.5 flex gap-3.5 items-center"
              >
                <img
                  src={item.image}
                  alt={item.food_name || "Food"}
                  className="w-20 h-20 rounded-xl object-cover shrink-0 border border-white/10"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#F5EFE6] truncate">
                      {item.food_name || item.caption || "Dish"}
                    </h3>
                    {item.rating > 0 && (
                      <span className="shrink-0 text-xs font-bold px-2 py-0.5 rounded-full bg-[#E8D5B7]/20 text-[#E8D5B7] flex items-center gap-1">
                        <Star size={11} fill="currentColor" /> {item.rating}/5
                      </span>
                    )}
                  </div>
                  {item.place_name && (
                    <p className="text-xs text-[#D98A6C] flex items-center gap-1 mt-0.5">
                      <MapPin size={12} /> {item.place_name}
                    </p>
                  )}
                  {item.review && (
                    <p className="text-xs text-[#A69B8D] italic mt-1 line-clamp-2">
                      "{item.review}"
                    </p>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Modal: Create Collection */}
      {showCreateCollection && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-card rounded-3xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto" style={{ backgroundColor: "var(--bg-modal)" }}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold" style={{ color: "var(--text-main)" }}>New Photo Album</h3>
              <button
                onClick={() => setShowCreateCollection(false)}
                className="p-1.5 rounded-xl"
                style={{ backgroundColor: "var(--bg-inset)", color: "var(--text-muted)" }}
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleCreateCollection} className="space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--text-muted)" }}>
                  Who is this album for?
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {OWNER_TABS.map(({ id, label }) => (
                    <button
                      type="button"
                      key={id}
                      onClick={() => setNewCollection({ ...newCollection, owner: id })}
                      className="py-2 px-2 rounded-xl text-xs font-semibold border truncate"
                      style={{
                        backgroundColor: newCollection.owner === id ? "rgba(217,138,108,0.22)" : "var(--bg-input)",
                        borderColor: newCollection.owner === id ? "#D98A6C" : "var(--border-card)",
                        color: "var(--text-main)",
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-muted)" }}>
                  Album Title
                </label>
                <input
                  type="text"
                  required
                  value={newCollection.title}
                  onChange={(e) =>
                    setNewCollection({ ...newCollection, title: e.target.value })
                  }
                  placeholder="e.g., Friday Ramen Date"
                  className="themed-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--text-muted)" }}>
                  Category
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {CATEGORIES.filter((c) => c.id !== "all").map((catItem) => {
                    const CatIcon = catItem.Icon;
                    return (
                    <button
                      type="button"
                      key={catItem.id}
                      onClick={() =>
                        setNewCollection({ ...newCollection, category: catItem.id })
                      }
                      className="px-3 py-2 rounded-xl text-xs font-semibold border text-left flex items-center gap-2"
                      style={{
                        backgroundColor: newCollection.category === catItem.id ? "rgba(217,138,108,0.22)" : "var(--bg-input)",
                        borderColor: newCollection.category === catItem.id ? "#D98A6C" : "var(--border-card)",
                        color: "var(--text-main)",
                      }}
                    >
                      <CatIcon size={13} className="text-[#D98A6C]" />
                      {catItem.label}
                    </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-muted)" }}>
                  Location
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCollection.location}
                    onChange={(e) =>
                      setNewCollection({ ...newCollection, location: e.target.value })
                    }
                    placeholder="Restaurant, park, or city..."
                    className="themed-input flex-1 rounded-xl px-3.5 py-2.5 text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleDetectLocation}
                    disabled={locating}
                    className="px-3 rounded-xl text-[#D98A6C] text-xs font-semibold flex items-center gap-1"
                    style={{ backgroundColor: "var(--bg-inset)" }}
                  >
                    <MapPin size={14} />
                    {locating ? "..." : "GPS"}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-muted)" }}>
                  Date
                </label>
                <input
                  type="date"
                  value={newCollection.event_date}
                  onChange={(e) =>
                    setNewCollection({ ...newCollection, event_date: e.target.value })
                  }
                  className="themed-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#D98A6C] hover:bg-[#E2997D] text-[#14110F] font-bold text-sm"
              >
                Create Album
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Memories;
