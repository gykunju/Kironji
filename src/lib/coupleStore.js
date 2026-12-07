import { supabase } from './supabase';

const SETTINGS_KEY = 'kironji_couple_settings_v1';
const STATUS_KEY = 'kironji_couple_status_v1';
const MISSING_TABLES_KEY = 'kironji_missing_tables_v1';

export function withTimeout(promise, ms = 2500) {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Request timed out')), ms)
    ),
  ]);
}

function isTableMissing(tableName) {
  try {
    const raw = sessionStorage.getItem(MISSING_TABLES_KEY);
    if (!raw) return false;
    return JSON.parse(raw).includes(tableName);
  } catch {
    return false;
  }
}

function markTableMissing(tableName) {
  try {
    const raw = sessionStorage.getItem(MISSING_TABLES_KEY);
    const list = raw ? JSON.parse(raw) : [];
    if (!list.includes(tableName)) {
      list.push(tableName);
      sessionStorage.setItem(MISSING_TABLES_KEY, JSON.stringify(list));
    }
  } catch {
    // ignore
  }
}

export async function safeSupabaseWrite(tableName, operation) {
  if (isTableMissing(tableName) || !navigator.onLine) return;
  try {
    const res = await withTimeout(operation(), 3000);
    if (res?.error && (res.error.code === 'PGRST205' || res.status === 404)) {
      markTableMissing(tableName);
    }
  } catch {
    // Do not mark missing on network/offline timeouts
  }
}

export const DEFAULT_COUPLE_SETTINGS = {
  partnerName: 'My Love',
  relationshipStart: '2024-02-14',
  anniversaryDate: '2024-02-14',
  partnerCode: '',
  pairedCode: '',
  widgets: {
    loveTimer: true,
    partnerPulse: true,
    dailySnap: true,
    quickNudge: true,
  },
};

export const MOOD_OPTIONS = [
  { id: 'missing_you', label: 'Missing You', icon: 'Heart', color: 'text-[#E8D5B7] bg-[#D98A6C]/15 border-[#D98A6C]/30' },
  { id: 'happy', label: 'Cozy & Happy', icon: 'Sparkles', color: 'text-[#E8D5B7] bg-[#E8D5B7]/10 border-[#E8D5B7]/25' },
  { id: 'working', label: 'Focused', icon: 'Laptop', color: 'text-[#C8BFB3] bg-white/[0.06] border-white/10' },
  { id: 'hungry', label: 'Craving Food', icon: 'Utensils', color: 'text-[#E6B89C] bg-[#D98A6C]/15 border-[#D98A6C]/25' },
  { id: 'omw', label: 'On My Way', icon: 'Car', color: 'text-[#A9C2A4] bg-[#8FA88B]/15 border-[#8FA88B]/30' },
  { id: 'sleepy', label: 'Resting', icon: 'Moon', color: 'text-[#C8BFB3] bg-white/[0.06] border-white/10' },
  { id: 'gaming', label: 'Playing', icon: 'Gamepad2', color: 'text-[#E8D5B7] bg-[#D98A6C]/15 border-[#D98A6C]/25' },
];

