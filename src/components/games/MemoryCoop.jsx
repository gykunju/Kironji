import { useState, useCallback } from "react";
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
import { useGameChannel } from "../../lib/gameSync";
import WinnerModal from "./WinnerModal";

const ICON_MAP = {
  heart: Heart,
  coffee: Coffee,
  moon: Moon,
  sparkles: Sparkles,
  headphones: Headphones,
  mail: Mail,
  sun: Sun,
  compass: Compass,
};

const ICON_KEYS = Object.keys(ICON_MAP);

function createDeck() {
  const doubled = [...ICON_KEYS, ...ICON_KEYS];
  for (let i = doubled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [doubled[i], doubled[j]] = [doubled[j], doubled[i]];
  }
  return doubled.map((key, idx) => ({
    id: idx,
    key,
    flipped: false,
    matched: false,
  }));
}

function MemoryCoop({ isLive = false, roomCode = "" }) {
  const [cards, setCards] = useState(createDeck);
  const [selected, setSelected] = useState([]);
  const [moves, setMoves] = useState(0);
  const [locked, setLocked] = useState(false);

  const applyFlip = useCallback((idx, currCards, currSelected) => {
    const next = currCards.map((c, i) => (i === idx ? { ...c, flipped: true } : c));
    const nextSelected = [...currSelected, idx];
    return { next, nextSelected };
  }, []);

  const handleRemoteEvent = useCallback((payload) => {
    if (payload.type === "sync") {
      setCards(payload.data.cards);
      setSelected(payload.data.selected);
      setMoves(payload.data.moves);
      setLocked(payload.data.locked);
    } else if (payload.type === "reset") {
      setCards(payload.data.cards);
      setSelected([]);
      setMoves(0);
      setLocked(false);
    }
  }, []);

  const { peerCount, sendEvent } = useGameChannel(
    roomCode,
    "memory",
    isLive,
    handleRemoteEvent
  );

  const matchedCount = cards.filter((c) => c.matched).length / 2;
  const allMatched = matchedCount === ICON_KEYS.length;

  const flipCard = (idx) => {
    if (locked || cards[idx].flipped || cards[idx].matched) return;

    const { next, nextSelected } = applyFlip(idx, cards, selected);
    setCards(next);
    setSelected(nextSelected);

    if (nextSelected.length === 2) {
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      setLocked(true);
      if (isLive) {
        sendEvent("sync", { cards: next, selected: nextSelected, moves: nextMoves, locked: true });
      }

      const [first, second] = nextSelected;
      if (next[first].key === next[second].key) {
        setTimeout(() => {
          const matchedCards = next.map((c, i) =>
            i === first || i === second ? { ...c, matched: true } : c
          );
          setCards(matchedCards);
          setSelected([]);
          setLocked(false);
          if (isLive) {
            sendEvent("sync", { cards: matchedCards, selected: [], moves: nextMoves, locked: false });
          }
        }, 300);
      } else {
        setTimeout(() => {
          const resetCards = next.map((c, i) =>
            i === first || i === second ? { ...c, flipped: false } : c
          );
          setCards(resetCards);
          setSelected([]);
          setLocked(false);
          if (isLive) {
            sendEvent("sync", { cards: resetCards, selected: [], moves: nextMoves, locked: false });
          }
        }, 650);
      }
    } else if (isLive) {
      sendEvent("sync", { cards: next, selected: nextSelected, moves, locked: false });
    }
  };

  const reset = () => {
    const fresh = createDeck();
    setCards(fresh);
    setSelected([]);
    setMoves(0);
    setLocked(false);
    if (isLive) sendEvent("reset", { cards: fresh });
  };

  return (
    <div className="space-y-4">
      {isLive && (
        <div className="text-center">
          <span
            className="px-3 py-1 rounded-full text-xs font-bold inline-block"
            style={{
              backgroundColor: peerCount > 0 ? "#22A06B" : "#FFE066",
              color: peerCount > 0 ? "#FFFFFF" : "#18181B",
            }}
          >
            {peerCount > 0 ? "Co-op Board Synced" : "Waiting for Partner..."}
          </span>
        </div>
      )}

      <div
        className="flex items-center justify-between text-xs font-bold px-3.5 py-2.5 rounded-2xl border"
        style={{ backgroundColor: "var(--bg-inset)", borderColor: "var(--border-card)" }}
      >
        <span className="text-[#22A06B]">
          Co-op Goal: {matchedCount}/{ICON_KEYS.length} Pairs
        </span>
        <span style={{ color: "var(--text-main)" }}>Team Moves: {moves}</span>
      </div>

      {allMatched && (
        <div className="text-center py-3 rounded-2xl bg-[#22A06B] text-white text-sm font-bold">
          Team Victory in {moves} moves!
        </div>
      )}

      <div className="grid grid-cols-4 gap-2.5">
        {cards.map((card, idx) => {
          const visible = card.flipped || card.matched;
          const CardIcon = ICON_MAP[card.key] || Heart;
          return (
            <button
              key={card.id}
              onClick={() => flipCard(idx)}
              className="aspect-square rounded-2xl font-bold flex items-center justify-center border transition-all duration-300"
              style={{
                backgroundColor: card.matched
                  ? "#74D680"
                  : visible
                  ? "#FFE0E0"
                  : "var(--bg-inset)",
                borderColor: "var(--border-card)",
                color: card.matched || visible ? "#18181B" : "var(--text-muted)",
              }}
            >
              {visible ? <CardIcon size={24} /> : "?"}
            </button>
          );
        })}
      </div>

      <button
        onClick={reset}
        className="w-full py-2.5 rounded-full text-white text-xs font-bold tactile-btn"
        style={{ backgroundColor: "#18181B" }}
      >
        Shuffle New Board
      </button>

      <WinnerModal
        open={allMatched}
        title="Team Victory! 🎉"
        subtitle={`You & your partner cleared all ${ICON_KEYS.length} pairs in ${moves} moves!`}
        onPlayAgain={reset}
      />
    </div>
  );
}

export default MemoryCoop;
