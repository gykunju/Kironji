import { useState } from "react";
import {
  Heart,
  Coffee,
  Moon,
  Sparkles,
  Headphones,
  Mail,
  Sun,
  Compass,
} from "lucide-react";

const ICON_PAIRS = [
  { key: "heart", Icon: Heart },
  { key: "coffee", Icon: Coffee },
  { key: "moon", Icon: Moon },
  { key: "sparkles", Icon: Sparkles },
  { key: "headphones", Icon: Headphones },
  { key: "mail", Icon: Mail },
  { key: "sun", Icon: Sun },
  { key: "compass", Icon: Compass },
];

function createDeck() {
  const doubled = [...ICON_PAIRS, ...ICON_PAIRS];
  for (let i = doubled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [doubled[i], doubled[j]] = [doubled[j], doubled[i]];
  }
  return doubled.map((item, idx) => ({
    id: idx,
    key: item.key,
    Icon: item.Icon,
    flipped: false,
    matched: false,
  }));
}

function MemoryCoop() {
  const [cards, setCards] = useState(createDeck);
  const [selected, setSelected] = useState([]);
  const [moves, setMoves] = useState(0);
  const [locked, setLocked] = useState(false);

  const matchedCount = cards.filter((c) => c.matched).length / 2;
  const allMatched = matchedCount === ICON_PAIRS.length;

  const flipCard = (idx) => {
    if (locked || cards[idx].flipped || cards[idx].matched) return;

    const next = cards.map((c, i) => (i === idx ? { ...c, flipped: true } : c));
    setCards(next);

    const nextSelected = [...selected, idx];
    setSelected(nextSelected);

    if (nextSelected.length === 2) {
      setMoves((m) => m + 1);
      setLocked(true);
      const [first, second] = nextSelected;
      if (next[first].key === next[second].key) {
        setTimeout(() => {
          setCards((prev) =>
            prev.map((c, i) =>
              i === first || i === second ? { ...c, matched: true } : c
            )
          );
          setSelected([]);
          setLocked(false);
        }, 300);
      } else {
        setTimeout(() => {
          setCards((prev) =>
            prev.map((c, i) =>
              i === first || i === second ? { ...c, flipped: false } : c
            )
          );
          setSelected([]);
          setLocked(false);
        }, 650);
      }
    }
  };

  const reset = () => {
    setCards(createDeck());
    setSelected([]);
    setMoves(0);
    setLocked(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs font-bold px-3.5 py-2.5 rounded-2xl bg-white/[0.04] border border-white/[0.08]">
        <span className="text-[#8FA88B]">
          Co-op Goal: {matchedCount}/{ICON_PAIRS.length} Pairs
        </span>
        <span className="text-[#D3C9BC]">Team Moves: {moves}</span>
      </div>

      {allMatched && (
        <div className="text-center py-3 rounded-2xl bg-[#8FA88B]/20 border border-[#8FA88B]/30 text-[#8FA88B] text-sm font-bold">
          Team Victory in {moves} moves
        </div>
      )}

      <div className="grid grid-cols-4 gap-2.5">
        {cards.map((card, idx) => {
          const visible = card.flipped || card.matched;
          const CardIcon = card.Icon;
          return (
            <button
              key={card.id}
              onClick={() => flipCard(idx)}
              className={`aspect-square rounded-2xl font-bold flex items-center justify-center border transition-all duration-300 ${
                card.matched
                  ? "bg-[#8FA88B]/20 border-[#8FA88B]/40 text-[#8FA88B] scale-95"
                  : visible
                  ? "bg-[#D98A6C]/20 border-[#D98A6C]/50 text-[#E8D5B7]"
                  : "bg-white/[0.05] border-white/10 text-[#A69B8D] hover:border-[#D98A6C]/30"
              }`}
            >
              {visible ? <CardIcon size={24} /> : "?"}
            </button>
          );
        })}
      </div>

      <button
        onClick={reset}
        className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold"
      >
        Shuffle New Board
      </button>
    </div>
  );
}

export default MemoryCoop;
