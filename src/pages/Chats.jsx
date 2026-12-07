import { useState, useRef, useEffect } from "react";
import { useAuth } from "../contexts/AuthContext";
import { supabase } from "../lib/supabase";
import { withTimeout } from "../lib/coupleStore";
import { broadcastCoupleEvent } from "../lib/notifications";
import { queueableSupabaseWrite } from "../lib/offlineQueue";
import { IoSend, IoChatbubbles } from "react-icons/io5";

const LOCAL_CHAT_KEY = "kironji_local_chat_messages_v1";

function Chats() {
  const { user, profile } = useAuth();
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);
  const [chatRoom, setChatRoom] = useState({ id: "local-couple-room", name: "Couple Chat" });
  const [isLocalMode, setIsLocalMode] = useState(true);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (!user) return;
    // Load local messages immediately (0ms)
    try {
      const saved = JSON.parse(
        localStorage.getItem(`${LOCAL_CHAT_KEY}_${user.id}`) || "[]"
      );
      setMessages(saved);
    } catch {
      setMessages([]);
    }
    // Attempt cloud chat room sync in background with 2.5s timeout
    initializeChatRoom();

    const handleLiveChat = (e) => {
      const { type, payload } = e.detail || {};
      if (type === "chat" && payload?.id) {
        setMessages((prev) =>
          prev.some((m) => m.id === payload.id) ? prev : [...prev, payload]
        );
      } else if (type === "messages_db" && payload?.new) {
        fetchMessageWithProfile(payload.new);
      }
    };
    window.addEventListener("kimi-sync", handleLiveChat);
    return () => window.removeEventListener("kimi-sync", handleLiveChat);
  }, [user]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (!chatRoom || isLocalMode) return;

    const channel = supabase
      .channel(`room:${chatRoom.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `room_id=eq.${chatRoom.id}`,
        },
        (payload) => {
          fetchMessageWithProfile(payload.new);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [chatRoom, isLocalMode]);

  const fetchMessageWithProfile = async (msg) => {
    try {
      const { data: profileData } = await withTimeout(
        supabase
          .from("profiles")
          .select("username, full_name")
          .eq("id", msg.user_id)
          .single(),
        2500
      );

      const formattedMessage = {
        id: msg.id,
        content: msg.content,
        created_at: msg.created_at,
        user_id: msg.user_id,
        username: profileData?.username || "Partner",
      };

      setMessages((prev) => {
        if (prev.some((m) => m.id === formattedMessage.id)) return prev;
        return [...prev, formattedMessage];
      });
    } catch {
      // ignore
    }
  };

  const initializeChatRoom = async () => {
    try {
      // Join the single shared couple chat room
      const { data: rooms, error: fetchErr } = await withTimeout(
        supabase
          .from("chat_rooms")
          .select("*")
          .order("created_at", { ascending: true })
          .limit(1),
        2500
      );

      if (fetchErr) throw fetchErr;

      let room = rooms?.[0];
      if (!room) {
        const { data: newRoom, error: roomError } = await withTimeout(
          supabase
            .from("chat_rooms")
            .insert([{ name: "KiMi Couple Chat" }])
            .select()
            .single(),
          2500
        );
        if (roomError) throw roomError;
        room = newRoom;
      }

      setChatRoom(room);
      setIsLocalMode(false);
      const roomId = room.id;

      const { data: msgData, error: msgErr } = await withTimeout(
        supabase
          .from("messages")
          .select(`*, profiles:user_id (username, full_name)`)
          .eq("room_id", roomId)
          .order("created_at", { ascending: true }),
        2500
      );

      if (!msgErr && msgData) {
        setMessages(
          msgData.map((msg) => ({
            id: msg.id,
            content: msg.content,
            created_at: msg.created_at,
            user_id: msg.user_id,
            username: msg.profiles?.username || "Partner",
          }))
        );
      }
    } catch {
      setIsLocalMode(true);
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!message.trim()) return;

    const messageContent = message.trim();
    setMessage("");

    const localMsg = {
      id: `msg_${Date.now()}`,
      content: messageContent,
      created_at: new Date().toISOString(),
      user_id: user.id,
      username: profile?.username || "You",
    };

    const next = [...messages, localMsg];
    setMessages(next);
    localStorage.setItem(`${LOCAL_CHAT_KEY}_${user.id}`, JSON.stringify(next));
    broadcastCoupleEvent("chat", localMsg, user.id);

    if (!isLocalMode && chatRoom?.id) {
      queueableSupabaseWrite({
        table: "messages",
        op: "insert",
        payload: {
          room_id: chatRoom.id,
          user_id: user.id,
          content: messageContent,
        },
        broadcastType: "chat",
        broadcastPayload: localMsg,
        userId: user.id,
      });
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <div className="sticky top-0 z-10 glass-card rounded-b-2xl py-4 px-5 flex items-center justify-between" style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 16px)" }}>
        <div>
          <h1 className="text-xl font-semibold text-[#F5EFE6]">
            {chatRoom?.name || "Couple Chat"}
          </h1>
          <p className="text-[11px] text-[#A69B8D] flex items-center gap-1.5 mt-0.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#8FA88B]" />
            {isLocalMode ? "Instant Local Mode" : "Cloud Synced Room"}
          </p>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 pt-4 pb-40 flex flex-col gap-3">
        {messages.length > 0 ? (
          messages.map((msg) => {
            const isCurrentUser = msg.user_id === user.id;
            return (
              <div
                key={msg.id}
                className={`flex flex-col max-w-[82%] ${
                  isCurrentUser ? "self-end items-end" : "self-start items-start"
                }`}
              >
                {!isCurrentUser && (
                  <span className="text-[11px] mb-1 ml-1" style={{ color: "var(--text-muted)" }}>
                    {msg.username}
                  </span>
                )}
                <div
                  className={`px-4 py-2.5 rounded-2xl ${
                    isCurrentUser
                      ? "bg-[#18181B] text-white font-medium rounded-br-sm"
                      : "glass-card rounded-bl-sm"
                  }`}
                  style={!isCurrentUser ? { color: "var(--text-main)" } : undefined}
                >
                  <p className="text-sm leading-relaxed break-words">{msg.content}</p>
                </div>
                <span className="text-[10px] text-[#84796C] mt-1 mx-1">
                  {new Date(msg.created_at).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
            );
          })
        ) : (
          <div className="flex-1 flex items-center justify-center py-20">
            <div className="text-center">
              <IoChatbubbles className="mx-auto mb-3 text-[#D98A6C]/50" size={48} />
              <p className="text-sm font-semibold text-[#F5EFE6]">No messages yet</p>
              <p className="text-xs text-[#A69B8D] mt-1">
                Leave a quiet note to start the conversation.
              </p>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Message Input */}
      <div
        className="fixed left-3 right-3 z-40 flex justify-center pointer-events-none"
        style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 78px)" }}
      >
        <form
          onSubmit={handleSendMessage}
          className="pointer-events-auto w-full max-w-xl flex gap-2 items-center bg-[#1D1815]/95 backdrop-blur-xl rounded-2xl p-2 border border-[#F5E8D7]/10 shadow-xl"
        >
          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Write a note..."
            className="flex-1 bg-transparent px-3 py-2 text-sm outline-none"
            style={{ color: "var(--text-main)" }}
          />
          <button
            type="submit"
            disabled={!message.trim()}
            className="rounded-full p-2.5 transition-colors disabled:opacity-40"
            style={{ backgroundColor: "#18181B", color: "#FFFFFF" }}
          >
            <IoSend size={17} />
          </button>
        </form>
      </div>
    </div>
  );
}

export default Chats;
