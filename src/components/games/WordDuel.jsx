import { useState, useEffect, useRef, useCallback } from "react";
import WinnerModal from "./WinnerModal";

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
  const [modalDismissed, setModalDismissed] = useState(false);
  const mobileInputRef = useRef(null);

  const handleKey = useCallback(
    (key) => {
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
          setModalDismissed(false);
        } else if (nextGuesses.length >= 6) {
          setStatus("lost");
          setModalDismissed(false);
        }
        return;
      }
      if (/^[A-Z]$/.test(key) && current.length < 5) {
        setCurrent((c) => c + key);
      }
    },
    [status, current, target, guesses]
  );

  useEffect(() => {
    const onKeyDown = (e) => {
      if (showCustomModal || status !== "playing") return;
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) {
        if (e.target !== mobileInputRef.current) return;
      }
      if (e.key === "Backspace") {
        e.preventDefault();
        handleKey("⌫");
      } else if (e.key === "Enter") {
        e.preventDefault();
        handleKey("ENTER");
      } else if (/^[a-zA-Z]$/.test(e.key)) {
        handleKey(e.key.toUpperCase());
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleKey, showCustomModal, status]);

  const startRandom = () => {
    setTarget(WORD_BANK[Math.floor(Math.random() * WORD_BANK.length)]);
    setGuesses([]);
    setCurrent("");
    setStatus("playing");
    setModalDismissed(false);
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
    setModalDismissed(false);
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          onClick={() => setShowCustomModal(true)}
          className="px-3 py-1.5 rounded-xl bg-[#D98A6C]/20 border border-[#D98A6C]/40 text-xs font-bold"
          style={{ color: "var(--text-main)" }}
        >
          ✍️ Set Secret Word
        </button>
        <button
          onClick={() => mobileInputRef.current?.focus()}
          className="px-3 py-1.5 rounded-xl border text-xs font-bold"
          style={{
            backgroundColor: "var(--bg-inset)",
            borderColor: "var(--border-card)",
            color: "var(--text-main)",
          }}
        >
          ⌨️ Pop Keyboard
        </button>
        <button
          onClick={startRandom}
          className="px-3 py-1.5 rounded-xl border text-xs font-bold"
          style={{
            backgroundColor: "var(--bg-inset)",
            borderColor: "var(--border-card)",
            color: "var(--text-main)",
          }}
        >
          New Word
        </button>
      </div>

      {/* Hidden input for mobile OS keyboard */}
      <input
        ref={mobileInputRef}
        type="text"
        value=""
        onChange={(e) => {
          const val = e.target.value.toUpperCase().replace(/[^A-Z]/g, "");
          if (val) {
            val.split("").forEach((ch) => handleKey(ch));
          }
        }}
        aria-label="Word Duel Keyboard Input"
        className="sr-only"
      />

      {status !== "playing" && (
        <div
          className={`text-center py-2.5 px-4 rounded-2xl text-sm font-bold border ${
            status === "won"
              ? "bg-emerald-500/20 border-[#8FA88B]/40 text-emerald-600 dark:text-[#8FA88B]"
              : "bg-[#D98A6C]/20 border-[#D98A6C]/40 text-[#D98A6C]"
          }`}
        >
          {status === "won"
            ? `Nailed it in ${guesses.length}/6! 🎉`
            : `Out of tries! The word was ${target}`}
        </div>
      )}

      {/* 6x5 Grid */}
      <div
        onClick={() => mobileInputRef.current?.focus()}
        className="flex flex-col items-center gap-1.5 cursor-pointer"
      >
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
                let cellStyle = {
                  backgroundColor: ch !== " " ? "var(--bg-inset)" : "var(--bg-input)",
                  borderColor: ch !== " " ? "#D98A6C" : "var(--border-card)",
                  color: "var(--text-main)",
                };
                if (state === "correct") {
                  cellStyle = { backgroundColor: "#22C55E", borderColor: "#16A34A", color: "#FFFFFF" };
                } else if (state === "present") {
                  cellStyle = { backgroundColor: "#F59E0B", borderColor: "#D97706", color: "#18181B" };
                } else if (state === "absent") {
                  cellStyle = { backgroundColor: "#52525B", borderColor: "#3F3F46", color: "#FAFAFA" };
                }

                return (
                  <div
                    key={c}
                    style={cellStyle}
                    className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl border-2 flex items-center justify-center text-lg font-extrabold transition-all"
                  >
                    {ch.trim()}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      {/* On-screen Keyboard */}
      <div className="space-y-1.5 pt-1">
        {KEYBOARD_ROWS.map((row, idx) => (
          <div key={idx} className="flex justify-center gap-1">
            {row.map((k) => {
              const state = keyColors[k];
              let keyStyle = {
                backgroundColor: "var(--bg-inset)",
                color: "var(--text-main)",
                borderColor: "var(--border-card)",
              };
              if (state === "correct") {
                keyStyle = { backgroundColor: "#22C55E", color: "#FFFFFF", borderColor: "#16A34A" };
              } else if (state === "present") {
                keyStyle = { backgroundColor: "#F59E0B", color: "#18181B", borderColor: "#D97706" };
              } else if (state === "absent") {
                keyStyle = { backgroundColor: "#52525B", color: "#D4D4D8", borderColor: "#3F3F46" };
              }
              return (
                <button
                  type="button"
                  key={k}
                  onClick={() => handleKey(k)}
                  style={keyStyle}
                  className={`h-10 rounded-lg font-bold text-xs border transition-all active:scale-95 ${
                    k === "ENTER" || k === "⌫" ? "px-2.5" : "flex-1 max-w-[34px]"
                  }`}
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
            className="glass-card rounded-3xl p-6 w-full max-w-sm space-y-4"
            style={{ backgroundColor: "var(--bg-modal)" }}
          >
            <h3 className="text-lg font-bold" style={{ color: "var(--text-main)" }}>
              Set a 5-Letter Secret Word
            </h3>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              Type a 5-letter word, then pass the phone to your partner to guess!
            </p>
            <input
              type="text"
              maxLength={5}
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value.toUpperCase())}
              placeholder="e.g., KISSY"
              className="themed-input w-full rounded-xl px-4 py-3 text-center text-lg font-bold tracking-widest uppercase"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowCustomModal(false)}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold"
                style={{ backgroundColor: "var(--bg-inset)", color: "var(--text-main)" }}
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

      <WinnerModal
        open={status !== "playing" && !modalDismissed}
        title={status === "won" ? "Word Solved!" : "Out of Tries!"}
        subtitle={
          status === "won"
            ? `You guessed "${target}" in ${guesses.length}/6 tries!`
            : `The secret word was "${target}". Try another round!`
        }
        onPlayAgain={startRandom}
        onClose={() => setModalDismissed(true)}
      />
    </div>
  );
}

export default WordDuel;
