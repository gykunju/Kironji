import { Heart } from "lucide-react";

function KiMiLoader({ label = "Loading KiMi..." }) {
  return (
    <div
      className="min-h-[60vh] flex flex-col items-center justify-center gap-4 px-4"
      style={{ color: "var(--text-main)" }}
    >
      <div className="flex items-center gap-2">
        <span className="w-4 h-4 rounded-full bg-[#FF6B6B] animate-bounce [animation-delay:0ms]" />
        <span className="w-5 h-5 rounded-full bg-[#FFE066] border border-[#18181B]/15 flex items-center justify-center animate-bounce [animation-delay:120ms]">
          <Heart size={10} className="text-[#18181B]" fill="currentColor" />
        </span>
        <span className="w-4 h-4 rounded-full bg-[#74D680] animate-bounce [animation-delay:240ms]" />
      </div>
      <p
        className="text-xs font-bold uppercase tracking-widest"
        style={{ color: "var(--text-muted)" }}
      >
        {label}
      </p>
    </div>
  );
}

export default KiMiLoader;
