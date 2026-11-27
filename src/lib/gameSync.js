import { useEffect, useRef, useState, useCallback } from 'react';
import { supabase } from './supabase';

/**
 * Real-time 2-device game sync using Supabase Realtime Broadcast + Presence.
 * No extra database tables required.
 */
export function useGameChannel(roomCode, gameId, enabled, onRemoteEvent) {
  const [status, setStatus] = useState('idle'); // idle | connecting | connected
  const [peerCount, setPeerCount] = useState(0);
  const channelRef = useRef(null);
  const callbackRef = useRef(onRemoteEvent);

  useEffect(() => {
    callbackRef.current = onRemoteEvent;
  }, [onRemoteEvent]);

  useEffect(() => {
    if (!enabled || !roomCode?.trim()) {
      setStatus('idle');
      setPeerCount(0);
      return;
    }

    const cleanRoom = roomCode.trim().toUpperCase();
    const channelName = `kironji-game:${cleanRoom}:${gameId}`;
    setStatus('connecting');

    const channel = supabase.channel(channelName, {
      config: {
        broadcast: { self: false },
        presence: { key: `p_${Math.random().toString(36).slice(2, 8)}` },
      },
    });

    channel
      .on('broadcast', { event: 'game_event' }, ({ payload }) => {
        if (callbackRef.current && payload) {
          callbackRef.current(payload);
        }
      })
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const total = Object.keys(state).length;
        setPeerCount(Math.max(0, total - 1));
      })
      .subscribe(async (subStatus) => {
        if (subStatus === 'SUBSCRIBED') {
          setStatus('connected');
          await channel.track({ online_at: new Date().toISOString() });
        }
      });

    channelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
      channelRef.current = null;
      setStatus('idle');
      setPeerCount(0);
    };
  }, [roomCode, gameId, enabled]);

  const sendEvent = useCallback((type, data = {}) => {
    if (!channelRef.current) return;
    channelRef.current.send({
      type: 'broadcast',
      event: 'game_event',
      payload: { type, data },
    });
  }, []);

  return { status, peerCount, sendEvent };
}