export function getCoupleSettings(userId) {
  try {
    const raw = localStorage.getItem(`${SETTINGS_KEY}_${userId || 'guest'}`);
    if (!raw) return DEFAULT_COUPLE_SETTINGS;
    return { ...DEFAULT_COUPLE_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_COUPLE_SETTINGS;
  }
}

export function saveCoupleSettings(userId, settings) {
  const merged = { ...DEFAULT_COUPLE_SETTINGS, ...settings };
  localStorage.setItem(`${SETTINGS_KEY}_${userId || 'guest'}`, JSON.stringify(merged));

  if (userId) {
    saveSharedKV(
      'couple_dates',
      {
        relationshipStart: merged.relationshipStart,
        anniversaryDate: merged.anniversaryDate,
      },
      userId
    );
    safeSupabaseWrite('couple_settings', () =>
      supabase.from('couple_settings').upsert({
        user_id: userId,
        partner_name: merged.partnerName,
        relationship_start: merged.relationshipStart,
        anniversary_date: merged.anniversaryDate,
        partner_code: merged.partnerCode,
        widgets: merged.widgets,
        updated_at: new Date().toISOString(),
      })
    );
  }
  return merged;
}

export function getLocalStatus(userId) {
  try {
    const raw = localStorage.getItem(`${STATUS_KEY}_${userId || 'guest'}`);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return {
    myStatus: {
      mood: 'happy',
      note: 'Thinking of you',
      battery: 86,
      charging: false,
      locationName: 'Tap Sync GPS or edit',
      lat: null,
      lng: null,
      socialBattery: 80,
      updatedAt: new Date().toISOString(),
    },
    partnerStatus: {
      mood: 'missing_you',
      note: 'Counting down until we hang out',
      battery: 74,
      charging: true,
      locationName: 'Nearby',
      lat: null,
      lng: null,
      socialBattery: 65,
      updatedAt: new Date(Date.now() - 4 * 60 * 1000).toISOString(),
    },
    lastNudge: null,
  };
}

export function saveMyStatus(userId, myStatus, fullState) {
  const nextState = {
    ...fullState,
    myStatus: { ...myStatus, updatedAt: new Date().toISOString() },
  };
  localStorage.setItem(`${STATUS_KEY}_${userId || 'guest'}`, JSON.stringify(nextState));

  if (userId) {
    safeSupabaseWrite('couple_status', () =>
      supabase.from('couple_status').upsert({
        user_id: userId,
        mood: myStatus.mood,
        note: myStatus.note,
        battery: myStatus.battery,
        charging: myStatus.charging,
        location_name: myStatus.locationName,
        lat: myStatus.lat,
        lng: myStatus.lng,
        social_battery: myStatus.socialBattery,
        updated_at: new Date().toISOString(),
      })
    );
  }
  return nextState;
}

export async function readDeviceBattery() {
  try {
    if (typeof navigator !== 'undefined' && 'getBattery' in navigator) {
      const battery = await navigator.getBattery();
      if (typeof battery?.level === 'number' && Number.isFinite(battery.level)) {
        return {
          supported: true,
          level: Math.round(battery.level * 100),
          charging: Boolean(battery.charging),
        };
      }
    }
  } catch {
    // ignore
  }
  return { supported: false, level: null, charging: false };
}

export function readCurrentPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation not supported by this browser.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        let locationName = `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 3500);
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=16&addressdetails=1`,
            { signal: controller.signal }
          );
          clearTimeout(timer);
          if (res.ok) {
            const json = await res.json();
            const addr = json.address || {};
            const area =
              addr.neighbourhood ||
              addr.suburb ||
              addr.quarter ||
              addr.road ||
              addr.village ||
              addr.town;
            const city = addr.city || addr.town || addr.county || addr.state;
            if (area && city && area !== city) {
              locationName = `${area}, ${city}`;
            } else if (area || city) {
              locationName = area || city;
            }
          }
        } catch {
          // Keep coordinate string if reverse geocode times out
        }
        resolve({ lat: latitude, lng: longitude, locationName });
      },
      (err) => {
        const msg =
          err.code === 1
            ? 'Location permission denied. Enable it in browser settings or type your location in Update Mine.'
            : 'Accurate GPS unavailable right now. You can type your exact spot in Update Mine.';
        reject(new Error(msg));
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
    );
  });
}

