import { supabase } from './supabase';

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
      'Kironji Notifications Enabled',
      'You will now receive alerts for snaps, doodles, events, collections, and wishes.',
      '/',
      'kironji-enabled'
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
    tag: tag || `kironji-${Date.now()}`,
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

export function subscribeToCoupleRealtimeNotifications(userId) {
  if (!userId) return () => {};

  const channel = supabase
    .channel(`kironji-alerts-${userId}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'photos' },
      (payload) => {
        if (payload.new?.user_id !== userId) {
          sendCoupleNotification(
            'New Snap Posted',
            payload.new?.caption || 'Your partner just shared a new photo.',
            '/',
            'kironji-photo'
          );
        }
      }
    )
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'memories' },
      (payload) => {
        if (payload.new?.user_id !== userId) {
          sendCoupleNotification(
            'New Gallery Collection',
            payload.new?.title || 'A new album was created.',
            '/memories',
            'kironji-memory'
          );
        }
      }
    )
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'events' },
      (payload) => {
        if (payload.new?.user_id !== userId) {
          sendCoupleNotification(
            'New Date Event Added',
            payload.new?.title || 'A new event was added to your calendar.',
            '/events',
            'kironji-event'
          );
        }
      }
    )
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'wishlist_items' },
      (payload) => {
        if (payload.new?.user_id !== userId) {
          sendCoupleNotification(
            'New WishList Item',
            payload.new?.item_name || 'A new item was added to the WishList.',
            '/wishlist',
            'kironji-wish'
          );
        }
      }
    )
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'messages' },
      (payload) => {
        if (payload.new?.user_id !== userId) {
          sendCoupleNotification(
            'New Couple Message',
            payload.new?.content || 'You have a new message.',
            '/chats',
            'kironji-chat'
          );
        }
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
