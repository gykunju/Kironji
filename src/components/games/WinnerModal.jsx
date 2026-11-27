import { Trophy, Sparkles, RotateCcw, X } from "lucide-react";

function WinnerModal({ open, title, subtitle, onPlayAgain, onClose }) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-sm rounded-[30px] p-6 text-center border-2 border-[#18181B] shadow-[0_8px_0_rgba(24,24,27,0.2)] space-y-4"
        style={{ backgroundColor: "#FFE66D", color: "#18181B" }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3.5 right-3.5 p-1.5 rounded-full bg-black/10 hover:bg-black/20"
        >
          <X size={16} />
        </button>

        <div className="w-16 h-16 mx-auto rounded-3xl bg-[#18181B] text-[#FFE66D] flex items-center justify-center shadow-md">
          <Trophy size={30} />
        </div>

        <div className="space-y-1">
          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-[#FF6B6B] text-white">
            <Sparkles size={10} />
            Game Over
          </span>
          <h3 className="text-2xl font-extrabold font-serif-display pt-1">
            {title}
          </h3>
          {subtitle && (
            <p className="text-xs font-semibold opacity-80">{subtitle}</p>
          )}
        </div>

        <button
          type="button"
          onClick={onPlayAgain}
          className="w-full py-3 rounded-full bg-[#18181B] text-white text-xs font-bold flex items-center justify-center gap-2 tactile-btn"
        >
          <RotateCcw size={14} />
          Play Again
        </button>
      </div>
    </div>
  );
}

export default WinnerModal;
