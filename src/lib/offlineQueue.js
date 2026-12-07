import { useEffect, useState } from "react";
import { get, set } from "idb-keyval";
import { supabase } from "./supabase";
import { broadcastCoupleEvent } from "./notifications";

const OUTBOX_KEY = "kimi_offline_outbox_v1";
let flushing = false;

function notifyOutboxChange(count, isSyncing = false) {
  window.dispatchEvent(
    new CustomEvent("kimi-outbox-change", {
      detail: { count, syncing: isSyncing },
    })
  );
}

export async function getOutbox() {
  try {
    return (await get(OUTBOX_KEY)) || [];
  } catch {
    return [];
  }
}

export async function getOutboxCount() {
  const list = await getOutbox();
  return list.length;
}

export async function enqueueOfflineWrite(item) {
  const list = await getOutbox();
  const entry = {
    id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
    ...item,
  };
  const next = [...list, entry];
  try {
    await set(OUTBOX_KEY, next);
  } catch {
    // ignore storage errors
  }
  notifyOutboxChange(next.length, false);
  return entry;
}

function isNetworkFailure(err) {
  if (!navigator.onLine) return true;
  const msg = String(err?.message || err || "").toLowerCase();
  return (
    msg.includes("fetch") ||
    msg.includes("network") ||
    msg.includes("timeout") ||
    msg.includes("failed") ||
    msg.includes("offline")
  );
}

async function executeQueuedOp(item) {
  const { table, op = "insert", payload, matchId } = item;
  if (op === "insert") {
    return supabase.from(table).insert(Array.isArray(payload) ? payload : [payload]);
  }
  if (op === "upsert") {
    return supabase.from(table).upsert(payload);
  }
  if (op === "update" && matchId) {
    return supabase.from(table).update(payload).eq("id", matchId);
  }
  if (op === "delete" && matchId) {
    return supabase.from(table).delete().eq("id", matchId);
  }
  return { error: null };
}

export async function flushOfflineQueue() {
  if (flushing || !navigator.onLine) return 0;
  flushing = true;
  let syncedCount = 0;

  try {
    const list = await getOutbox();
    if (list.length === 0) return 0;

    notifyOutboxChange(list.length, true);
    const remaining = [];
    let stopOnNetworkError = false;

    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      if (stopOnNetworkError) {
        remaining.push(item);
        continue;
      }

      try {
        const res = await Promise.race([
          executeQueuedOp(item),
          new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 5000)),
        ]);

        if (res?.error && isNetworkFailure(res.error)) {
          remaining.push(item);
          stopOnNetworkError = true;
          continue;
        }

        syncedCount += 1;
        if (item.broadcastType) {
          broadcastCoupleEvent(
            item.broadcastType,
            item.broadcastPayload || item.payload,
            item.userId
          );
        }
      } catch (err) {
        if (isNetworkFailure(err)) {
          remaining.push(item);
          stopOnNetworkError = true;
        }
        // Non-network error: drop malformed item so it doesn't block the queue
      }
    }

    await set(OUTBOX_KEY, remaining);
    notifyOutboxChange(remaining.length, false);

    if (syncedCount > 0) {
      window.dispatchEvent(new CustomEvent("kimi-sync", { detail: { type: "outbox_flushed" } }));
    }
    return syncedCount;
  } finally {
    flushing = false;
  }
}

/**
 * Execute a Supabase write immediately when online, or queue it in IndexedDB
 * when offline or on network failure so it auto-syncs once connectivity returns.
 */
export async function queueableSupabaseWrite({
  table,
  op = "insert",
  payload,
  matchId,
  broadcastType,
  broadcastPayload,
  userId,
}) {
  if (!navigator.onLine) {
    await enqueueOfflineWrite({
      table,
      op,
      payload,
      matchId,
      broadcastType,
      broadcastPayload,
      userId,
    });
    return { queued: true, data: null };
  }

  try {
    let query;
    if (op === "insert") {
      query = supabase
        .from(table)
        .insert(Array.isArray(payload) ? payload : [payload])
        .select()
        .single();
    } else if (op === "upsert") {
      query = supabase.from(table).upsert(payload);
    } else if (op === "update" && matchId) {
      query = supabase.from(table).update(payload).eq("id", matchId);
    } else if (op === "delete" && matchId) {
      query = supabase.from(table).delete().eq("id", matchId);
    }

    const res = await Promise.race([
      query,
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 4000)),
    ]);

    if (res?.error && isNetworkFailure(res.error)) {
      await enqueueOfflineWrite({
        table,
        op,
        payload,
        matchId,
        broadcastType,
        broadcastPayload,
        userId,
      });
      return { queued: true, data: null };
    }

    return { queued: false, data: res?.data || null, error: res?.error || null };
  } catch (err) {
    if (isNetworkFailure(err)) {
      await enqueueOfflineWrite({
        table,
        op,
        payload,
        matchId,
        broadcastType,
        broadcastPayload,
        userId,
      });
      return { queued: true, data: null };
    }
    return { queued: false, data: null, error: err };
  }
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    getOutboxCount().then(setPendingCount);
    if (navigator.onLine) {
      flushOfflineQueue();
    }

    const onOnline = () => {
      setIsOnline(true);
      flushOfflineQueue();
    };
    const onOffline = () => setIsOnline(false);
    const onOutbox = (e) => {
      if (typeof e.detail?.count === "number") setPendingCount(e.detail.count);
      if (typeof e.detail?.syncing === "boolean") setSyncing(e.detail.syncing);
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("kimi-outbox-change", onOutbox);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("kimi-outbox-change", onOutbox);
    };
  }, []);

  return { isOnline, pendingCount, syncing };
}
