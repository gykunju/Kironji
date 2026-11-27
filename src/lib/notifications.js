import { supabase } from './supabase';

let liveChannel = null;

export function getNotificationPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestNotificationPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  const result = await Notification.requestPermission();
  if (result === 'granted') {
    await sendCoupleNotification(
      'KiMi Notifications Enabled',
      'You will now receive alerts for chats, snaps, love pings, doodles, events, gallery & wishes.',
      '/',
      'kimi-enabled'
    );
  }
  return result;
}

export async function sendCoupleNotification(title, body, url = '/', tag = undefined) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const options = {
    body,
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: tag || `kimi-${Date.now()}`,
    vibrate: [120, 60, 120],
    data: { url },
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((_, reject) => setTimeout(() => reject(new Error('sw timeout')), 1200)),
      ]);
      if (reg && reg.showNotification) {
        await reg.showNotification(title, options);
        return;
      }
    }
  } catch {
    // Fall back to window Notification
  }

  try {
    const n = new Notification(title, options);
    n.onclick = () => {
      window.focus();
      if (url && window.location.pathname !== url) {
        window.location.href = url;
      }
    };
  } catch {
    // Ignore if blocked
  }
}

function emitLocalSync(type, payload) {
  window.dispatchEvent(new CustomEvent('kimi-sync', { detail: { type, payload } }));
}

export function broadcastCoupleEvent(type, payload = {}, senderId = null) {
  if (!liveChannel) return;
  liveChannel.send({
    type: 'broadcast',
    event: 'couple_event',
    payload: { type, payload, senderId, ts: Date.now() },
  });
}

export function subscribeToCoupleRealtimeNotifications(userId) {
  if (!userId) return () => {};

  const broadcastCh = supabase
    .channel('kimi-live-events', {
      config: { broadcast: { self: false } },
    })
    .on('broadcast', { event: 'couple_event' }, ({ payload: msg }) => {
      if (!msg || msg.senderId === userId) return;
      const { type, payload } = msg;
      emitLocalSync(type, payload);

      switch (type) {
        case 'chat':
          sendCoupleNotification('New Message', payload?.content || 'Sent you a message', '/chats', 'kimi-chat');
          break;
        case 'snap':
          sendCoupleNotification('New Daily Snap', payload?.caption || 'Posted a new snap', '/', 'kimi-snap');
          break;
        case 'love':
          sendCoupleNotification('Love Ping', payload?.message || 'Your partner is thinking of you!', '/', 'kimi-love');
          break;
        case 'doodle':
          sendCoupleNotification('New Doodle', 'Your partner left a doodle on Home', '/', 'kimi-doodle');
          break;
        case 'event':
          sendCoupleNotification('New Event', payload?.title || 'Added a date event', '/events', 'kimi-event');
          break;
        case 'collection':
          sendCoupleNotification('New Album', payload?.title || 'Created a new gallery album', '/memories', 'kimi-collection');
          break;
        case 'collection_photo':
          sendCoupleNotification('New Gallery Photo', payload?.albumTitle ? `Added to ${payload.albumTitle}` : 'Added a photo to Gallery', '/memories', 'kimi-gallery-photo');
          break;
        case 'wishlist':
          sendCoupleNotification('New WishList Item', payload?.item_name || 'Added a wish', '/wishlist', 'kimi-wish');
          break;
        default:
          break;
      }
    })
    .subscribe();

  liveChannel = broadcastCh;

  // Also subscribe to Postgres changes if Realtime replication is enabled
  const dbChannel = supabase
    .channel(`kimi-db-alerts-${userId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'photos' },
      (payload) => {
        emitLocalSync('photos_db', payload);
        if (payload.eventType === 'INSERT' && payload.new?.user_id !== userId) {
          sendCoupleNotification(
            'New Photo Posted',
            payload.new?.caption || 'Your partner shared a new photo.',
            '/',
            'kimi-photo-db'
          );
        }
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'memories' },
      (payload) => {
        emitLocalSync('memories_db', payload);
        if (payload.eventType === 'INSERT' && payload.new?.user_id !== userId) {
          sendCoupleNotification(
            'New Gallery Album',
            payload.new?.title || 'A new album was created.',
            '/memories',
            'kimi-memory-db'
          );
        }
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'events' },
      (payload) => {
        emitLocalSync('events_db', payload);
        if (payload.eventType === 'INSERT' && payload.new?.user_id !== userId) {
          sendCoupleNotification(
            'New Event Added',
            payload.new?.title || 'A new event was added.',
            '/events',
            'kimi-event-db'
          );
        }
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'wishlist_items' },
      (payload) => {
        emitLocalSync('wishlist_db', payload);
        if (payload.eventType === 'INSERT' && payload.new?.user_id !== userId) {
          sendCoupleNotification(
            'New WishList Item',
            payload.new?.item_name || 'Added to WishList.',
            '/wishlist',
            'kimi-wish-db'
          );
        }
      }
    )
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'messages' },
      (payload) => {
        emitLocalSync('messages_db', payload);
        if (payload.new?.user_id !== userId) {
          sendCoupleNotification(
            'New Couple Message',
            payload.new?.content || 'You have a new message.',
            '/chats',
            'kimi-chat-db'
          );
        }
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(broadcastCh);
    supabase.removeChannel(dbChannel);
    if (liveChannel === broadcastCh) liveChannel = null;
  };
}
