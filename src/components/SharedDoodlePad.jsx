import { useRef, useState, useEffect, useCallback } from "react";
import { Eraser, Check, Palette } from "lucide-react";
import { sendCoupleNotification } from "../lib/notifications";
import { useGameChannel } from "../lib/gameSync";
import { loadSharedKV, saveSharedKV } from "../lib/coupleStore";

const DOODLE_KEY = "kironji_shared_doodle_v1";
const PEN_COLORS = ["#18181B", "#FF6B6B", "#22A06B", "#4D96FF", "#FFE066"];

function SharedDoodlePad({ userId, onAwardXP }) {
  const pairedCode = "KIMI-COUPLE";
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [color, setColor] = useState("#18181B");
  const [savedNotice, setSavedNotice] = useState(false);

  const drawRemoteImage = useCallback((dataUrl) => {
    const canvas = canvasRef.current;
    if (!canvas || !dataUrl) return;
    const img = new Image();
    img.onload = () => {
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
    };
    img.src = dataUrl;
  }, []);

  const handleRemoteDoodle = useCallback(
    (payload) => {
      if (payload.type === "doodle_save" && payload.data?.image) {
        localStorage.setItem(`${DOODLE_KEY}_${userId || "guest"}`, payload.data.image);
        drawRemoteImage(payload.data.image);
        sendCoupleNotification("New Doodle from Partner", "Your partner updated the Doodle Pad.", "/", "kironji-doodle");
      } else if (payload.type === "doodle_clear") {
        const canvas = canvasRef.current;
        if (canvas) {
          canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);
        }
        localStorage.removeItem(`${DOODLE_KEY}_${userId || "guest"}`);
      }
    },
    [userId, drawRemoteImage]
  );

  const { sendEvent } = useGameChannel(
    pairedCode,
    "doodle",
    Boolean(pairedCode),
    handleRemoteDoodle
  );

  useEffect(() => {
    const saved = localStorage.getItem(`${DOODLE_KEY}_${userId || "guest"}`);
    if (saved) drawRemoteImage(saved);
    loadSharedKV("doodle").then((remoteImg) => {
      if (remoteImg && typeof remoteImg === "string") {
        localStorage.setItem(`${DOODLE_KEY}_${userId || "guest"}`, remoteImg);
        drawRemoteImage(remoteImg);
      }
    });
  }, [userId, drawRemoteImage]);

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
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    setIsDrawing(true);
  };

  const draw = (e) => {
    if (!isDrawing) return;
    const ctx = canvasRef.current.getContext("2d");
    const { x, y } = getCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDraw = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    const dataUrl = canvasRef.current.toDataURL("image/png");
    localStorage.setItem(`${DOODLE_KEY}_${userId || "guest"}`, dataUrl);
  };

  const clearPad = () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    localStorage.removeItem(`${DOODLE_KEY}_${userId || "guest"}`);
    saveSharedKV("doodle", "", userId);
    sendEvent("doodle_clear");
  };

  const handleSave = () => {
    const dataUrl = canvasRef.current.toDataURL("image/png");
    localStorage.setItem(`${DOODLE_KEY}_${userId || "guest"}`, dataUrl);
    saveSharedKV("doodle", dataUrl, userId);
    setSavedNotice(true);
    onAwardXP?.(15);
    sendEvent("doodle_save", { image: dataUrl });
    sendCoupleNotification(
      "New Shared Doodle",
      "A new doodle note was left on your Home board.",
      "/",
      "kironji-doodle"
    );
    setTimeout(() => setSavedNotice(false), 1800);
  };

  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between px-1">
        <h2
          className="text-lg font-extrabold font-serif-display flex items-center gap-2"
          style={{ color: "var(--text-main)" }}
        >
          <Palette size={16} className="text-[#FF6B6B]" />
          Doodle Pad
        </h2>
        <div className="flex items-center gap-1.5">
          {PEN_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              className={`w-4 h-4 rounded-full border transition-transform ${
                color === c ? "scale-125 border-[#18181B]" : "border-black/15"
              }`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
      </div>

      <div className="glass-card rounded-[24px] p-3 space-y-2.5">
        <canvas
          ref={canvasRef}
          width={560}
          height={220}
          onMouseDown={startDraw}
          onMouseMove={draw}
          onMouseUp={stopDraw}
          onMouseLeave={stopDraw}
          onTouchStart={startDraw}
          onTouchMove={draw}
          onTouchEnd={stopDraw}
          className="w-full h-36 rounded-2xl touch-none cursor-crosshair border"
          style={{
            backgroundColor: "#FFFFFF",
            borderColor: "var(--border-card)",
          }}
        />
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={clearPad}
            className="px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1"
            style={{
              backgroundColor: "var(--bg-inset)",
              color: "var(--text-muted)",
            }}
          >
            <Eraser size={13} />
            Clear
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-4 py-1.5 rounded-full text-xs font-bold text-white flex items-center gap-1 tactile-btn"
            style={{ backgroundColor: savedNotice ? "#22A06B" : "#18181B" }}
          >
            <Check size={13} />
            {savedNotice ? "Saved (+15 XP)" : "Leave Note"}
          </button>
        </div>
      </div>
    </section>
  );
}

export default SharedDoodlePad;
