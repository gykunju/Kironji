import { Calendar } from "../components/ui/calendar";
import { useState, useEffect } from "react";
import { useAuth } from "../contexts/AuthContext";
import { supabase } from "../lib/supabase";
import {
  Plus,
  Trash2,
  Calendar as CalendarIcon,
  X,
  MapPin,
  Clock,
  Bell,
  Pin,
  Heart,
  Utensils,
  Plane,
  Gift,
  Sparkles,
} from "lucide-react";
import { withTimeout, safeSupabaseWrite } from "../lib/coupleStore";
import { broadcastCoupleEvent } from "../lib/notifications";
import { queueableSupabaseWrite } from "../lib/offlineQueue";
import BucketListMap from "../components/BucketListMap";
import "react-day-picker/style.css";

const LOCAL_EVENTS_KEY = "kironji_local_events_v1";

const EVENT_CATEGORIES = [
  { id: "date", label: "Date Night", Icon: Heart },
  { id: "dinner", label: "Dinner", Icon: Utensils },
  { id: "trip", label: "Trip", Icon: Plane },
  { id: "anniversary", label: "Anniversary", Icon: Sparkles },
  { id: "birthday", label: "Birthday", Icon: Gift },
  { id: "reminder", label: "Reminder", Icon: Bell },
];

const REMINDER_OPTIONS = [
  "None",
  "At event time",
  "1 hour before",
  "1 day before",
  "1 week before",
];

