import { useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import { getCoupleSettings } from "../lib/coupleStore";
import ConnectFour from "../components/games/ConnectFour";
import WordDuel from "../components/games/WordDuel";
import DrawingBattle from "../components/games/DrawingBattle";
import MemoryCoop from "../components/games/MemoryCoop";
import LoveSyncQuiz from "../components/games/LoveSyncQuiz";
import EmojiCharades from "../components/games/EmojiCharades";
import DotsAndBoxes from "../components/games/DotsAndBoxes";
import Barricade from "../components/games/Barricade";
import {
  ArrowLeft,
  Trophy,
  Users,
  CircleDot,
  Type,
  Palette,
  Layers,
  HeartHandshake,
  Film,
  Grid,
  ShieldAlert,
  Wifi,
} from "lucide-react";

const GAME_CATALOG = [
  {
    id: "connect4",
    title: "Connect 4",
    mode: "Competitive",
    Icon: CircleDot,
    lightBg: "#FFE0E0",
    darkBg: "#331B1E",
    accent: "#FF6B6B",
    desc: "Drop discs & outsmart each other in 4-in-a-row.",
  },
  {
    id: "wordduel",
    title: "Word Duel",
    mode: "Competitive",
    Icon: Type,
    lightBg: "#FFE66D",
    darkBg: "#2E2614",
    accent: "#FFE066",
    desc: "Guess the 5-letter word or set a secret word.",
  },
  {
    id: "draw",
    title: "Drawing Battle",
    mode: "Both",
    Icon: Palette,
    lightBg: "#D8EEFE",
    darkBg: "#172738",
    accent: "#66B2FF",
    desc: "Timed guessing battle or Co-op free draw.",
  },
  {
    id: "memory",
    title: "Memory Co-op",
    mode: "Co-op",
    Icon: Layers,
    lightBg: "#B8E8C2",
    darkBg: "#162C20",
    accent: "#74D680",
    desc: "Match all 8 pairs together in minimal moves.",
  },
  {
    id: "sync",
    title: "Love Sync Quiz",
    mode: "Co-op",
    Icon: HeartHandshake,
    lightBg: "#FFE0E0",
    darkBg: "#331B1E",
    accent: "#FF6B6B",
    desc: "Answer secretly and reveal your sync score.",
  },
  {
    id: "charades",
    title: "Emoji Charades",
    mode: "Both",
    Icon: Film,
    lightBg: "#FFE66D",
    darkBg: "#2E2614",
    accent: "#FFE066",
    desc: "Guess movies & songs from emoji clues.",
  },
  {
    id: "dots",
    title: "Dots & Boxes",
    mode: "Competitive",
    Icon: Grid,
    lightBg: "#D8EEFE",
    darkBg: "#172738",
    accent: "#66B2FF",
    desc: "Claim boxes on a 4×4 strategy grid.",
  },
  {
    id: "barricade",
    title: "Barricade",
    mode: "Competitive",
    Icon: ShieldAlert,
    lightBg: "#B8E8C2",
    darkBg: "#162C20",
    accent: "#74D680",
    desc: "Race across the board and block their path.",
  },
];

function Games() {
  const { user } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const settings = getCoupleSettings(user?.id);
  const [activeGame, setActiveGame] = useState(null);
  const [filter, setFilter] = useState("All");
  const [isLive, setIsLive] = useState(false);
  const [roomCode, setRoomCode] = useState(
    () => settings.pairedCode || settings.partnerCode || "KRJ-LOVE"
  );
  const [playerRole, setPlayerRole] = useState(1);

  const filtered = GAME_CATALOG.filter(
    (g) => filter === "All" || g.mode === filter || g.mode === "Both"
  );

  if (activeGame) {
    const game = GAME_CATALOG.find((g) => g.id === activeGame);
    const ActiveIcon = game?.Icon || CircleDot;
    return (
      <div className="min-h-screen flex flex-col px-4 sm:px-6 pt-6 pb-28 gap-4">
        <div className="flex items-center justify-between">
          <button
            onClick={() => setActiveGame(null)}
            className="flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-full glass-card"
            style={{ color: "var(--text-main)" }}
          >
            <ArrowLeft size={16} />
            Arcade
          </button>
          <span
            className="text-xs font-extrabold px-3.5 py-1.5 rounded-full flex items-center gap-1.5 border"
            style={{
              backgroundColor: isDark ? game?.darkBg : game?.lightBg,
              borderColor: isDark ? `${game?.accent}55` : "rgba(24,24,27,0.1)",
              color: isDark ? "#FAFAFA" : "#18181B",
            }}
          >
            <ActiveIcon size={14} style={{ color: isDark ? game?.accent : "#18181B" }} />
            {game?.title}
          </span>
        </div>

        {/* Live 2-Phone Sync Bar */}
        <div className="glass-card rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setIsLive(!isLive)}
            className="px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all"
            style={{
              backgroundColor: isLive ? "#22A06B" : "var(--bg-inset)",
              color: isLive ? "#FFFFFF" : "var(--text-main)",
            }}
          >
            <Wifi size={13} />
            {isLive ? "Live 2-Phone: ON" : "Play on 2 Phones"}
          </button>

          {isLive && (
            <div className="flex items-center gap-2 flex-wrap">
              <input
                type="text"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                placeholder="ROOM"
                className="w-24 rounded-full border px-2.5 py-1 text-xs font-mono font-bold text-center outline-none"
                style={{
                  backgroundColor: "var(--bg-input)",
                  borderColor: "var(--border-card)",
                  color: "var(--text-main)",
                }}
              />
              <div className="flex rounded-full overflow-hidden border" style={{ borderColor: "var(--border-card)" }}>
                <button
                  type="button"
                  onClick={() => setPlayerRole(1)}
                  className="px-2.5 py-1 text-[11px] font-bold"
                  style={{
                    backgroundColor: playerRole === 1 ? "#18181B" : "var(--bg-input)",
                    color: playerRole === 1 ? "#FFFFFF" : "var(--text-muted)",
                  }}
                >
                  P1
                </button>
                <button
                  type="button"
                  onClick={() => setPlayerRole(2)}
                  className="px-2.5 py-1 text-[11px] font-bold"
                  style={{
                    backgroundColor: playerRole === 2 ? "#18181B" : "var(--bg-input)",
                    color: playerRole === 2 ? "#FFFFFF" : "var(--text-muted)",
                  }}
                >
                  P2
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="glass-card rounded-[28px] p-4 sm:p-5">
          {activeGame === "connect4" && (
            <ConnectFour
              partnerName={settings.partnerName}
              isLive={isLive}
              roomCode={roomCode}
              playerRole={playerRole}
            />
          )}
          {activeGame === "wordduel" && <WordDuel />}
          {activeGame === "draw" && (
            <DrawingBattle
              isLive={isLive}
              roomCode={roomCode}
            />
          )}
          {activeGame === "memory" && (
            <MemoryCoop
              isLive={isLive}
              roomCode={roomCode}
            />
          )}
          {activeGame === "sync" && (
            <LoveSyncQuiz partnerName={settings.partnerName} />
          )}
          {activeGame === "charades" && <EmojiCharades />}
          {activeGame === "dots" && (
            <DotsAndBoxes
              partnerName={settings.partnerName}
              isLive={isLive}
              roomCode={roomCode}
              playerRole={playerRole}
            />
          )}
          {activeGame === "barricade" && (
            <Barricade
              partnerName={settings.partnerName}
              isLive={isLive}
              roomCode={roomCode}
              playerRole={playerRole}
            />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col px-4 sm:px-6 pt-6 pb-28 gap-5">
      <div>
        <h1
          className="text-2xl font-extrabold font-serif-display"
          style={{ color: "var(--text-main)" }}
        >
          Couple Arcade
        </h1>
        <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
          Competitive battles & cozy co-op games
        </p>
      </div>

      <div className="flex gap-2">
        {[
          { id: "All", label: "All", Icon: null },
          { id: "Competitive", label: "Competitive", Icon: Trophy },
          { id: "Co-op", label: "Co-op", Icon: Users },
        ].map((tab) => {
          const TabIcon = tab.Icon;
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className="px-4 py-2 rounded-full text-xs font-bold border flex items-center gap-1.5 transition-all"
              style={{
                backgroundColor: active
                  ? isDark
                    ? "#FF6B6B"
                    : "#18181B"
                  : "var(--bg-card)",
                color: active
                  ? isDark
                    ? "#18181B"
                    : "#FFFFFF"
                  : "var(--text-main)",
                borderColor: "var(--border-card)",
              }}
            >
              {TabIcon && <TabIcon size={13} />}
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-3">
        {filtered.map((game) => {
          const Icon = game.Icon;
          return (
            <button
              key={game.id}
              onClick={() => setActiveGame(game.id)}
              className="text-left rounded-[24px] p-4 border-2 tactile-btn flex flex-col justify-between gap-3"
              style={{
                backgroundColor: isDark ? game.darkBg : game.lightBg,
                borderColor: isDark ? `${game.accent}40` : "rgba(24,24,27,0.1)",
                color: isDark ? "#FAFAFA" : "#18181B",
              }}
            >
              <div className="flex items-start justify-between gap-1">
                <div
                  className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: isDark ? game.accent : "#18181B",
                    color: isDark ? "#18181B" : "#FFFFFF",
                  }}
                >
                  <Icon size={19} />
                </div>
                <span
                  className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                  style={{
                    backgroundColor: isDark
                      ? "rgba(255,255,255,0.12)"
                      : "rgba(255,255,255,0.75)",
                    color: isDark ? "#FAFAFA" : "#18181B",
                  }}
                >
                  {game.mode === "Both" ? "2-in-1" : game.mode}
                </span>
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-extrabold leading-tight">
                  {game.title}
                </h2>
                <p className="text-[11px] opacity-75 mt-1 leading-snug line-clamp-2">
                  {game.desc}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default Games;
