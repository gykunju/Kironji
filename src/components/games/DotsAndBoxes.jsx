import { useState } from "react";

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

function DotsAndBoxes({ partnerName = "Partner" }) {
  const [game, setGame] = useState(createInitialState);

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

    setGame({
      hLines: nextH,
      vLines: nextV,
      boxes: nextBoxes,
      turn: gained > 0 ? game.turn : game.turn === 1 ? 2 : 1,
      scores: {
        ...game.scores,
        [game.turn]: game.scores[game.turn] + gained,
      },
    });
  };

  const totalBoxes = (SIZE - 1) * (SIZE - 1);
  const finished = game.scores[1] + game.scores[2] === totalBoxes;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs font-bold px-3.5 py-2.5 rounded-2xl border" style={{ backgroundColor: "var(--bg-inset)", borderColor: "var(--border-card)" }}>
        <span className="text-[#FF6B6B]">You: {game.scores[1]}</span>
        <span style={{ color: "var(--text-main)" }}>
          {finished
            ? game.scores[1] > game.scores[2]
              ? "You Win!"
              : `${partnerName} Wins!`
            : game.turn === 1
            ? "Your Turn"
            : `${partnerName}'s Turn`}
        </span>
        <span className="text-[#4D96FF]">
          {partnerName}: {game.scores[2]}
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
                            game.boxes[r][c] === 1
                              ? "rgba(255, 107, 107, 0.25)"
                              : game.boxes[r][c] === 2
                              ? "rgba(77, 150, 255, 0.25)"
                              : "transparent",
                          color: "var(--text-main)",
                        }}
                      >
                        {game.boxes[r][c] === 1 ? "YOU" : game.boxes[r][c] === 2 ? partnerName[0] : ""}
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
        onClick={() => setGame(createInitialState())}
        className="w-full py-2.5 rounded-full text-xs font-bold text-white tactile-btn"
        style={{ backgroundColor: "#18181B" }}
      >
        Reset Board
      </button>
    </div>
  );
}

export default DotsAndBoxes;
