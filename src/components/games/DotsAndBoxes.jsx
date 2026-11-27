import { useState, useCallback } from "react";
import { useGameChannel } from "../../lib/gameSync";
import WinnerModal from "./WinnerModal";

const SIZE = 4; // 4x4 dots => 3x3 boxes

function createInitialState() {
  return {
    hLines: Array.from({ length: SIZE }, () => Array(SIZE - 1).fill(0)),
    vLines: Array.from({ length: SIZE - 1 }, () => Array(SIZE).fill(0)),
    boxes: Array.from({ length: SIZE - 1 }, () => Array(SIZE - 1).fill(0)),
    turn: 1,
    scores: { 1: 0, 2: 0 },
  };
}

function DotsAndBoxes({
  partnerName = "Partner",
  isLive = false,
  roomCode = "",
  playerRole = 1,
}) {
  const [game, setGame] = useState(createInitialState);

  const handleRemoteEvent = useCallback((payload) => {
    if (payload.type === "sync") {
      setGame(payload.data);
    } else if (payload.type === "reset") {
      setGame(createInitialState());
    }
  }, []);

  const { peerCount, sendEvent } = useGameChannel(
    roomCode,
    "dots",
    isLive,
    handleRemoteEvent
  );

  const checkCompletedBoxes = (hLines, vLines, boxes, player) => {
    let gained = 0;
    const nextBoxes = boxes.map((r) => [...r]);
    for (let r = 0; r < SIZE - 1; r++) {
      for (let c = 0; c < SIZE - 1; c++) {
        if (
          nextBoxes[r][c] === 0 &&
          hLines[r][c] &&
          hLines[r + 1][c] &&
          vLines[r][c] &&
          vLines[r][c + 1]
        ) {
          nextBoxes[r][c] = player;
          gained += 1;
        }
      }
    }
    return { nextBoxes, gained };
  };

  const clickLine = (type, r, c) => {
    if (isLive && game.turn !== playerRole) return;
    if (type === "h" && game.hLines[r][c]) return;
    if (type === "v" && game.vLines[r][c]) return;

    const nextH = game.hLines.map((row) => [...row]);
    const nextV = game.vLines.map((row) => [...row]);
    if (type === "h") nextH[r][c] = game.turn;
    else nextV[r][c] = game.turn;

    const { nextBoxes, gained } = checkCompletedBoxes(
      nextH,
      nextV,
      game.boxes,
      game.turn
    );

    const nextGame = {
      hLines: nextH,
      vLines: nextV,
      boxes: nextBoxes,
      turn: gained > 0 ? game.turn : game.turn === 1 ? 2 : 1,
      scores: {
        ...game.scores,
        [game.turn]: game.scores[game.turn] + gained,
      },
    };
    setGame(nextGame);
    if (isLive) sendEvent("sync", nextGame);
  };

  const totalBoxes = (SIZE - 1) * (SIZE - 1);
  const finished = game.scores[1] + game.scores[2] === totalBoxes;
  const myRole = isLive ? playerRole : 1;
  const otherRole = myRole === 1 ? 2 : 1;
  const myScore = game.scores[myRole];
  const otherScore = game.scores[otherRole];
  const winnerTitle =
    myScore > otherScore
      ? "You Win! 🎉"
      : otherScore > myScore
      ? `${partnerName} Wins!`
      : "It's a Tie!";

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
            {peerCount > 0 ? "Partner Connected" : "Waiting for Partner..."}
          </span>
        </div>
      )}
      <div className="flex items-center justify-between text-xs font-bold px-3.5 py-2.5 rounded-2xl border" style={{ backgroundColor: "var(--bg-inset)", borderColor: "var(--border-card)" }}>
        <span className="text-[#FF6B6B]">You: {myScore}</span>
        <span style={{ color: "var(--text-main)" }}>
          {finished
            ? winnerTitle
            : game.turn === myRole
            ? "Your Turn"
            : `${partnerName}'s Turn`}
        </span>
        <span className="text-[#4D96FF]">
          {partnerName}: {otherScore}
        </span>
      </div>

      {/* 4x4 Dot Grid */}
      <div className="flex flex-col items-center py-2 select-none">
        {Array.from({ length: SIZE }).map((_, r) => (
          <div key={r} className="flex flex-col items-center">
            {/* Row of dots & horizontal lines */}
            <div className="flex items-center">
              {Array.from({ length: SIZE }).map((__, c) => (
                <div key={c} className="flex items-center">
                  <div
                    className="w-3.5 h-3.5 rounded-full"
                    style={{ backgroundColor: "var(--text-main)" }}
                  />
                  {c < SIZE - 1 && (
                    <button
                      type="button"
                      onClick={() => clickLine("h", r, c)}
                      className="w-14 sm:w-16 h-3 rounded-full mx-0.5 transition-all"
                      style={{
                        backgroundColor:
                          game.hLines[r][c] === 1
                            ? "#FF6B6B"
                            : game.hLines[r][c] === 2
                            ? "#4D96FF"
                            : "var(--border-card)",
                      }}
                    />
                  )}
                </div>
              ))}
            </div>

            {/* Row of vertical lines & boxes */}
            {r < SIZE - 1 && (
              <div className="flex items-center my-0.5">
                {Array.from({ length: SIZE }).map((__, c) => (
                  <div key={c} className="flex items-center">
                    <button
                      type="button"
                      onClick={() => clickLine("v", r, c)}
                      className="w-3 h-14 sm:h-16 rounded-full transition-all"
                      style={{
                        backgroundColor:
                          game.vLines[r][c] === 1
                            ? "#FF6B6B"
                            : game.vLines[r][c] === 2
                            ? "#4D96FF"
                            : "var(--border-card)",
                      }}
                    />
                    {c < SIZE - 1 && (
                      <div
                        className="w-14 sm:w-16 h-14 sm:h-16 mx-0.5 rounded-xl flex items-center justify-center text-xs font-extrabold"
                        style={{
                          backgroundColor:
                            game.boxes[r][c] === myRole
                              ? "rgba(255, 107, 107, 0.25)"
                              : game.boxes[r][c] === otherRole
                              ? "rgba(77, 150, 255, 0.25)"
                              : "transparent",
                          color: "var(--text-main)",
                        }}
                      >
                        {game.boxes[r][c] === myRole ? "YOU" : game.boxes[r][c] === otherRole ? partnerName[0] : ""}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      <button
        onClick={() => {
          setGame(createInitialState());
          if (isLive) sendEvent("reset");
        }}
        className="w-full py-2.5 rounded-full text-xs font-bold text-white tactile-btn"
        style={{ backgroundColor: "#18181B" }}
      >
        Reset Board
      </button>

      <WinnerModal
        open={finished}
        title={winnerTitle}
        subtitle={`Final Score: You ${myScore} — ${partnerName} ${otherScore}`}
        onPlayAgain={() => {
          setGame(createInitialState());
          if (isLive) sendEvent("reset");
        }}
      />
    </div>
  );
}

export default DotsAndBoxes;
