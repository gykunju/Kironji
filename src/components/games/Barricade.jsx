import { useState, useCallback } from "react";
import { ShieldAlert, Footprints } from "lucide-react";
import { useGameChannel } from "../../lib/gameSync";
import WinnerModal from "./WinnerModal";

const SIZE = 7;

function hasPathToGoal(pos, goalRow, barricades) {
  const visited = new Set([`${pos.r},${pos.c}`]);
  const queue = [pos];
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  while (queue.length > 0) {
    const curr = queue.shift();
    if (curr.r === goalRow) return true;
    for (const [dr, dc] of dirs) {
      const nr = curr.r + dr;
      const nc = curr.c + dc;
      const key = `${nr},${nc}`;
      if (
        nr >= 0 &&
        nr < SIZE &&
        nc >= 0 &&
        nc < SIZE &&
        !visited.has(key) &&
        !barricades.has(key)
      ) {
        visited.add(key);
        queue.push({ r: nr, c: nc });
      }
    }
  }
  return false;
}

function createInitialState() {
  return {
    p1: { r: SIZE - 1, c: 3 }, // races to row 0
    p2: { r: 0, c: 3 },        // races to row SIZE - 1
    barricades: new Set(),
    p1Walls: 6,
    p2Walls: 6,
    turn: 1,
    winner: null,
  };
}

