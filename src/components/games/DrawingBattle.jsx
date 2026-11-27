import { useRef, useState, useEffect, useCallback } from "react";
import { useGameChannel } from "../../lib/gameSync";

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
];

const COLORS = ["#FF6B6B", "#FFE066", "#22A06B", "#4D96FF", "#A78BFA", "#FFFFFF", "#18181B"];

function DrawingBattle({ isLive = false, roomCode = "" }) {
  const canvasRef = useRef(null);
  const lastPointRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [color, setColor] = useState("#FF6B6B");
  const [brushSize, setBrushSize] = useState(5);
  const [mode, setMode] = useState("battle"); // 'battle' | 'coop'
  const [prompt, setPrompt] = useState(
    () => PROMPTS[Math.floor(Math.random() * PROMPTS.length)]
  );
  const [showPrompt, setShowPrompt] = useState(true);
  const [timeLeft, setTimeLeft] = useState(60);
  const [running, setRunning] = useState(false);
  const [score, setScore] = useState(0);

  const handleRemoteEvent = useCallback((payload) => {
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
    } else if (payload.type === "prompt") {
      setPrompt(payload.data.prompt);
      setScore(payload.data.score);
      setTimeLeft(60);
      setRunning(false);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }, []);

  const { peerCount, sendEvent } = useGameChannel(
    roomCode,
    "draw",
    isLive,
    handleRemoteEvent
  );

  useEffect(() => {
    if (!running || mode !== "battle") return;
    if (timeLeft <= 0) {
      setRunning(false);
      return;
    }
    const t = setTimeout(() => setTimeLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [running, timeLeft, mode]);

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
    if (mode === "battle" && !running && timeLeft === 60) {
      setRunning(true);
    }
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
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (isLive && broadcast) sendEvent("clear");
  };

  const nextPrompt = (guessed = false) => {
    const nextScore = guessed ? score + 1 : score;
    const nextWord = PROMPTS[Math.floor(Math.random() * PROMPTS.length)];
    if (guessed) setScore(nextScore);
    setPrompt(nextWord);
    setTimeLeft(60);
    setRunning(false);
    clearCanvas(false);
    if (isLive) sendEvent("prompt", { prompt: nextWord, score: nextScore });
  };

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
            Guess Battle
          </button>
          <button
            onClick={() => {
              setMode("coop");
              setRunning(false);
            }}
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
          <div className="flex items-center gap-3 text-xs font-bold">
            <span className="text-[#FF6B6B]">{timeLeft}s</span>
            <span className="text-[#22A06B]">Score: {score}</span>
          </div>
        )}
      </div>

      {mode === "battle" && (
        <div
          className="flex items-center justify-between px-3.5 py-2 rounded-2xl border"
          style={{
            backgroundColor: "var(--bg-inset)",
            borderColor: "var(--border-card)",
          }}
        >
          <div className="text-xs">
            <span style={{ color: "var(--text-muted)" }}>Draw: </span>
            <span className="font-bold text-[#FF6B6B]">
              {showPrompt ? prompt : "•••••• (Hidden)"}
            </span>
          </div>
          <button
            onClick={() => setShowPrompt(!showPrompt)}
            className="text-[11px] font-semibold underline"
            style={{ color: "var(--text-main)" }}
          >
            {showPrompt ? "Hide" : "Peek"}
          </button>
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
        className="w-full h-64 rounded-2xl bg-[#18181B] border touch-none cursor-crosshair"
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
            max="18"
            value={brushSize}
            onChange={(e) => setBrushSize(Number(e.target.value))}
            className="w-20 accent-[#FF6B6B]"
          />
          <button
            onClick={() => clearCanvas(true)}
            className="px-3 py-1.5 rounded-full text-xs font-bold"
            style={{
              backgroundColor: "var(--bg-inset)",
              color: "var(--text-main)",
            }}
          >
            Clear
          </button>
        </div>
      </div>

      {mode === "battle" && (
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => nextPrompt(false)}
            className="py-2.5 rounded-full text-xs font-bold"
            style={{
              backgroundColor: "var(--bg-inset)",
              color: "var(--text-main)",
            }}
          >
            Skip Word
          </button>
          <button
            onClick={() => nextPrompt(true)}
            className="py-2.5 rounded-full bg-[#22A06B] text-white text-xs font-bold tactile-btn"
          >
            Partner Guessed! (+1)
          </button>
        </div>
      )}
    </div>
  );
}

export default DrawingBattle;
