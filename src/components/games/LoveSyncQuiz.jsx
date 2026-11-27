import { useState } from "react";

const QUESTIONS = [
  {
    q: "Ideal Friday night together?",
    options: ["Cozy movie & takeout", "Dress up & dinner out", "Late night drive", "Gaming & snacks"],
  },
  {
    q: "Who takes longer to get ready?",
    options: ["Definitely Me", "Definitely Partner", "Both of us", "Neither, we're fast"],
  },
  {
    q: "Best surprise gift?",
    options: ["Handwritten letter", "Favorite food/coffee", "Planned weekend trip", "Cute plushie/flowers"],
  },
  {
    q: "Dream vacation vibe?",
    options: ["Tropical beach resort", "Cozy mountain cabin", "Food tour in Tokyo/Paris", "Road trip adventure"],
  },
  {
    q: "Who says 'I love you' more often?",
    options: ["Me", "Partner", "Equal!", "We say it constantly"],
  },
];

function LoveSyncQuiz({ partnerName = "Partner" }) {
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState("p1"); // p1 | pass | p2 | reveal
  const [p1Pick, setP1Pick] = useState(null);
  const [p2Pick, setP2Pick] = useState(null);
  const [matches, setMatches] = useState(0);

  const current = QUESTIONS[index];

  const handleP1 = (opt) => {
    setP1Pick(opt);
    setPhase("pass");
  };

  const handleP2 = (opt) => {
    setP2Pick(opt);
    if (opt === p1Pick) setMatches((m) => m + 1);
    setPhase("reveal");
  };

  const nextQuestion = () => {
    if (index + 1 >= QUESTIONS.length) {
      setIndex(0);
      setMatches(0);
    } else {
      setIndex((i) => i + 1);
    }
    setP1Pick(null);
    setP2Pick(null);
    setPhase("p1");
  };

  const syncPct = Math.round((matches / (index + (phase === "reveal" ? 1 : 0) || 1)) * 100);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-white/[0.04] border border-white/[0.08] text-xs font-bold">
        <span className="text-[#D98A6C]">
          Question {index + 1}/{QUESTIONS.length}
        </span>
        <span className="text-[#E8D5B7]">Sync Score: {syncPct}%</span>
      </div>

      <div className="glass-card rounded-2xl p-5 text-center space-y-4">
        <h3 className="text-base font-bold text-white">{current.q}</h3>

        {phase === "p1" && (
          <div className="space-y-2">
            <p className="text-xs text-[#D98A6C] font-semibold">
              Player 1 (You): Pick secretly
            </p>
            <div className="grid grid-cols-1 gap-2">
              {current.options.map((opt) => (
                <button
                  key={opt}
                  onClick={() => handleP1(opt)}
                  className="py-2.5 px-4 rounded-xl bg-white/5 hover:bg-[#D98A6C]/20 border border-white/10 hover:border-[#D98A6C]/40 text-xs font-semibold text-white transition-all"
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        )}

        {phase === "pass" && (
          <div className="py-6 space-y-4">
            <p className="text-sm text-[#D3C9BC]">
              Locked in! Pass the phone to <strong className="text-white">{partnerName}</strong>.
            </p>
            <button
              onClick={() => setPhase("p2")}
              className="px-6 py-3 rounded-xl bg-[#D98A6C] hover:bg-[#E2997D] text-white text-xs font-bold"
            >
              I'm {partnerName}, Ready!
            </button>
          </div>
        )}

        {phase === "p2" && (
          <div className="space-y-2">
            <p className="text-xs text-[#E8D5B7] font-semibold">
              {partnerName}: Pick your answer
            </p>
            <div className="grid grid-cols-1 gap-2">
              {current.options.map((opt) => (
                <button
                  key={opt}
                  onClick={() => handleP2(opt)}
                  className="py-2.5 px-4 rounded-xl bg-white/5 hover:bg-amber-500/20 border border-white/10 hover:border-[#E8D5B7]/40 text-xs font-semibold text-white transition-all"
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        )}

        {phase === "reveal" && (
          <div className="space-y-3">
            <div
              className={`py-2 px-4 rounded-xl text-sm font-bold ${
                p1Pick === p2Pick
                  ? "bg-emerald-500/20 text-[#8FA88B] border border-[#8FA88B]/30"
                  : "bg-[#D98A6C]/15 text-[#E8D5B7] border border-[#D98A6C]/25"
              }`}
            >
              {p1Pick === p2Pick ? "In Total Sync! 💕" : "Different Vibes! 😄"}
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <div className="text-[#A69B8D] mb-1">You</div>
                <div className="font-bold text-white">{p1Pick}</div>
              </div>
              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <div className="text-[#A69B8D] mb-1">{partnerName}</div>
                <div className="font-bold text-white">{p2Pick}</div>
              </div>
            </div>
            <button
              onClick={nextQuestion}
              className="w-full py-2.5 rounded-xl bg-[#D98A6C] hover:bg-[#E2997D] text-white text-xs font-bold"
            >
              {index + 1 >= QUESTIONS.length ? "Play Again" : "Next Question"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default LoveSyncQuiz;