function Barricade({
  partnerName = "Partner",
  isLive = false,
  roomCode = "",
  playerRole = 1,
}) {
  const [state, setState] = useState(createInitialState);
  const [actionMode, setActionMode] = useState("move"); // 'move' | 'wall'
  const [vsBot, setVsBot] = useState(false);
  const [hint, setHint] = useState("");

  const handleRemoteEvent = useCallback((payload) => {
    if (payload.type === "sync") {
      const d = payload.data;
      setState({
        p1: d.p1,
        p2: d.p2,
        barricades: new Set(d.barricades),
        p1Walls: d.p1Walls,
        p2Walls: d.p2Walls,
        turn: d.turn,
        winner: d.winner,
      });
    } else if (payload.type === "reset") {
      setState(createInitialState());
      setActionMode("move");
      setHint("");
    }
  }, []);

  const { peerCount, sendEvent } = useGameChannel(
    roomCode,
    "barricade",
    isLive,
    handleRemoteEvent
  );

  const broadcastState = (next) => {
    if (!isLive) return;
    sendEvent("sync", {
      ...next,
      barricades: Array.from(next.barricades),
    });
  };

  const getValidMoves = (playerPos, otherPos, barricades) => {
    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];
    const moves = [];
    for (const [dr, dc] of dirs) {
      const nr = playerPos.r + dr;
      const nc = playerPos.c + dc;
      if (nr < 0 || nr >= SIZE || nc < 0 || nc >= SIZE) continue;
      const key = `${nr},${nc}`;
      if (barricades.has(key)) continue;
      if (nr === otherPos.r && nc === otherPos.c) {
        // Jump over opponent if space behind is free
        const jr = nr + dr;
        const jc = nc + dc;
        if (
          jr >= 0 &&
          jr < SIZE &&
          jc >= 0 &&
          jc < SIZE &&
          !barricades.has(`${jr},${jc}`)
        ) {
          moves.push({ r: jr, c: jc });
        }
      } else {
        moves.push({ r: nr, c: nc });
      }
    }
    return moves;
  };

  const runBotTurn = (nextState) => {
    setTimeout(() => {
      if (nextState.winner) return;
      const moves = getValidMoves(nextState.p2, nextState.p1, nextState.barricades);
      // Prefer moving down toward row SIZE - 1
      moves.sort((a, b) => b.r - a.r);

      if (moves.length > 0 && (nextState.p2Walls === 0 || Math.random() < 0.72)) {
        const pick = moves[0];
        const won = pick.r === SIZE - 1;
        setState({
          ...nextState,
          p2: pick,
          turn: 1,
          winner: won ? 2 : null,
        });
      } else if (nextState.p2Walls > 0) {
        // Try placing a barricade in front of p1
        const candidates = [
          { r: nextState.p1.r - 1, c: nextState.p1.c },
          { r: nextState.p1.r - 1, c: nextState.p1.c + 1 },
          { r: nextState.p1.r - 1, c: nextState.p1.c - 1 },
        ].filter(
          (pos) =>
            pos.r >= 0 &&
            pos.r < SIZE &&
            pos.c >= 0 &&
            pos.c < SIZE &&
            !nextState.barricades.has(`${pos.r},${pos.c}`) &&
            !(pos.r === nextState.p1.r && pos.c === nextState.p1.c) &&
            !(pos.r === nextState.p2.r && pos.c === nextState.p2.c)
        );

        for (const cand of candidates) {
          const testWalls = new Set(nextState.barricades);
          testWalls.add(`${cand.r},${cand.c}`);
          if (
            hasPathToGoal(nextState.p1, 0, testWalls) &&
            hasPathToGoal(nextState.p2, SIZE - 1, testWalls)
          ) {
            setState({
              ...nextState,
              barricades: testWalls,
              p2Walls: nextState.p2Walls - 1,
              turn: 1,
            });
            return;
          }
        }
        if (moves.length > 0) {
          const pick = moves[0];
          setState({
            ...nextState,
            p2: pick,
            turn: 1,
            winner: pick.r === SIZE - 1 ? 2 : null,
          });
        }
      }
    }, 380);
  };

  const handleCellClick = (r, c) => {
    if (state.winner) return;
    if (isLive && state.turn !== playerRole) return;
    if (!isLive && vsBot && state.turn === 2) return;
    setHint("");

    const currPos = state.turn === 1 ? state.p1 : state.p2;
    const otherPos = state.turn === 1 ? state.p2 : state.p1;
    const key = `${r},${c}`;

    if (actionMode === "move") {
      const validMoves = getValidMoves(currPos, otherPos, state.barricades);
      const isValid = validMoves.some((m) => m.r === r && m.c === c);
      if (!isValid) {
        setHint("Tap a highlighted adjacent tile to move.");
        return;
      }
      const goalRow = state.turn === 1 ? 0 : SIZE - 1;
      const won = r === goalRow;
      const nextState = {
        ...state,
        [state.turn === 1 ? "p1" : "p2"]: { r, c },
        turn: state.turn === 1 ? 2 : 1,
        winner: won ? state.turn : null,
      };
      setState(nextState);
      broadcastState(nextState);
      if (!isLive && vsBot && !won && nextState.turn === 2) {
        runBotTurn(nextState);
      }
    } else {
      const wallsLeft = state.turn === 1 ? state.p1Walls : state.p2Walls;
      if (wallsLeft <= 0) {
        setHint("You're out of barricades! Switch to Move.");
        return;
      }
      if (
        state.barricades.has(key) ||
        (r === state.p1.r && c === state.p1.c) ||
        (r === state.p2.r && c === state.p2.c)
      ) {
        return;
      }
      const testWalls = new Set(state.barricades);
      testWalls.add(key);

      if (
        !hasPathToGoal(state.p1, 0, testWalls) ||
        !hasPathToGoal(state.p2, SIZE - 1, testWalls)
      ) {
        setHint("Cannot completely trap a player — leave at least one path open!");
        return;
      }

      const nextState = {
        ...state,
        barricades: testWalls,
        [state.turn === 1 ? "p1Walls" : "p2Walls"]: wallsLeft - 1,
        turn: state.turn === 1 ? 2 : 1,
      };
      setState(nextState);
      broadcastState(nextState);
      if (!isLive && vsBot && nextState.turn === 2) {
        runBotTurn(nextState);
      }
    }
  };

  const reset = (broadcast = true) => {
    setState(createInitialState());
    setActionMode("move");
    setHint("");
    if (isLive && broadcast) sendEvent("reset");
  };

  const myRole = isLive ? playerRole : 1;
  const opponentLabel = !isLive && vsBot ? "Bot" : partnerName;

  const currPos = state.turn === 1 ? state.p1 : state.p2;
  const otherPos = state.turn === 1 ? state.p2 : state.p1;
  const validMoves =
    actionMode === "move" &&
    !state.winner &&
    !(isLive && state.turn !== playerRole) &&
    !(!isLive && vsBot && state.turn === 2)
      ? getValidMoves(currPos, otherPos, state.barricades)
      : [];

  const winnerTitle =
    state.winner === myRole ? "You Reached the Goal! 🎉" : `${opponentLabel} Wins!`;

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
                reset(false);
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
                reset(false);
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

        <div className="text-xs font-bold">
          {state.winner ? (
            <span className="text-[#22A06B]">{winnerTitle}</span>
          ) : (
            <span style={{ color: state.turn === myRole ? "#FF6B6B" : "#4D96FF" }}>
              {state.turn === myRole ? "Your Turn" : `${opponentLabel}'s Turn`}
            </span>
          )}
        </div>
      </div>

      {/* Action Mode Selector */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setActionMode("move")}
          className="py-2 rounded-2xl text-xs font-bold border flex items-center justify-center gap-1.5"
          style={{
            backgroundColor: actionMode === "move" ? "#FFE066" : "var(--bg-inset)",
            color: actionMode === "move" ? "#18181B" : "var(--text-main)",
            borderColor: "var(--border-card)",
          }}
        >
          <Footprints size={14} />
          Move Step
        </button>
        <button
          type="button"
          onClick={() => setActionMode("wall")}
          className="py-2 rounded-2xl text-xs font-bold border flex items-center justify-center gap-1.5"
          style={{
            backgroundColor: actionMode === "wall" ? "#18181B" : "var(--bg-inset)",
            color: actionMode === "wall" ? "#FFFFFF" : "var(--text-main)",
            borderColor: "var(--border-card)",
          }}
        >
          <ShieldAlert size={14} />
          Barricade ({(isLive ? myRole : state.turn) === 1 ? state.p1Walls : state.p2Walls} left)
        </button>
      </div>

      {hint && (
        <p className="text-xs text-center font-medium text-[#FF6B6B]">{hint}</p>
      )}

      {/* 7x7 Grid */}
      <div className="grid grid-cols-7 gap-1.5 p-2.5 rounded-3xl border" style={{ backgroundColor: "var(--bg-inset)", borderColor: "var(--border-card)" }}>
        {Array.from({ length: SIZE }).map((_, r) =>
          Array.from({ length: SIZE }).map((__, c) => {
            const isP1 = state.p1.r === r && state.p1.c === c;
            const isP2 = state.p2.r === r && state.p2.c === c;
            const isWall = state.barricades.has(`${r},${c}`);
            const isValidMove = validMoves.some((m) => m.r === r && m.c === c);
            const isP1Goal = r === 0;
            const isP2Goal = r === SIZE - 1;
            const isMeHere = (isP1 && myRole === 1) || (isP2 && myRole === 2);
            const isPartnerHere = (isP1 && myRole === 2) || (isP2 && myRole === 1);

            return (
              <button
                key={`${r}-${c}`}
                type="button"
                onClick={() => handleCellClick(r, c)}
                className="aspect-square rounded-xl flex items-center justify-center text-xs font-extrabold border transition-all"
                style={{
                  backgroundColor: isWall
                    ? "#18181B"
                    : isP1
                    ? "#FF6B6B"
                    : isP2
                    ? "#4D96FF"
                    : isValidMove
                    ? "#FFE066"
                    : isP1Goal
                    ? "rgba(255, 107, 107, 0.12)"
                    : isP2Goal
                    ? "rgba(77, 150, 255, 0.12)"
                    : "var(--bg-card)",
                  borderColor: isValidMove ? "#18181B" : "var(--border-card)",
                  color: isP1 || isP2 || isWall ? "#FFFFFF" : "var(--text-muted)",
                }}
              >
                {isMeHere ? "YOU" : isPartnerHere ? opponentLabel[0] : isWall ? "■" : ""}
              </button>
            );
          })
        )}
      </div>

      <p className="text-[11px] text-center" style={{ color: "var(--text-muted)" }}>
        Race to the opposite end (You → {myRole === 1 ? "top" : "bottom"} row · {opponentLabel} → {myRole === 1 ? "bottom" : "top"} row)
      </p>

      <button
        onClick={() => reset(true)}
        className="w-full py-2.5 rounded-full text-xs font-bold text-white tactile-btn"
        style={{ backgroundColor: "#18181B" }}
      >
        New Race
      </button>

      <WinnerModal
        open={Boolean(state.winner)}
        title={winnerTitle}
        subtitle={`${state.winner === myRole ? "You" : opponentLabel} crossed the finish line first!`}
        onPlayAgain={() => reset(true)}
      />
    </div>
  );
}

export default Barricade;