export function calculateDistanceKm(lat1, lng1, lat2, lng2) {
  if (lat1 == null || lng1 == null || lat2 == null || lng2 == null) return null;
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function computeRelationshipTimers(startDateStr, anniversaryDateStr) {
  const now = new Date();
  const start = new Date(startDateStr || '2024-02-14');
  const validStart = isNaN(start.getTime()) ? new Date('2024-02-14') : start;

  const diffMs = Math.max(0, now - validStart);
  const totalSeconds = Math.floor(diffMs / 1000);
  const totalDays = Math.floor(totalSeconds / 86400);

  let years = now.getFullYear() - validStart.getFullYear();
  let months = now.getMonth() - validStart.getMonth();
  let days = now.getDate() - validStart.getDate();

  if (days < 0) {
    months -= 1;
    const prevMonth = new Date(now.getFullYear(), now.getMonth(), 0);
    days += prevMonth.getDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  years = Math.max(0, years);

  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const annivBase = new Date(anniversaryDateStr || startDateStr || '2024-02-14');
  const nextAnniv = new Date(
    now.getFullYear(),
    annivBase.getMonth(),
    annivBase.getDate(),
    0,
    0,
    0
  );
  if (nextAnniv <= now) {
    nextAnniv.setFullYear(nextAnniv.getFullYear() + 1);
  }
  const prevAnniv = new Date(nextAnniv);
  prevAnniv.setFullYear(nextAnniv.getFullYear() - 1);

  const msToAnniv = Math.max(0, nextAnniv - now);
  const annivDays = Math.floor(msToAnniv / (1000 * 60 * 60 * 24));
  const annivHours = Math.floor((msToAnniv % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const annivMinutes = Math.floor((msToAnniv % (1000 * 60 * 60)) / (1000 * 60));
  const yearProgress = Math.min(
    100,
    Math.max(0, ((now - prevAnniv) / (nextAnniv - prevAnniv)) * 100)
  );

  return {
    totalDays,
    years,
    months,
    days,
    hours,
    minutes,
    seconds,
    annivDays,
    annivHours,
    annivMinutes,
    yearProgress: Math.round(yearProgress),
    nextAnnivDate: nextAnniv,
  };
}

export function compressImageFile(file, maxWidth = 720, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, maxWidth / img.width);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function formatTimeAgo(isoString) {
  if (!isoString) return 'Just now';
  const diff = Math.max(0, Math.floor((Date.now() - new Date(isoString).getTime()) / 1000));
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

const XP_KEY = 'kironji_couple_xp_v1';

export function getCoupleXP(userId) {
  try {
    const raw = localStorage.getItem(`${XP_KEY}_${userId || 'guest'}`);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return { xp: 120, streak: 1, lastActiveDate: new Date().toDateString() };
}

export function awardCoupleXP(userId, amount = 15) {
  const current = getCoupleXP(userId);
  const today = new Date().toDateString();
  const yesterday = new Date(Date.now() - 86400000).toDateString();

  let nextStreak = current.streak || 1;
  if (current.lastActiveDate !== today) {
    nextStreak = current.lastActiveDate === yesterday ? nextStreak + 1 : 1;
  }

  const updated = {
    xp: (current.xp || 0) + amount,
    streak: nextStreak,
    lastActiveDate: today,
  };
  localStorage.setItem(`${XP_KEY}_${userId || 'guest'}`, JSON.stringify(updated));
  return updated;
}

export async function saveImageToDevice(imageUrl, filename = 'kironji-photo.jpg') {
  try {
    const res = await fetch(imageUrl);
    const blob = await res.blob();
    const file = new File([blob], filename, { type: blob.type || 'image/jpeg' });

    if (
      typeof navigator !== 'undefined' &&
      navigator.canShare &&
      navigator.canShare({ files: [file] })
    ) {
      await navigator.share({ files: [file], title: 'Kironji Photo' });
      return;
    }

    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
  } catch {
    // Fallback direct link
    const a = document.createElement('a');
    a.href = imageUrl;
    a.download = filename;
    a.target = '_blank';
    a.click();
  }
}

export async function loadSharedKV(key) {
  if (isTableMissing('couple_shared')) return null;
  try {
    const { data, error, status } = await withTimeout(
      supabase.from('couple_shared').select('value').eq('key', key).single(),
      2500
    );
    if (error && (error.code === 'PGRST205' || status === 404)) {
      markTableMissing('couple_shared');
      return null;
    }
    return data?.value ?? null;
  } catch {
    return null;
  }
}

export function saveSharedKV(key, value, userId) {
  safeSupabaseWrite('couple_shared', () =>
    supabase.from('couple_shared').upsert({
      key,
      value,
      updated_by: userId || null,
      updated_at: new Date().toISOString(),
    })
  );
}
