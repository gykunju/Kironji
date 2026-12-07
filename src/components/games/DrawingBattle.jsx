import { useRef, useState, useEffect, useCallback } from "react";
import { useGameChannel } from "../../lib/gameSync";
import WinnerModal from "./WinnerModal";

const PROMPTS = [
  "Sunset Picnic",
  "Eiffel Tower",
  "Ramen Bowl",
  "Holding Hands",
  "Cozy Cat",
  "Coffee Date",
  "Shooting Star",
  "Birthday Cake",
  "Beach Umbrella",
  "Heart Balloon",
  "Movie Night",
  "Ice Cream Cone",
  "Rainy Window",
  "Campfire",
  "Butterfly",
  "Mountain Hike",
  "Pizza Slice",
  "Crescent Moon",
  "Hot Air Balloon",
  "Teddy Bear",
];

const COLORS = ["#FF6B6B", "#FFE066", "#22A06B", "#4D96FF", "#A78BFA", "#FFFFFF", "#18181B"];
const INITIAL_TIME = 120; // 2 minutes per player

function pickDistinctWord(exclude = []) {
  const available = PROMPTS.filter((w) => !exclude.includes(w));
  const pool = available.length > 0 ? available : PROMPTS;
  return pool[Math.floor(Math.random() * pool.length)];
}

function createInitialBattle() {
  const w1 = pickDistinctWord([]);
  const w2 = pickDistinctWord([w1]);
  return {
    activeDrawer: 1,
    times: { 1: INITIAL_TIME, 2: INITIAL_TIME },
    scores: { 1: 0, 2: 0 },
    words: { 1: w1, 2: w2 },
    usedWords: [w1, w2],
    running: false,
    winner: null, // 1 | 2 | null
  };
}

