import { useState } from "react";

const WORD_BANK = [
  "HEART",
  "LOVER",
  "SWEET",
  "DATES",
  "SMILE",
  "DREAM",
  "COZY",
  "PIZZA",
  "PASTA",
  "MAGIC",
  "STARS",
  "HONEY",
  "DANCE",
  "SHINE",
].filter((w) => w.length === 5);

const KEYBOARD_ROWS = [
  ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
  ["ENTER", "Z", "X", "C", "V", "B", "N", "M", "⌫"],
];

function evaluateGuess(guess, target) {
  const result = Array(5).fill("absent");
  const targetArr = target.split("");
  const guessArr = guess.split("");

  guessArr.forEach((ch, i) => {
    if (ch === targetArr[i]) {
      result[i] = "correct";
      targetArr[i] = null;
    }
  });

  guessArr.forEach((ch, i) => {
    if (result[i] === "correct") return;
    const idx = targetArr.indexOf(ch);
    if (idx !== -1) {
      result[i] = "present";
      targetArr[idx] = null;
    }
  });
  return result;
}

function WordDuel() {
  const [target, setTarget] = useState(
    () => WORD_BANK[Math.floor(Math.random() * WORD_BANK.length)]
  );
  const [guesses, setGuesses] = useState([]);
  const [current, setCurrent] = useState("");
  const [status, setStatus] = useState("playing"); // playing | won | lost
  const [customInput, setCustomInput] = useState("");
  const [showCustomModal, setShowCustomModal] = useState(false);

  const handleKey = (key) => {
    if (status !== "playing") return;
    if (key === "⌫") {
      setCurrent((c) => c.slice(0, -1));
      return;
    }
    if (key === "ENTER") {
      if (current.length !== 5) return;
      const evalRes = evaluateGuess(current, target);
      const nextGuesses = [...guesses, { word: current, eval: evalRes }];
      setGuesses(nextGuesses);
      setCurrent("");

      if (current === target) {
        setStatus("won");
      } else if (nextGuesses.length >= 6) {
        setStatus("lost");
      }
      return;
    }
    if (/^[A-Z]$/.test(key) && current.length < 5) {
      setCurrent((c) => c + key);
    }
  };

  const startRandom = () => {
    setTarget(WORD_BANK[Math.floor(Math.random() * WORD_BANK.length)]);
    setGuesses([]);
    setCurrent("");
    setStatus("playing");
  };

  const setCustomWord = (e) => {
    e.preventDefault();
    const clean = customInput.trim().toUpperCase().replace(/[^A-Z]/g, "");
    if (clean.length !== 5) {
      alert("Please enter a 5-letter word!");
      return;
    }
    setTarget(clean);
    setGuesses([]);
    setCurrent("");
    setStatus("playing");
    setCustomInput("");
    setShowCustomModal(false);
  };

  const keyColors = {};
  guesses.forEach(({ word, eval: ev }) => {
    word.split("").forEach((ch, idx) => {
      const state = ev[idx];
      if (state === "correct") keyColors[ch] = "correct";
      else if (state === "present" && keyColors[ch] !== "correct")
        keyColors[ch] = "present";
      else if (!keyColors[ch]) keyColors[ch] = "absent";
    });
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          onClick={() => setShowCustomModal(true)}
          className="px-3 py-1.5 rounded-xl bg-[#D98A6C]/20 border border-[#D98A6C]/30 text-[#E8D5B7] text-xs font-bold"
        >
          ✍️ Set Secret Word for Partner
        </button>
        <button
          onClick={startRandom}
          className="px-3 py-1.5 rounded-xl bg-white/10 text-[#EDE5DA] text-xs font-bold"
        >
          New Random Word
        </button>
      </div>

      {status !== "playing" && (
        <div
          className={`text-center py-2.5 px-4 rounded-2xl text-sm font-bold border ${
            status === "won"
              ? "bg-emerald-500/20 border-[#8FA88B]/30 text-[#8FA88B]"
              : "bg-[#D98A6C]/20 border-[#D98A6C]/30 text-[#D98A6C]"
          }`}
        >
          {status === "won"
            ? `Nailed it in ${guesses.length}/6! 🎉`
            : `Out of tries! The word was ${target}`}
        </div>
      )}

      {/* 6x5 Grid */}
      <div className="flex flex-col items-center gap-1.5">
        {Array.from({ length: 6 }).map((_, r) => {
          const g = guesses[r];
          const isCurrent = r === guesses.length && status === "playing";
          const letters = g
            ? g.word.split("")
            : isCurrent
            ? current.padEnd(5, " ").split("")
            : Array(5).fill(" ");

          return (
            <div key={r} className="flex gap-1.5">
              {letters.map((ch, c) => {
                const state = g?.eval[c];
                const cellClass =
                  state === "correct"
                    ? "bg-emerald-500 border-[#8FA88B] text-white"
                    : state === "present"
                    ? "bg-amber-500 border-[#E8D5B7] text-slate-950"
                    : state === "absent"
                    ? "bg-white/10 border-white/10 text-[#A69B8D]"
                    : ch !== " "
                    ? "bg-white/[0.08] border-[#D98A6C]/50 text-white"
                    : "bg-white/[0.03] border-white/10 text-white";

                return (
                  <div
                    key={c}
                    className={`w-11 h-11 sm:w-12 sm:h-12 rounded-xl border-2 flex items-center justify-center text-lg font-extrabold transition-all ${cellClass}`}
                  >
                    {ch.trim()}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      {/* Keyboard */}
      <div className="space-y-1.5 pt-1">
        {KEYBOARD_ROWS.map((row, idx) => (
          <div key={idx} className="flex justify-center gap-1">
            {row.map((k) => {
              const state = keyColors[k];
              const bg =
                state === "correct"
                  ? "bg-emerald-500 text-white"
                  : state === "present"
                  ? "bg-amber-500 text-slate-950"
                  : state === "absent"
                  ? "bg-white/5 text-slate-500"
                  : "bg-white/15 text-white hover:bg-white/25";
              return (
                <button
                  key={k}
                  onClick={() => handleKey(k)}
                  className={`h-10 rounded-lg font-bold text-xs transition-all ${
                    k === "ENTER" || k === "⌫" ? "px-2.5" : "flex-1 max-w-[34px]"
                  } ${bg}`}
                >
                  {k}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {showCustomModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={setCustomWord}
            className="glass-card bg-[#1B1613] rounded-3xl p-6 w-full max-w-sm border border-white/10 space-y-4"
          >
            <h3 className="text-lg font-bold text-white">Set a 5-Letter Secret Word</h3>
            <p className="text-xs text-[#A69B8D]">
              Type a 5-letter word, then pass the phone to your partner to guess!
            </p>
            <input
              type="text"
              maxLength={5}
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value.toUpperCase())}
              placeholder="e.g., KISSES -> KISSY"
              className="w-full rounded-xl bg-white/5 border border-white/10 px-4 py-3 text-center text-lg font-bold tracking-widest text-white uppercase outline-none focus:border-[#D98A6C]"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowCustomModal(false)}
                className="flex-1 py-2.5 rounded-xl bg-white/10 text-[#D3C9BC] text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-[#D98A6C] hover:bg-[#E2997D] text-white text-xs font-bold"
              >
                Start Duel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default WordDuel;
