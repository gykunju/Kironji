import { useState } from "react";

const ROWS = 6;
const COLS = 7;

function createBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

function checkWinner(board) {
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const player = board[r][c];
      if (!player) continue;
      for (const [dr, dc] of dirs) {
        const line = [[r, c]];
        for (let i = 1; i < 4; i++) {
          const nr = r + dr * i;
          const nc = c + dc * i;
          if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS || board[nr][nc] !== player) {
            break;
          }
          line.push([nr, nc]);
        }
        if (line.length === 4) return { winner: player, line };
      }
    }
  }
  if (board[0].every((cell) => cell !== null)) return { winner: "draw", line: [] };
  return null;
}

function ConnectFour({ partnerName = "Partner" }) {
  const [board, setBoard] = useState(createBoard);
  const [turn, setTurn] = useState(1); // 1 = Rose (You), 2 = Amber (Partner/Bot)
  const [vsBot, setVsBot] = useState(false);
  const [scores, setScores] = useState({ p1: 0, p2: 0 });
  const [result, setResult] = useState(null);

  const dropDisc = (col, currentBoard = board, currentTurn = turn) => {
    if (result) return;
    let targetRow = -1;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (!currentBoard[r][col]) {
        targetRow = r;
        break;
      }
    }
    if (targetRow === -1) return;

    const next = currentBoard.map((row) => [...row]);
    next[targetRow][col] = currentTurn;
    setBoard(next);

    const win = checkWinner(next);
    if (win) {
      setResult(win);
      if (win.winner === 1) setScores((s) => ({ ...s, p1: s.p1 + 1 }));
      if (win.winner === 2) setScores((s) => ({ ...s, p2: s.p2 + 1 }));
      return;
    }

    const nextTurn = currentTurn === 1 ? 2 : 1;
    setTurn(nextTurn);

    if (vsBot && nextTurn === 2) {
      setTimeout(() => {
        const validCols = [];
        for (let c = 0; c < COLS; c++) {
          if (!next[0][c]) validCols.push(c);
        }
        if (validCols.length === 0) return;
        const randomCol = validCols[Math.floor(Math.random() * validCols.length)];
        dropDisc(randomCol, next, 2);
      }, 350);
    }
  };

  const resetBoard = () => {
    setBoard(createBoard());
    setTurn(1);
    setResult(null);
  };

  const isWinningCell = (r, c) =>
    result?.line?.some(([wr, wc]) => wr === r && wc === c);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex gap-2">
          <button
            onClick={() => {
              setVsBot(false);
              resetBoard();
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
              !vsBot
                ? "bg-[#D98A6C]/20 border-[#D98A6C] text-[#E8D5B7]"
                : "bg-white/5 border-white/10 text-[#A69B8D]"
            }`}
          >
            Pass & Play (2P)
          </button>
          <button
            onClick={() => {
              setVsBot(true);
              resetBoard();
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
              vsBot
                ? "bg-violet-500/20 border-violet-400 text-violet-200"
                : "bg-white/5 border-white/10 text-[#A69B8D]"
            }`}
          >
            Solo vs Bot
          </button>
        </div>

        <div className="flex items-center gap-3 text-xs font-bold">
          <span className="text-[#D98A6C]">You: {scores.p1}</span>
          <span className="text-slate-500">·</span>
          <span className="text-[#E8D5B7]">
            {vsBot ? "Bot" : partnerName}: {scores.p2}
          </span>
        </div>
      </div>

      {/* Turn / Winner Banner */}
      <div className="text-center py-2 px-4 rounded-2xl bg-white/[0.04] border border-white/[0.08] text-sm font-bold">
        {result ? (
          result.winner === "draw" ? (
            <span className="text-[#EDE5DA]">It's a Draw! 🤝</span>
          ) : (
            <span className={result.winner === 1 ? "text-[#D98A6C]" : "text-[#E8D5B7]"}>
              {result.winner === 1 ? "You Win! 🎉" : `${vsBot ? "Bot" : partnerName} Wins! 🏆`}
            </span>
          )
        ) : (
          <span className={turn === 1 ? "text-[#D98A6C]" : "text-[#E8D5B7]"}>
            {turn === 1 ? "Your Turn (Rose)" : `${vsBot ? "Bot" : partnerName}'s Turn (Gold)`}
          </span>
        )}
      </div>

      {/* Board */}
      <div className="bg-[#1B1613] p-3 rounded-3xl border border-white/10 shadow-2xl">
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {board.map((row, r) =>
            row.map((cell, c) => (
              <button
                key={`${r}-${c}`}
                onClick={() => (!vsBot || turn === 1) && dropDisc(c)}
                className={`aspect-square rounded-full border transition-all duration-200 flex items-center justify-center ${
                  cell === 1
                    ? "bg-gradient-to-br from-rose-400 to-pink-600 border-rose-300 shadow-lg shadow-black/30"
                    : cell === 2
                    ? "bg-gradient-to-br from-amber-300 to-amber-500 border-amber-200 shadow-lg shadow-amber-500/30"
                    : "bg-[#14110F] border-white/10 hover:border-white/25"
                } ${isWinningCell(r, c) ? "ring-2 ring-white scale-105" : ""}`}
              />
            ))
          )}
        </div>
      </div>

      <button
        onClick={resetBoard}
        className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold transition-all"
      >
        New Round
      </button>
    </div>
  );
}

export default ConnectFour;