function formatClock(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function DrawingBattle({
  partnerName = "Partner",
  isLive = false,
  roomCode = "",
  playerRole = 1,
}) {
  const canvasRef = useRef(null);
  const lastPointRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [color, setColor] = useState("#FF6B6B");
  const [brushSize, setBrushSize] = useState(5);
  const [mode, setMode] = useState("battle"); // 'battle' | 'coop'
  const [showPrompt, setShowPrompt] = useState(true);
  const [battle, setBattle] = useState(createInitialBattle);

  const myRole = isLive ? playerRole : 1;
  const otherRole = myRole === 1 ? 2 : 1;
  const isMyDrawTurn = mode === "coop" || !isLive || battle.activeDrawer === myRole;

  const clearLocalCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }, []);

  const handleRemoteEvent = useCallback(
    (payload) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");

      if (payload.type === "stroke") {
        const { x0, y0, x1, y1, c, size } = payload.data;
        ctx.beginPath();
        ctx.moveTo(x0 * canvas.width, y0 * canvas.height);
        ctx.lineTo(x1 * canvas.width, y1 * canvas.height);
        ctx.strokeStyle = c;
        ctx.lineWidth = size;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.stroke();
      } else if (payload.type === "clear") {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      } else if (payload.type === "battle_sync") {
        setBattle(payload.data.battle);
        if (payload.data.clearCanvas) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
      }
    },
    []
  );

  const { peerCount, sendEvent } = useGameChannel(
    roomCode,
    "draw",
    isLive,
    handleRemoteEvent
  );

  // Chess-clock countdown for whichever player is currently drawing
  useEffect(() => {
    if (mode !== "battle" || !battle.running || battle.winner) return;
    const t = setInterval(() => {
      setBattle((prev) => {
        if (!prev.running || prev.winner) return prev;
        const nextSec = Math.max(0, prev.times[prev.activeDrawer] - 1);
        const nextTimes = { ...prev.times, [prev.activeDrawer]: nextSec };
        if (nextSec === 0) {
          const winRole = prev.activeDrawer === 1 ? 2 : 1;
          const finished = {
            ...prev,
            times: nextTimes,
            running: false,
            winner: winRole,
          };
          if (isLive && prev.activeDrawer === playerRole) {
            sendEvent("battle_sync", { battle: finished, clearCanvas: false });
          }
          return finished;
        }
        return { ...prev, times: nextTimes };
      });
    }, 1000);
    return () => clearInterval(t);
  }, [mode, battle.running, battle.winner, battle.activeDrawer, isLive, playerRole, sendEvent]);

  const getCoords = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const startDraw = (e) => {
    if (mode === "battle") {
      if (battle.winner) return;
      if (isLive && battle.activeDrawer !== playerRole) return;
      if (!battle.running) {
        const started = { ...battle, running: true };
        setBattle(started);
        if (isLive) sendEvent("battle_sync", { battle: started, clearCanvas: false });
      }
    }

    const ctx = canvasRef.current.getContext("2d");
    const { x, y } = getCoords(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = color;
    ctx.lineWidth = brushSize;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    lastPointRef.current = { x, y };
    setIsDrawing(true);
  };

  const draw = (e) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const { x, y } = getCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();

    if (isLive && lastPointRef.current) {
      sendEvent("stroke", {
        x0: lastPointRef.current.x / canvas.width,
        y0: lastPointRef.current.y / canvas.height,
        x1: x / canvas.width,
        y1: y / canvas.height,
        c: color,
        size: brushSize,
      });
    }
    lastPointRef.current = { x, y };
  };

  const stopDraw = () => {
    setIsDrawing(false);
    lastPointRef.current = null;
  };

  const clearCanvas = (broadcast = true) => {
    clearLocalCanvas();
    if (isLive && broadcast) sendEvent("clear");
  };

  const handleGuessed = () => {
    if (battle.winner) return;
    if (isLive && battle.activeDrawer !== playerRole) return;

    const curr = battle.activeDrawer;
    const nextDrawer = curr === 1 ? 2 : 1;
    const nextWord = pickDistinctWord([...battle.usedWords, battle.words[nextDrawer]]);
    const updatedUsed =
      battle.usedWords.length >= PROMPTS.length - 1
        ? [battle.words[nextDrawer], nextWord]
        : [...battle.usedWords, nextWord];

    const nextBattle = {
      ...battle,
      activeDrawer: nextDrawer,
      scores: { ...battle.scores, [curr]: battle.scores[curr] + 1 },
      words: { ...battle.words, [curr]: nextWord },
      usedWords: updatedUsed,
      running: true, // Pass turn & immediately start the next player's clock
    };
    setBattle(nextBattle);
    clearLocalCanvas();
    if (isLive) {
      sendEvent("battle_sync", { battle: nextBattle, clearCanvas: true });
    }
  };

  const resetBattle = () => {
    const fresh = createInitialBattle();
    setBattle(fresh);
    clearLocalCanvas();
    if (isLive) {
      sendEvent("battle_sync", { battle: fresh, clearCanvas: true });
    }
  };

  const activeWord = battle.words[battle.activeDrawer];
  const drawerLabel =
    battle.activeDrawer === myRole ? "You" : partnerName;
  const winnerTitle =
    battle.winner === myRole ? "You Win! 🎉" : `${partnerName} Wins!`;

  return (
    <div className="space-y-3">
      {isLive && (
        <div className="text-center">
          <span
            className="px-3 py-1 rounded-full text-xs font-bold inline-block"
            style={{
              backgroundColor: peerCount > 0 ? "#22A06B" : "#FFE066",
              color: peerCount > 0 ? "#FFFFFF" : "#18181B",
            }}
          >
            {peerCount > 0 ? "Live Canvas Synced" : "Waiting for Partner..."}
          </span>
        </div>
      )}

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex gap-2">
          <button
            onClick={() => setMode("battle")}
            className="px-3 py-1.5 rounded-full text-xs font-bold border"
            style={{
              backgroundColor: mode === "battle" ? "#18181B" : "var(--bg-inset)",
              color: mode === "battle" ? "#FFFFFF" : "var(--text-main)",
              borderColor: "var(--border-card)",
            }}
          >
            Turn Clock Battle
          </button>
          <button
            onClick={() => setMode("coop")}
            className="px-3 py-1.5 rounded-full text-xs font-bold border"
            style={{
              backgroundColor: mode === "coop" ? "#18181B" : "var(--bg-inset)",
              color: mode === "coop" ? "#FFFFFF" : "var(--text-main)",
              borderColor: "var(--border-card)",
            }}
          >
            Co-op Draw
          </button>
        </div>

        {mode === "battle" && (
          <button
            type="button"
            onClick={resetBattle}
            className="px-3 py-1.5 rounded-full text-xs font-bold border"
            style={{
              backgroundColor: "var(--bg-inset)",
              color: "var(--text-main)",
              borderColor: "var(--border-card)",
            }}
          >
            Reset Match
          </button>
        )}
      </div>

      {/* Dual 2-minute Chess Clocks */}
      {mode === "battle" && (
        <div className="grid grid-cols-2 gap-2">
          <div
            className="px-3 py-2 rounded-2xl border-2 flex items-center justify-between"
            style={{
              backgroundColor:
                battle.activeDrawer === myRole ? "rgba(255, 107, 107, 0.14)" : "var(--bg-inset)",
              borderColor:
                battle.activeDrawer === myRole ? "#FF6B6B" : "var(--border-card)",
            }}
          >
            <div>
              <p className="text-[10px] font-bold uppercase" style={{ color: "var(--text-muted)" }}>
                You ({battle.scores[myRole]} pts)
              </p>
              <p className="text-base font-extrabold text-[#FF6B6B]">
                {formatClock(battle.times[myRole])}
              </p>
            </div>
            {battle.activeDrawer === myRole && !battle.winner && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FF6B6B] text-white">
                Drawing
              </span>
            )}
          </div>

          <div
            className="px-3 py-2 rounded-2xl border-2 flex items-center justify-between"
            style={{
              backgroundColor:
                battle.activeDrawer === otherRole ? "rgba(77, 150, 255, 0.14)" : "var(--bg-inset)",
              borderColor:
                battle.activeDrawer === otherRole ? "#4D96FF" : "var(--border-card)",
            }}
          >
            <div>
              <p className="text-[10px] font-bold uppercase" style={{ color: "var(--text-muted)" }}>
                {partnerName} ({battle.scores[otherRole]} pts)
              </p>
              <p className="text-base font-extrabold text-[#4D96FF]">
                {formatClock(battle.times[otherRole])}
              </p>
            </div>
            {battle.activeDrawer === otherRole && !battle.winner && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#4D96FF] text-white">
                Drawing
              </span>
            )}
          </div>
        </div>
      )}

      {/* Secret Prompt Bar */}
      {mode === "battle" && (
        <div
          className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl border"
          style={{
            backgroundColor: "var(--bg-inset)",
            borderColor: "var(--border-card)",
          }}
        >
          {isLive && battle.activeDrawer !== myRole ? (
            <p className="text-xs font-bold" style={{ color: "var(--text-main)" }}>
              Guess what <span className="text-[#4D96FF]">{partnerName}</span> is drawing!
            </p>
          ) : (
            <>
              <div className="text-xs">
                <span style={{ color: "var(--text-muted)" }}>{drawerLabel} draw: </span>
                <span className="font-bold text-[#FF6B6B]">
                  {showPrompt ? activeWord : "•••••• (Hidden)"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowPrompt(!showPrompt)}
                className="text-[11px] font-semibold underline"
                style={{ color: "var(--text-main)" }}
              >
                {showPrompt ? "Hide" : "Peek"}
              </button>
            </>
          )}
        </div>
      )}

      <canvas
        ref={canvasRef}
        width={600}
        height={380}
        onMouseDown={startDraw}
        onMouseMove={draw}
        onMouseUp={stopDraw}
        onMouseLeave={stopDraw}
        onTouchStart={startDraw}
        onTouchMove={draw}
        onTouchEnd={stopDraw}
        className={`w-full h-64 rounded-2xl bg-[#18181B] border touch-none ${
          isMyDrawTurn ? "cursor-crosshair" : "cursor-not-allowed opacity-95"
        }`}
        style={{ borderColor: "var(--border-card)" }}
      />

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5">
          {COLORS.map((c) => (
            <button
              key={c}
              onClick={() => setColor(c)}
              className={`w-6 h-6 rounded-full border-2 transition-transform ${
                color === c ? "border-[#FF6B6B] scale-110" : "border-white/25"
              }`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="range"
            min="2"
            max="16"
            value={brushSize}
            onChange={(e) => setBrushSize(Number(e.target.value))}
            className="w-20 accent-[#FF6B6B]"
          />
          <button
            onClick={() => clearCanvas(true)}
            disabled={!isMyDrawTurn}
            className="px-3 py-1 rounded-full text-xs font-bold border disabled:opacity-40"
            style={{
              backgroundColor: "var(--bg-inset)",
              color: "var(--text-main)",
              borderColor: "var(--border-card)",
            }}
          >
            Clear
          </button>
        </div>
      </div>

      {mode === "battle" && (
        <div className="flex flex-col sm:flex-row gap-2">
          {!battle.running && !battle.winner && isMyDrawTurn && (
            <button
              type="button"
              onClick={() => {
                const started = { ...battle, running: true };
                setBattle(started);
                if (isLive) sendEvent("battle_sync", { battle: started, clearCanvas: false });
              }}
              className="flex-1 py-2.5 px-4 rounded-full text-xs font-bold border tactile-btn whitespace-nowrap"
              style={{
                backgroundColor: "#FFE066",
                color: "#18181B",
                borderColor: "#18181B",
              }}
            >
              Start My Clock
            </button>
          )}
          <button
            type="button"
            onClick={handleGuessed}
            disabled={Boolean(battle.winner) || (isLive && battle.activeDrawer !== myRole)}
            className="flex-1 py-2.5 px-4 rounded-full bg-[#22A06B] text-white text-xs font-bold tactile-btn whitespace-nowrap disabled:opacity-40"
          >
            Guessed! Pass Turn
          </button>
        </div>
      )}

      <WinnerModal
        open={Boolean(battle.winner)}
        title={winnerTitle}
        subtitle={`Time ran out! Final Score: You ${battle.scores[myRole]} — ${partnerName} ${battle.scores[otherRole]}`}
        onPlayAgain={resetBattle}
      />
    </div>
  );
}

export default DrawingBattle;
