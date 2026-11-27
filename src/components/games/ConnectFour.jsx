import { useState, useCallback } from "react";
import { useGameChannel } from "../../lib/gameSync";
import WinnerModal from "./WinnerModal";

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

function ConnectFour({
  partnerName = "Partner",
  isLive = false,
  roomCode = "",
  playerRole = 1,
}) {
  const [board, setBoard] = useState(createBoard);
  const [turn, setTurn] = useState(1);
  const [vsBot, setVsBot] = useState(false);
  const [scores, setScores] = useState({ p1: 0, p2: 0 });
  const [result, setResult] = useState(null);

  const applyDrop = useCallback((col, player, currentBoard) => {
    let targetRow = -1;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (!currentBoard[r][col]) {
        targetRow = r;
        break;
      }
    }
    if (targetRow === -1) return null;

    const next = currentBoard.map((row) => [...row]);
    next[targetRow][col] = player;
    return next;
  }, []);

  const handleRemoteEvent = useCallback((payload) => {
    if (payload.type === "move") {
      setBoard((prevBoard) => {
        const next = applyDrop(payload.data.col, payload.data.player, prevBoard);
        if (!next) return prevBoard;
        const win = checkWinner(next);
        if (win) {
          setResult(win);
          if (win.winner === 1) setScores((s) => ({ ...s, p1: s.p1 + 1 }));
          if (win.winner === 2) setScores((s) => ({ ...s, p2: s.p2 + 1 }));
        } else {
          setTurn(payload.data.player === 1 ? 2 : 1);
        }
        return next;
      });
    } else if (payload.type === "reset") {
      setBoard(createBoard());
      setTurn(1);
      setResult(null);
    }
  }, [applyDrop]);

  const { peerCount, sendEvent } = useGameChannel(
    roomCode,
    "connect4",
    isLive,
    handleRemoteEvent
  );

  const dropDisc = (col, currentBoard = board, currentTurn = turn) => {
    if (result) return;
    if (isLive && currentTurn !== playerRole) return;

    const next = applyDrop(col, currentTurn, currentBoard);
    if (!next) return;
    setBoard(next);

    if (isLive) {
      sendEvent("move", { col, player: currentTurn });
    }

    const win = checkWinner(next);
    if (win) {
      setResult(win);
      if (win.winner === 1) setScores((s) => ({ ...s, p1: s.p1 + 1 }));
      if (win.winner === 2) setScores((s) => ({ ...s, p2: s.p2 + 1 }));
      return;
    }

    const nextTurn = currentTurn === 1 ? 2 : 1;
    setTurn(nextTurn);

    if (!isLive && vsBot && nextTurn === 2) {
      setTimeout(() => {
        const validCols = [];
        for (let c = 0; c < COLS; c++) {
          if (!next[0][c]) validCols.push(c);
        }
        if (validCols.length === 0) return;
        const randomCol = validCols[Math.floor(Math.random() * validCols.length)];
        const botNext = applyDrop(randomCol, 2, next);
        if (!botNext) return;
        setBoard(botNext);
        const botWin = checkWinner(botNext);
        if (botWin) {
          setResult(botWin);
          if (botWin.winner === 2) setScores((s) => ({ ...s, p2: s.p2 + 1 }));
        } else {
          setTurn(1);
        }
      }, 350);
    }
  };

  const resetBoard = (broadcast = true) => {
    setBoard(createBoard());
    setTurn(1);
    setResult(null);
    if (isLive && broadcast) sendEvent("reset");
  };

  const myRole = isLive ? playerRole : 1;
  const otherRole = myRole === 1 ? 2 : 1;
  const opponentLabel = !isLive && vsBot ? "Bot" : partnerName;
  const myScore = myRole === 1 ? scores.p1 : scores.p2;
  const otherScore = otherRole === 1 ? scores.p1 : scores.p2;

  const isWinningCell = (r, c) =>
    result?.line?.some(([wr, wc]) => wr === r && wc === c);

  const winnerTitle =
    result?.winner === "draw"
      ? "It's a Draw!"
      : result?.winner === myRole
      ? "You Win! 🎉"
      : `${opponentLabel} Wins!`;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        {isLive ? (
          <span
            className="px-3 py-1 rounded-full text-xs font-bold"
            style={{
              backgroundColor: peerCount > 0 ? "#22A06B" : "#FFE066",
              color: peerCount > 0 ? "#FFFFFF" : "#18181B",
            }}
          >
            {peerCount > 0 ? "Partner Connected" : "Waiting for Partner..."}
          </span>
        ) : (
          <div className="flex gap-2">
            <button
              onClick={() => {
                setVsBot(false);
                resetBoard(false);
              }}
              className="px-3 py-1.5 rounded-full text-xs font-bold border"
              style={{
                backgroundColor: !vsBot ? "#18181B" : "var(--bg-inset)",
                color: !vsBot ? "#FFFFFF" : "var(--text-main)",
                borderColor: "var(--border-card)",
              }}
            >
              Pass & Play
            </button>
            <button
              onClick={() => {
                setVsBot(true);
                resetBoard(false);
              }}
              className="px-3 py-1.5 rounded-full text-xs font-bold border"
              style={{
                backgroundColor: vsBot ? "#18181B" : "var(--bg-inset)",
                color: vsBot ? "#FFFFFF" : "var(--text-main)",
                borderColor: "var(--border-card)",
              }}
            >
              Solo vs Bot
            </button>
          </div>
        )}

        <div className="flex items-center gap-3 text-xs font-bold">
          <span className={myRole === 1 ? "text-[#FF6B6B]" : "text-[#D97706]"}>
            You: {myScore}
          </span>
          <span style={{ color: "var(--text-muted)" }}>·</span>
          <span className={otherRole === 1 ? "text-[#FF6B6B]" : "text-[#4D96FF]"}>
            {opponentLabel}: {otherScore}
          </span>
        </div>
      </div>

      {/* Turn / Winner Banner */}
      <div
        className="text-center py-2 px-4 rounded-2xl border text-sm font-bold"
        style={{
          backgroundColor: "var(--bg-inset)",
          borderColor: "var(--border-card)",
          color: "var(--text-main)",
        }}
      >
        {result ? (
          winnerTitle
        ) : turn === myRole ? (
          <span className="text-[#22A06B]">Your Turn</span>
        ) : (
          <span style={{ color: "var(--text-muted)" }}>
            {isLive ? `Waiting for ${opponentLabel}'s move...` : `${opponentLabel}'s Turn`}
          </span>
        )}
      </div>

      {/* Board */}
      <div className="bg-[#18181B] p-3 rounded-3xl shadow-lg">
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {board.map((row, r) =>
            row.map((cell, c) => (
              <button
                key={`${r}-${c}`}
                onClick={() => dropDisc(c)}
                className={`aspect-square rounded-full border transition-all duration-200 flex items-center justify-center ${
                  cell === 1
                    ? "bg-[#FF6B6B] border-white/40"
                    : cell === 2
                    ? "bg-[#FFE066] border-white/40"
                    : "bg-[#27272A] border-white/10 hover:border-white/30"
                } ${isWinningCell(r, c) ? "ring-2 ring-white scale-105" : ""}`}
              />
            ))
          )}
        </div>
      </div>

      <button
        onClick={() => resetBoard(true)}
        className="w-full py-2.5 rounded-full text-white text-xs font-bold tactile-btn"
        style={{ backgroundColor: "#18181B" }}
      >
        New Round
      </button>

      <WinnerModal
        open={Boolean(result)}
        title={winnerTitle}
        subtitle={`Score: You ${myScore} — ${opponentLabel} ${otherScore}`}
        onPlayAgain={() => resetBoard(true)}
      />
    </div>
  );
}

export default ConnectFour;