function Events() {
  const { user } = useAuth();
  const [date, setDate] = useState(new Date());
  const [viewTab, setViewTab] = useState("calendar"); // 'calendar' | 'upcoming'
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [newEvent, setNewEvent] = useState({
    title: "",
    description: "",
    category: "date",
    time: "19:00",
    location: "",
    reminder: "1 day before",
    pinToHome: true,
    color: "bg-[#D98A6C]",
  });

  useEffect(() => {
    if (!user) return;
    fetchEvents();
    const onSync = (e) => {
      const t = e.detail?.type;
      if (t === "event" || t === "events_db") {
        fetchEvents();
      }
    };
    window.addEventListener("kimi-sync", onSync);
    return () => window.removeEventListener("kimi-sync", onSync);
  }, [user]);

  const fetchEvents = async () => {
    const localRaw = localStorage.getItem(`${LOCAL_EVENTS_KEY}_${user.id}`);
    const localEvents = localRaw
      ? JSON.parse(localRaw).map((e) => ({ ...e, date: new Date(e.date) }))
      : [];
    setEvents(localEvents);
    setLoading(false);

    try {
      const { data, error } = await withTimeout(
        supabase
          .from("events")
          .select("*")
          .order("event_date", { ascending: true }),
        2500
      );

      if (error || !data) return;

      const formattedEvents = data.map((event) => ({
        id: event.id,
        date: new Date(event.event_date),
        title: event.title,
        description: event.description,
        color: event.color || "bg-[#D98A6C]",
      }));
      localEvents.forEach((le) => {
        const idx = formattedEvents.findIndex((re) => re.id === le.id);
        if (idx >= 0) formattedEvents[idx] = { ...formattedEvents[idx], ...le };
        else formattedEvents.push(le);
      });
      setEvents(formattedEvents);
    } catch {
      // Keep instant localEvents
    }
  };

  const handleCreateEvent = (e) => {
    e.preventDefault();
    if (!newEvent.title.trim() || !date) return;

    const formattedEvent = {
      id: `evt_${Date.now()}`,
      date: new Date(date),
      title: newEvent.title.trim(),
      description: newEvent.description.trim(),
      category: newEvent.category,
      time: newEvent.time,
      location: newEvent.location.trim(),
      reminder: newEvent.reminder,
      pinToHome: newEvent.pinToHome,
      color: newEvent.color,
    };

    const next = [...events, formattedEvent];
    setEvents(next);
    localStorage.setItem(`${LOCAL_EVENTS_KEY}_${user.id}`, JSON.stringify(next));
    setNewEvent({
      title: "",
      description: "",
      category: "date",
      time: "19:00",
      location: "",
      reminder: "1 day before",
      pinToHome: true,
      color: "bg-[#D98A6C]",
    });
    setShowCreateModal(false);
    broadcastCoupleEvent(
      "event",
      {
        title: formattedEvent.title,
        dateLabel: date.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      },
      user.id
    );

    queueableSupabaseWrite({
      table: "events",
      op: "insert",
      payload: {
        user_id: user.id,
        title: formattedEvent.title,
        description: formattedEvent.description,
        event_date: date.toISOString().split("T")[0],
        color: formattedEvent.color,
      },
      broadcastType: "event",
      broadcastPayload: {
        title: formattedEvent.title,
        dateLabel: date.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      },
      userId: user.id,
    });
  };

  const handleDeleteEvent = (eventId) => {
    if (!confirm("Delete this event?")) return;
    const next = events.filter((e) => e.id !== eventId);
    setEvents(next);
    localStorage.setItem(`${LOCAL_EVENTS_KEY}_${user.id}`, JSON.stringify(next));
    safeSupabaseWrite("events", () =>
      supabase.from("events").delete().eq("id", eventId)
    );
  };

  const togglePinToHome = (eventId) => {
    const next = events.map((e) =>
      e.id === eventId ? { ...e, pinToHome: !e.pinToHome } : e
    );
    setEvents(next);
    localStorage.setItem(`${LOCAL_EVENTS_KEY}_${user.id}`, JSON.stringify(next));
  };

  const selectedDateEvents = date
    ? events.filter((event) => event.date.toDateString() === date.toDateString())
    : [];

  const upcomingEvents = [...events]
    .filter((e) => e.date >= new Date(new Date().toDateString()))
    .sort((a, b) => a.date - b.date);

  const renderEventCard = (event) => {
    const cat = EVENT_CATEGORIES.find((c) => c.id === event.category);
    const CatIcon = cat?.Icon || CalendarIcon;
    const daysUntil = Math.max(
      0,
      Math.ceil((event.date - new Date(new Date().toDateString())) / 86400000)
    );

    return (
      <div
        key={event.id}
        className="glass-card rounded-2xl p-4 flex items-start justify-between gap-3"
      >
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#D98A6C]/15 border border-[#D98A6C]/25 flex items-center justify-center text-[#D98A6C] shrink-0 mt-0.5">
            <CatIcon size={16} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-[#F5EFE6] font-bold text-sm">{event.title}</h3>
              {cat && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.06] text-[#D3C9BC]">
                  {cat.label}
                </span>
              )}
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#D98A6C]/15 text-[#D98A6C] font-semibold">
                {daysUntil === 0 ? "Today" : `In ${daysUntil}d`}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-[#A69B8D] mt-1.5">
              <span className="flex items-center gap-1">
                <CalendarIcon size={12} />
                {event.date.toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                })}
              </span>
              {event.time && (
                <span className="flex items-center gap-1">
                  <Clock size={12} />
                  {event.time}
                </span>
              )}
              {event.location && (
                <span className="flex items-center gap-1 text-[#E8D5B7]">
                  <MapPin size={12} className="text-[#D98A6C]" />
                  {event.location}
                </span>
              )}
              {event.reminder && event.reminder !== "None" && (
                <span className="flex items-center gap-1">
                  <Bell size={11} />
                  {event.reminder}
                </span>
              )}
            </div>

            {event.description && (
              <p className="text-[#D3C9BC] text-xs mt-2 leading-relaxed">
                {event.description}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-1 shrink-0">
          <button
            onClick={() => togglePinToHome(event.id)}
            title={event.pinToHome ? "Pinned to Home" : "Pin countdown to Home"}
            className={`p-1.5 rounded-lg transition-colors ${
              event.pinToHome
                ? "text-[#D98A6C] bg-[#D98A6C]/15"
                : "text-[#84796C] hover:text-[#E8D5B7]"
            }`}
          >
            <Pin size={15} />
          </button>
          <button
            onClick={() => handleDeleteEvent(event.id)}
            className="text-[#84796C] hover:text-[#D98A6C] transition-colors p-1.5"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen gap-5 px-4 sm:px-5 pt-6 pb-32 flex flex-col">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold" style={{ color: "var(--text-main)" }}>Date Calendar</h1>
          <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
            Plans, reminders & pinned countdowns
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="shrink-0 whitespace-nowrap px-4 py-2.5 rounded-full bg-[#D98A6C] hover:bg-[#E2997D] text-[#14110F] text-xs font-bold flex items-center gap-1.5"
        >
          <Plus size={16} />
          Add Event
        </button>
      </div>

      {/* View Switcher */}
      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl glass-card">
        <button
          onClick={() => setViewTab("calendar")}
          className={`py-2 px-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all whitespace-nowrap truncate ${
            viewTab === "calendar"
              ? "bg-[#D98A6C] text-[#14110F]"
              : "text-[#A69B8D] hover:text-white"
          }`}
        >
          Calendar
        </button>
        <button
          onClick={() => setViewTab("upcoming")}
          className={`py-2 px-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all whitespace-nowrap truncate ${
            viewTab === "upcoming"
              ? "bg-[#D98A6C] text-[#14110F]"
              : "text-[#A69B8D] hover:text-white"
          }`}
        >
          Upcoming ({upcomingEvents.length})
        </button>
        <button
          onClick={() => setViewTab("bucket")}
          className={`py-2 px-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all whitespace-nowrap truncate ${
            viewTab === "bucket"
              ? "bg-[#D98A6C] text-[#14110F]"
              : "text-[#A69B8D] hover:text-white"
          }`}
        >
          Bucket Map
        </button>
      </div>

      {loading ? (
        <div className="text-center py-12">
          <div className="inline-block animate-spin rounded-full h-9 w-9 border-2 border-[#D98A6C] border-t-transparent"></div>
        </div>
      ) : viewTab === "bucket" ? (
        <BucketListMap userId={user?.id} />
      ) : viewTab === "calendar" ? (
        <>
          <div className="glass-card rounded-3xl p-2.5 sm:p-4 flex justify-center overflow-x-auto">
            <Calendar
              mode="single"
              selected={date}
              onSelect={setDate}
              className="text-[#F5EFE6] rounded-xl"
            />
          </div>

          {date && (
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-[#E8D5B7] px-1">
                {date.toLocaleDateString("en-US", {
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                })}
              </h2>
              {selectedDateEvents.length > 0 ? (
                <div className="flex flex-col gap-3">
                  {selectedDateEvents.map(renderEventCard)}
                </div>
              ) : (
                <div className="text-center py-10 glass-card rounded-3xl">
                  <CalendarIcon className="mx-auto mb-2 text-[#D98A6C]/60" size={32} />
                  <p className="text-sm font-semibold text-[#F5EFE6]">
                    Nothing scheduled for this day
                  </p>
                  <p className="text-xs text-[#A69B8D] mt-1">
                    Tap "Add Event" to plan a date or set a reminder.
                  </p>
                </div>
              )}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-3">
          {upcomingEvents.length === 0 ? (
            <div className="text-center py-12 glass-card rounded-3xl">
              <CalendarIcon className="mx-auto mb-2 text-[#D98A6C]/60" size={32} />
              <p className="text-sm font-semibold text-[#F5EFE6]">No upcoming events</p>
              <p className="text-xs text-[#A69B8D] mt-1">
                Create an event and pin it to see a countdown on Home.
              </p>
            </div>
          ) : (
            upcomingEvents.map(renderEventCard)
          )}
        </div>
      )}

      {showCreateModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="glass-card bg-[#1B1613] rounded-3xl p-6 w-full max-w-md border border-white/10 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-[#F5EFE6]">Plan Event</h2>
              <button
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-xl bg-white/5 text-[#A69B8D] hover:text-white"
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleCreateEvent} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#D3C9BC] mb-1">
                  Event Title
                </label>
                <input
                  type="text"
                  value={newEvent.title}
                  onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
                  className="themed-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                  placeholder="e.g., Sunset Picnic at Karura"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--text-muted)" }}>
                  Category
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {EVENT_CATEGORIES.map((catItem) => {
                    const CatIcon = catItem.Icon;
                    return (
                    <button
                      type="button"
                      key={catItem.id}
                      onClick={() => setNewEvent({ ...newEvent, category: catItem.id })}
                      className="py-2 px-2 rounded-xl text-[11px] font-semibold border flex items-center justify-center gap-1.5"
                      style={{
                        backgroundColor: newEvent.category === catItem.id ? "rgba(217,138,108,0.22)" : "var(--bg-input)",
                        borderColor: newEvent.category === catItem.id ? "#D98A6C" : "var(--border-card)",
                        color: "var(--text-main)",
                      }}
                    >
                      <CatIcon size={12} className="text-[#D98A6C]" />
                      {catItem.label}
                    </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-muted)" }}>
                    Date
                  </label>
                  <input
                    type="date"
                    value={date ? date.toISOString().split("T")[0] : ""}
                    onChange={(e) => e.target.value && setDate(new Date(e.target.value))}
                    className="themed-input w-full rounded-xl px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-muted)" }}>
                    Time
                  </label>
                  <input
                    type="time"
                    value={newEvent.time}
                    onChange={(e) => setNewEvent({ ...newEvent, time: e.target.value })}
                    className="themed-input w-full rounded-xl px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-muted)" }}>
                  Location / Venue
                </label>
                <input
                  type="text"
                  value={newEvent.location}
                  onChange={(e) => setNewEvent({ ...newEvent, location: e.target.value })}
                  className="themed-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                  placeholder="Restaurant, park, or address..."
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-muted)" }}>
                  Reminder
                </label>
                <select
                  value={newEvent.reminder}
                  onChange={(e) => setNewEvent({ ...newEvent, reminder: e.target.value })}
                  className="themed-input w-full rounded-xl px-3.5 py-2.5 text-xs"
                >
                  {REMINDER_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-muted)" }}>
                  Notes & Details
                </label>
                <textarea
                  value={newEvent.description}
                  onChange={(e) =>
                    setNewEvent({ ...newEvent, description: e.target.value })
                  }
                  className="themed-input w-full rounded-xl px-3.5 py-2.5 text-sm resize-none"
                  placeholder="Dress code, reservation info, ideas..."
                  rows="2"
                />
              </div>

              <label className="flex items-center justify-between p-3 rounded-xl border cursor-pointer" style={{ backgroundColor: "var(--bg-input)", borderColor: "var(--border-card)" }}>
                <span className="text-xs font-semibold flex items-center gap-2" style={{ color: "var(--text-main)" }}>
                  <Pin size={14} className="text-[#D98A6C]" />
                  Pin Countdown to Home Screen
                </span>
                <input
                  type="checkbox"
                  checked={newEvent.pinToHome}
                  onChange={(e) =>
                    setNewEvent({ ...newEvent, pinToHome: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#D98A6C]"
                />
              </label>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#D98A6C] hover:bg-[#E2997D] text-[#14110F] font-bold text-sm"
              >
                Save Event
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Events;
