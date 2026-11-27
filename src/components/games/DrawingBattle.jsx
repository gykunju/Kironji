import { useRef, useState, useEffect } from "react";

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

const COLORS = ["#FB7185", "#FBBF24", "#34D399", "#60A5FA", "#A78BFA", "#FFFFFF", "#0B0914"];

function DrawingBattle() {
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [color, setColor] = useState("#FB7185");
  const [brushSize, setBrushSize] = useState(5);
  const [mode, setMode] = useState("battle"); // 'battle' | 'coop'
  const [prompt, setPrompt] = useState(
    () => PROMPTS[Math.floor(Math.random() * PROMPTS.length)]
  );
  const [showPrompt, setShowPrompt] = useState(true);
  const [timeLeft, setTimeLeft] = useState(60);
  const [running, setRunning] = useState(false);
  const [score, setScore] = useState(0);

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
    setIsDrawing(true);
    if (mode === "battle" && !running && timeLeft === 60) {
      setRunning(true);
    }
  };

  const draw = (e) => {
    if (!isDrawing) return;
    const ctx = canvasRef.current.getContext("2d");
    const { x, y } = getCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDraw = () => {
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  const nextPrompt = (guessed = false) => {
    if (guessed) setScore((s) => s + 1);
    setPrompt(PROMPTS[Math.floor(Math.random() * PROMPTS.length)]);
    setTimeLeft(60);
    setRunning(false);
    clearCanvas();
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex gap-2">
          <button
            onClick={() => setMode("battle")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
              mode === "battle"
                ? "bg-[#D98A6C]/20 border-[#D98A6C] text-[#E8D5B7]"
                : "bg-white/5 border-white/10 text-[#A69B8D]"
            }`}
          >
            🎨 Guess Battle
          </button>
          <button
            onClick={() => {
              setMode("coop");
              setRunning(false);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
              mode === "coop"
                ? "bg-emerald-500/20 border-[#8FA88B] text-emerald-200"
                : "bg-white/5 border-white/10 text-[#A69B8D]"
            }`}
          >
            🤝 Co-op Free Draw
          </button>
        </div>

        {mode === "battle" && (
          <div className="flex items-center gap-3 text-xs font-bold">
            <span className="text-[#E8D5B7]">⏱ {timeLeft}s</span>
            <span className="text-[#8FA88B]">Score: {score}</span>
          </div>
        )}
      </div>

      {mode === "battle" && (
        <div className="flex items-center justify-between px-3.5 py-2 rounded-2xl bg-white/[0.04] border border-white/[0.08]">
          <div className="text-xs">
            <span className="text-[#A69B8D]">Draw this: </span>
            <span className="font-bold text-[#D98A6C]">
              {showPrompt ? prompt : "•••••• (Hidden)"}
            </span>
          </div>
          <button
            onClick={() => setShowPrompt(!showPrompt)}
            className="text-[11px] font-semibold text-[#D3C9BC] underline"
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
        className="w-full h-64 rounded-2xl bg-[#14110F] border border-white/10 touch-none cursor-crosshair"
      />

      {/* Tools */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5">
          {COLORS.map((c) => (
            <button
              key={c}
              onClick={() => setColor(c)}
              className={`w-6 h-6 rounded-full border-2 transition-transform ${
                color === c ? "border-white scale-110" : "border-white/20"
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
            className="w-20 accent-rose-400"
          />
          <button
            onClick={clearCanvas}
            className="px-3 py-1.5 rounded-xl bg-white/10 text-xs font-bold text-[#EDE5DA]"
          >
            Clear
          </button>
        </div>
      </div>

      {mode === "battle" && (
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => nextPrompt(false)}
            className="py-2.5 rounded-xl bg-white/10 text-[#D3C9BC] text-xs font-bold"
          >
            Skip Word
          </button>
          <button
            onClick={() => nextPrompt(true)}
            className="py-2.5 rounded-xl bg-[#8FA88B] text-white text-xs font-bold"
          >
            Partner Guessed It! (+1)
          </button>
        </div>
      )}
    </div>
  );
}

export default DrawingBattle;
