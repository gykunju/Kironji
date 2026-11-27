import { useState } from "react";

const DECK = [
  { clue: "🦁 👑 🌅", answer: "The Lion King", category: "Movie" },
  { clue: "🚢 🧊 💔", answer: "Titanic", category: "Movie" },
  { clue: "🕷️ 🧑 🕸️", answer: "Spider-Man", category: "Movie" },
  { clue: "👩‍🚀 🚀 🪐", answer: "Interstellar", category: "Movie" },
  { clue: "🐀 👨‍🍳 🗼", answer: "Ratatouille", category: "Movie" },
  { clue: "☂️ ☔ 💜", answer: "Umbrella", category: "Song" },
  { clue: "🌃 🌟 ✨", answer: "Starboy", category: "Song" },
  { clue: "💍 👸 🐝", answer: "Single Ladies", category: "Song" },
];

function EmojiCharades() {
  const [index, setIndex] = useState(0);
  const [guess, setGuess] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [score, setScore] = useState(0);
  const [customMode, setCustomMode] = useState(false);
  const [customClue, setCustomClue] = useState("");
  const [customAnswer, setCustomAnswer] = useState("");
  const [activeCustom, setActiveCustom] = useState(null);

  const current = activeCustom || DECK[index];

  const handleGuess = (e) => {
    e.preventDefault();
    if (!guess.trim()) return;
    if (guess.trim().toLowerCase() === current.answer.toLowerCase()) {
      setScore((s) => s + 1);
      setRevealed(true);
    } else {
      setRevealed(true);
    }
  };

  const nextCard = () => {
    setActiveCustom(null);
    setIndex((i) => (i + 1) % DECK.length);
    setGuess("");
    setRevealed(false);
  };

  const createCustom = (e) => {
    e.preventDefault();
    if (!customClue.trim() || !customAnswer.trim()) return;
    setActiveCustom({
      clue: customClue.trim(),
      answer: customAnswer.trim(),
      category: "Partner Clue",
    });
    setCustomClue("");
    setCustomAnswer("");
    setCustomMode(false);
    setGuess("");
    setRevealed(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          onClick={() => setCustomMode(!customMode)}
          className="px-3 py-1.5 rounded-full text-xs font-bold border"
          style={{
            backgroundColor: "var(--bg-inset)",
            borderColor: "var(--border-card)",
            color: "var(--text-main)",
          }}
        >
          {customMode ? "Back to Deck" : "Create Clue for Partner"}
        </button>
        <span className="text-xs font-bold px-3 py-1 rounded-full bg-[#FFE066] text-[#18181B]">
          Score: {score}
        </span>
      </div>

      {customMode ? (
        <form onSubmit={createCustom} className="space-y-3">
          <input
            type="text"
            required
            value={customClue}
            onChange={(e) => setCustomClue(e.target.value)}
            placeholder="Paste 3-5 emojis (e.g., 🍝 🕯️ 🐶)"
            className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
            style={{
              backgroundColor: "var(--bg-input)",
              borderColor: "var(--border-card)",
              color: "var(--text-main)",
            }}
          />
          <input
            type="text"
            required
            value={customAnswer}
            onChange={(e) => setCustomAnswer(e.target.value)}
            placeholder="Secret movie or song title"
            className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
            style={{
              backgroundColor: "var(--bg-input)",
              borderColor: "var(--border-card)",
              color: "var(--text-main)",
            }}
          />
          <button
            type="submit"
            className="w-full py-2.5 rounded-full text-xs font-bold text-white tactile-btn"
            style={{ backgroundColor: "#18181B" }}
          >
            Hand Phone to Partner
          </button>
        </form>
      ) : (
        <div className="space-y-4 text-center">
          <div
            className="rounded-3xl p-6 border"
            style={{
              backgroundColor: "var(--bg-inset)",
              borderColor: "var(--border-card)",
            }}
          >
            <span className="text-[10px] font-bold uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-[#FFE066] text-[#18181B]">
              {current.category}
            </span>
            <div className="text-4xl sm:text-5xl tracking-widest my-5">{current.clue}</div>
            {revealed && (
              <p className="text-base font-extrabold text-[#22A06B]">
                Answer: {current.answer}
              </p>
            )}
          </div>

          {!revealed ? (
            <form onSubmit={handleGuess} className="flex gap-2">
              <input
                type="text"
                value={guess}
                onChange={(e) => setGuess(e.target.value)}
                placeholder="Type your guess..."
                className="flex-1 rounded-full border px-4 py-2.5 text-sm outline-none"
                style={{
                  backgroundColor: "var(--bg-input)",
                  borderColor: "var(--border-card)",
                  color: "var(--text-main)",
                }}
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-full text-xs font-bold text-white tactile-btn"
                style={{ backgroundColor: "#18181B" }}
              >
                Guess
              </button>
            </form>
          ) : (
            <button
              onClick={nextCard}
              className="w-full py-2.5 rounded-full text-xs font-bold text-white tactile-btn"
              style={{ backgroundColor: "#18181B" }}
            >
              Next Clue →
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default EmojiCharades;
