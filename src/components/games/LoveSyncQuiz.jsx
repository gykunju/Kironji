import { useState } from "react";
import WinnerModal from "./WinnerModal";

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
  const [showFinalModal, setShowFinalModal] = useState(false);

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

  const resetQuiz = () => {
    setIndex(0);
    setMatches(0);
    setP1Pick(null);
    setP2Pick(null);
    setPhase("p1");
    setShowFinalModal(false);
  };

  const nextQuestion = () => {
    if (index + 1 >= QUESTIONS.length) {
      setShowFinalModal(true);
      return;
    }
    setIndex((i) => i + 1);
    setP1Pick(null);
    setP2Pick(null);
    setPhase("p1");
  };

  const syncPct = Math.round((matches / (index + (phase === "reveal" ? 1 : 0) || 1)) * 100);

  return (
    <div className="space-y-4">
      <div
        className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl border text-xs font-bold"
        style={{
          backgroundColor: "var(--bg-card)",
          borderColor: "var(--border-card)",
        }}
      >
        <span className="text-[#FF6B6B]">
          Question {index + 1}/{QUESTIONS.length}
        </span>
        <span style={{ color: "var(--text-main)" }}>Sync Score: {syncPct}%</span>
      </div>

      <div className="glass-card rounded-2xl p-5 text-center space-y-4">
        <h3 className="text-base font-bold" style={{ color: "var(--text-main)" }}>
          {current.q}
        </h3>

        {phase === "p1" && (
          <div className="space-y-2">
            <p className="text-xs text-[#FF6B6B] font-semibold">
              You: Pick secretly
            </p>
            <div className="grid grid-cols-1 gap-2">
              {current.options.map((opt) => (
                <button
                  key={opt}
                  onClick={() => handleP1(opt)}
                  className="py-2.5 px-4 rounded-xl border text-xs font-semibold transition-all hover:border-[#FF6B6B]"
                  style={{
                    backgroundColor: "var(--bg-input)",
                    borderColor: "var(--border-card)",
                    color: "var(--text-main)",
                  }}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        )}

        {phase === "pass" && (
          <div className="py-6 space-y-4">
            <p className="text-sm" style={{ color: "var(--text-muted)" }}>
              Locked in! Pass the phone to{" "}
              <strong style={{ color: "var(--text-main)" }}>{partnerName}</strong>.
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
            <p className="text-xs text-[#D98A6C] font-semibold">
              {partnerName}: Pick your answer
            </p>
            <div className="grid grid-cols-1 gap-2">
              {current.options.map((opt) => (
                <button
                  key={opt}
                  onClick={() => handleP2(opt)}
                  className="py-2.5 px-4 rounded-xl border text-xs font-semibold transition-all hover:border-[#D98A6C]"
                  style={{
                    backgroundColor: "var(--bg-input)",
                    borderColor: "var(--border-card)",
                    color: "var(--text-main)",
                  }}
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
              className={`py-2 px-4 rounded-xl text-sm font-bold border ${
                p1Pick === p2Pick
                  ? "bg-emerald-500/20 text-emerald-600 dark:text-[#8FA88B] border-[#8FA88B]/40"
                  : "bg-[#D98A6C]/15 text-[#D98A6C] border-[#D98A6C]/35"
              }`}
            >
              {p1Pick === p2Pick ? "In Total Sync! 💕" : "Different Vibes! 😄"}
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div
                className="p-3 rounded-xl border"
                style={{
                  backgroundColor: "var(--bg-input)",
                  borderColor: "var(--border-card)",
                }}
              >
                <div className="mb-1" style={{ color: "var(--text-muted)" }}>
                  You
                </div>
                <div className="font-bold" style={{ color: "var(--text-main)" }}>
                  {p1Pick}
                </div>
              </div>
              <div
                className="p-3 rounded-xl border"
                style={{
                  backgroundColor: "var(--bg-input)",
                  borderColor: "var(--border-card)",
                }}
              >
                <div className="mb-1" style={{ color: "var(--text-muted)" }}>
                  {partnerName}
                </div>
                <div className="font-bold" style={{ color: "var(--text-main)" }}>
                  {p2Pick}
                </div>
              </div>
            </div>
            <button
              onClick={nextQuestion}
              className="w-full py-2.5 rounded-xl bg-[#D98A6C] hover:bg-[#E2997D] text-white text-xs font-bold"
            >
              {index + 1 >= QUESTIONS.length ? "See Final Sync Score!" : "Next Question"}
            </button>
          </div>
        )}
      </div>

      <WinnerModal
        open={showFinalModal}
        title={`${syncPct}% Love Sync!`}
        subtitle={`You and ${partnerName} matched on ${matches} out of ${QUESTIONS.length} questions.`}
        onPlayAgain={resetQuiz}
        onClose={() => setShowFinalModal(false)}
      />
    </div>
  );
}

export default LoveSyncQuiz;
