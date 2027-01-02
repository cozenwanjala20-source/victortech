import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  RotateCw,
  ArrowDownToLine,
  Repeat2,
} from 'lucide-react';

const COLS = 10;
const ROWS = 20;
const BEST_SCORE_KEY = 'vts_tetris_best_v1';

const SHAPES = {
  I: {
    color: '#0284C7',
    light: '#E0F2FE',
    matrix: [
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
  },
  O: {
    color: '#D97706',
    light: '#FEF3C7',
    matrix: [
      [1, 1],
      [1, 1],
    ],
  },
  T: {
    color: '#4F46E5',
    light: '#E0E7FF',
    matrix: [
      [0, 1, 0],
      [1, 1, 1],
      [0, 0, 0],
    ],
  },
  S: {
    color: '#059669',
    light: '#D1FAE5',
    matrix: [
      [0, 1, 1],
      [1, 1, 0],
      [0, 0, 0],
    ],
  },
  Z: {
    color: '#DC2626',
    light: '#FEE2E2',
    matrix: [
      [1, 1, 0],
      [0, 1, 1],
      [0, 0, 0],
    ],
  },
  J: {
    color: '#2563EB',
    light: '#DBEAFE',
    matrix: [
      [1, 0, 0],
      [1, 1, 1],
      [0, 0, 0],
    ],
  },
  L: {
    color: '#EA580C',
    light: '#FFEDD5',
    matrix: [
      [0, 0, 1],
      [1, 1, 1],
      [0, 0, 0],
    ],
  },
};

const PIECE_KEYS = Object.keys(SHAPES);

function createEmptyBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

function shuffleBag() {
  const bag = [...PIECE_KEYS];
  for (let i = bag.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

function cloneMatrix(matrix) {
  return matrix.map((row) => [...row]);
}

function rotateCW(matrix) {
  const n = matrix.length;
  const out = Array.from({ length: n }, () => Array(n).fill(0));
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      out[c][n - 1 - r] = matrix[r][c];
    }
  }
  return out;
}

function collides(board, matrix, px, py) {
  for (let r = 0; r < matrix.length; r += 1) {
    for (let c = 0; c < matrix[r].length; c += 1) {
      if (!matrix[r][c]) continue;
      const x = px + c;
      const y = py + r;
      if (x < 0 || x >= COLS || y >= ROWS) return true;
      if (y >= 0 && board[y][x] !== null) return true;
    }
  }
  return false;
}

function getDropSpeedMs(level) {
  return Math.max(95, 820 - (level - 1) * 65);
}

function readBestScore() {
  try {
    const saved = Number(localStorage.getItem(BEST_SCORE_KEY));
    return Number.isFinite(saved) && saved > 0 ? saved : 0;
  } catch {
    return 0;
  }
}

function PiecePreview({ type, label }) {
  const shape = type ? SHAPES[type] : null;
  return (
    <div className="vt-card p-3.5 text-center">
      <p className="text-xs font-semibold text-slate-500">{label}</p>
      <div className="mt-2 h-16 flex items-center justify-center">
        {shape ? (
          <div
            className="grid gap-[2px]"
            style={{
              gridTemplateColumns: `repeat(${shape.matrix[0].length}, 14px)`,
            }}
          >
            {shape.matrix.flatMap((row, r) =>
              row.map((cell, c) => (
                <div
                  key={`${r}-${c}`}
                  className="w-[14px] h-[14px] rounded-[3px]"
                  style={{
                    backgroundColor: cell ? shape.color : 'transparent',
                  }}
                />
              ))
            )}
          </div>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        )}
      </div>
    </div>
  );
}

export default function TetrisApp() {
  const [gameState, setGameState] = useState('TITLE_MENU'); // TITLE_MENU | PLAYING | PAUSED | GAME_OVER
  const [board, setBoard] = useState(createEmptyBoard);
  const [active, setActive] = useState(null); // { type, matrix, x, y }
  const [nextType, setNextType] = useState(null);
  const [holdType, setHoldType] = useState(null);
  const [canHold, setCanHold] = useState(true);
  const [score, setScore] = useState(0);
  const [lines, setLines] = useState(0);
  const [level, setLevel] = useState(1);
  const [bestScore, setBestScore] = useState(readBestScore);
  const [muted, setMuted] = useState(false);

  const bagRef = useRef([]);
  const audioCtxRef = useRef(null);

  const playTone = useCallback(
    (freq, duration = 0.06, type = 'sine', volume = 0.04) => {
      if (muted) return;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx();
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') ctx.resume();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.value = freq;
        gain.gain.value = volume;
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
        osc.stop(ctx.currentTime + duration);
      } catch {
        // Ignore audio errors on restricted devices
      }
    },
    [muted]
  );

  const pullFromBag = useCallback(() => {
    if (bagRef.current.length === 0) {
      bagRef.current = shuffleBag();
    }
    return bagRef.current.pop();
  }, []);

  const spawnPiece = useCallback(
    (type, targetBoard) => {
      const matrix = cloneMatrix(SHAPES[type].matrix);
      const x = Math.floor((COLS - matrix[0].length) / 2);
      const y = type === 'I' ? -1 : 0;
      if (collides(targetBoard, matrix, x, y)) {
        setGameState('GAME_OVER');
        playTone(180, 0.25, 'triangle', 0.05);
        return null;
      }
      return { type, matrix, x, y };
    },
    [playTone]
  );

  const startGame = useCallback(() => {
    const empty = createEmptyBoard();
    bagRef.current = shuffleBag();
    const firstType = pullFromBag();
    const upcomingType = pullFromBag();
    setBoard(empty);
    setScore(0);
    setLines(0);
    setLevel(1);
    setHoldType(null);
    setCanHold(true);
    setNextType(upcomingType);
    setActive(spawnPiece(firstType, empty));
    setGameState('PLAYING');
    playTone(520, 0.08, 'sine', 0.04);
  }, [pullFromBag, spawnPiece, playTone]);

  // Persist high score
  useEffect(() => {
    if (score > bestScore) {
      setBestScore(score);
      try {
        localStorage.setItem(BEST_SCORE_KEY, String(score));
      } catch {
        // Ignore storage errors
      }
    }
  }, [score, bestScore]);

  const lockPiece = useCallback(
    (piece, currentBoard) => {
      const nextBoard = currentBoard.map((row) => [...row]);
      for (let r = 0; r < piece.matrix.length; r += 1) {
        for (let c = 0; c < piece.matrix[r].length; c += 1) {
          if (!piece.matrix[r][c]) continue;
          const y = piece.y + r;
          const x = piece.x + c;
          if (y < 0) {
            setBoard(nextBoard);
            setActive(null);
            setGameState('GAME_OVER');
            playTone(180, 0.25, 'triangle', 0.05);
            return;
          }
          nextBoard[y][x] = piece.type;
        }
      }

      // Clear full rows
      let cleared = 0;
      const remaining = [];
      for (let r = 0; r < ROWS; r += 1) {
        if (nextBoard[r].every((cell) => cell !== null)) {
          cleared += 1;
        } else {
          remaining.push(nextBoard[r]);
        }
      }
      while (remaining.length < ROWS) {
        remaining.unshift(Array(COLS).fill(null));
      }

      if (cleared > 0) {
        const linePoints = [0, 100, 300, 500, 800][cleared] || 800;
        setLines((prevLines) => {
          const total = prevLines + cleared;
          const nextLevel = Math.floor(total / 10) + 1;
          setLevel(nextLevel);
          setScore((prevScore) => prevScore + linePoints * nextLevel);
          return total;
        });
        playTone(cleared === 4 ? 760 : 620, 0.14, 'triangle', 0.05);
      } else {
        playTone(220, 0.04, 'sine', 0.03);
      }

      setBoard(remaining);
      setCanHold(true);

      const currentNext = nextType || pullFromBag();
      const newUpcoming = pullFromBag();
      setNextType(newUpcoming);
      setActive(spawnPiece(currentNext, remaining));
    },
    [nextType, pullFromBag, spawnPiece, playTone]
  );

  const moveHorizontal = useCallback(
    (dx) => {
      if (gameState !== 'PLAYING' || !active) return;
      if (!collides(board, active.matrix, active.x + dx, active.y)) {
        setActive((prev) => (prev ? { ...prev, x: prev.x + dx } : prev));
      }
    },
    [gameState, active, board]
  );

  const rotatePiece = useCallback(() => {
    if (gameState !== 'PLAYING' || !active) return;
    if (active.type === 'O') return;
    const rotated = rotateCW(active.matrix);
    const kicks = [0, -1, 1, -2, 2];
    for (const dx of kicks) {
      if (!collides(board, rotated, active.x + dx, active.y)) {
        setActive((prev) => (prev ? { ...prev, matrix: rotated, x: prev.x + dx } : prev));
        playTone(440, 0.03, 'sine', 0.025);
        return;
      }
    }
  }, [gameState, active, board, playTone]);

  const softDrop = useCallback(
    (manual = false) => {
      if (gameState !== 'PLAYING' || !active) return;
      if (!collides(board, active.matrix, active.x, active.y + 1)) {
        setActive((prev) => (prev ? { ...prev, y: prev.y + 1 } : prev));
        if (manual) setScore((s) => s + 1);
      } else {
        lockPiece(active, board);
      }
    },
    [gameState, active, board, lockPiece]
  );

  const hardDrop = useCallback(() => {
    if (gameState !== 'PLAYING' || !active) return;
    let dropY = active.y;
    while (!collides(board, active.matrix, active.x, dropY + 1)) {
      dropY += 1;
    }
    const distance = dropY - active.y;
    if (distance > 0) setScore((s) => s + distance * 2);
    lockPiece({ ...active, y: dropY }, board);
  }, [gameState, active, board, lockPiece]);

  const holdPiece = useCallback(() => {
    if (gameState !== 'PLAYING' || !active || !canHold) return;
    const currentType = active.type;
    if (!holdType) {
      setHoldType(currentType);
      const next = nextType || pullFromBag();
      setNextType(pullFromBag());
      setActive(spawnPiece(next, board));
    } else {
      setHoldType(currentType);
      setActive(spawnPiece(holdType, board));
    }
    setCanHold(false);
    playTone(360, 0.05, 'sine', 0.03);
  }, [gameState, active, canHold, holdType, nextType, pullFromBag, spawnPiece, board, playTone]);

  const togglePause = useCallback(() => {
    setGameState((prev) => {
      if (prev === 'PLAYING') return 'PAUSED';
      if (prev === 'PAUSED') return 'PLAYING';
      return prev;
    });
  }, []);

  // Gravity loop
  useEffect(() => {
    if (gameState !== 'PLAYING') return undefined;
    const timer = window.setInterval(() => {
      softDrop(false);
    }, getDropSpeedMs(level));
    return () => window.clearInterval(timer);
  }, [gameState, level, softDrop]);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e) => {
      if (gameState !== 'PLAYING' && gameState !== 'PAUSED') return;
      if (
        ['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', ' ', 'Spacebar'].includes(e.key)
      ) {
        e.preventDefault();
      }
      if (e.key === 'p' || e.key === 'P') {
        togglePause();
        return;
      }
      if (gameState !== 'PLAYING') return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        moveHorizontal(-1);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        moveHorizontal(1);
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        softDrop(true);
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === 'x' || e.key === 'X') {
        rotatePiece();
      } else if (e.key === ' ') {
        hardDrop();
      } else if (e.key === 'c' || e.key === 'C' || e.key === 'Shift') {
        holdPiece();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, moveHorizontal, softDrop, rotatePiece, hardDrop, holdPiece, togglePause]);

  // Ghost landing position
  let ghostY = active ? active.y : 0;
  if (active && gameState === 'PLAYING') {
    while (!collides(board, active.matrix, active.x, ghostY + 1)) {
      ghostY += 1;
    }
  }

  // Merge board + ghost + active piece for rendering
  const renderedGrid = board.map((row) => row.map((cell) => (cell ? { type: cell, ghost: false } : null)));
  if (active) {
    for (let r = 0; r < active.matrix.length; r += 1) {
      for (let c = 0; c < active.matrix[r].length; c += 1) {
        if (!active.matrix[r][c]) continue;
        const gy = ghostY + r;
        const gx = active.x + c;
        if (gy >= 0 && gy < ROWS && gx >= 0 && gx < COLS && !renderedGrid[gy][gx]) {
          renderedGrid[gy][gx] = { type: active.type, ghost: true };
        }
      }
    }
    for (let r = 0; r < active.matrix.length; r += 1) {
      for (let c = 0; c < active.matrix[r].length; c += 1) {
        if (!active.matrix[r][c]) continue;
        const ay = active.y + r;
        const ax = active.x + c;
        if (ay >= 0 && ay < ROWS && ax >= 0 && ax < COLS) {
          renderedGrid[ay][ax] = { type: active.type, ghost: false };
        }
      }
    }
  }

  return (
    <section className="py-10 sm:py-14 bg-white min-h-[75vh]">
      <div className="mx-auto max-w-5xl px-5 sm:px-8">
        <Link
          to="/projects"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-blue-600 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Projects</span>
        </Link>

        <div className="mt-5 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-blue-600">Interactive Game</p>
            <h1 className="mt-1.5 text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
              Tetris
            </h1>
            <p className="mt-2 text-sm sm:text-base text-slate-600">
              Classic block-stacking puzzle with 7-bag randomization, ghost preview, hold slot, and high-score tracking.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="vt-btn-secondary px-3.5 py-2 text-xs self-start sm:self-auto cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            <span>{muted ? 'Sound Off' : 'Sound On'}</span>
          </button>
        </div>

        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start justify-center">
          {/* Left sidebar: Hold + Controls */}
          <div className="order-2 lg:order-1 lg:col-span-3 space-y-4">
            <PiecePreview type={holdType} label="Hold Piece" />

            <div className="vt-card p-4 text-xs text-slate-600 space-y-2 hidden lg:block">
              <p className="font-semibold text-slate-900 text-sm">Controls</p>
              <div className="flex justify-between">
                <span>Move</span>
                <span className="font-mono text-slate-800">← / → or A / D</span>
              </div>
              <div className="flex justify-between">
                <span>Rotate</span>
                <span className="font-mono text-slate-800">↑ or W</span>
              </div>
              <div className="flex justify-between">
                <span>Soft Drop</span>
                <span className="font-mono text-slate-800">↓ or S</span>
              </div>
              <div className="flex justify-between">
                <span>Hard Drop</span>
                <span className="font-mono text-slate-800">Space</span>
              </div>
              <div className="flex justify-between">
                <span>Hold</span>
                <span className="font-mono text-slate-800">C / Shift</span>
              </div>
              <div className="flex justify-between">
                <span>Pause</span>
                <span className="font-mono text-slate-800">P</span>
              </div>
            </div>
          </div>

          {/* Center game board */}
          <div className="order-1 lg:order-2 lg:col-span-6 flex flex-col items-center">
            <div className="relative p-2.5 bg-slate-50 border border-slate-200 rounded-2xl shadow-xs">
              <div
                className="grid gap-[1px] bg-slate-200 border border-slate-200 rounded-lg overflow-hidden"
                style={{
                  gridTemplateColumns: `repeat(${COLS}, minmax(22px, 28px))`,
                  gridTemplateRows: `repeat(${ROWS}, minmax(22px, 28px))`,
                }}
                role="grid"
                aria-label="Tetris game board"
              >
                {renderedGrid.flatMap((row, r) =>
                  row.map((cell, c) => {
                    const shape = cell ? SHAPES[cell.type] : null;
                    return (
                      <div
                        key={`${r}-${c}`}
                        className="w-full h-full"
                        style={
                          cell
                            ? cell.ghost
                              ? {
                                  backgroundColor: shape.light,
                                  boxShadow: `inset 0 0 0 1.5px ${shape.color}55`,
                                }
                              : {
                                  backgroundColor: shape.color,
                                  boxShadow: 'inset 0 -2px 0 rgba(0,0,0,0.12)',
                                }
                            : { backgroundColor: '#FFFFFF' }
                        }
                      />
                    );
                  })
                )}
              </div>

              {/* Clean overlay states */}
              {gameState === 'TITLE_MENU' && (
                <div className="absolute inset-2.5 rounded-lg bg-white/90 backdrop-blur-[2px] flex flex-col items-center justify-center p-6 text-center">
                  <p className="font-display text-2xl font-bold text-slate-900">Ready to play?</p>
                  <p className="mt-2 text-xs sm:text-sm text-slate-600 max-w-[220px]">
                    Clear horizontal lines to score points and level up speed.
                  </p>
                  <button
                    type="button"
                    onClick={startGame}
                    className="vt-btn-primary mt-5 px-6 py-2.5 text-sm cursor-pointer"
                  >
                    <Play className="w-4 h-4" />
                    <span>Start Game</span>
                  </button>
                </div>
              )}

              {gameState === 'PAUSED' && (
                <div className="absolute inset-2.5 rounded-lg bg-white/90 backdrop-blur-[2px] flex flex-col items-center justify-center p-6 text-center">
                  <p className="font-display text-2xl font-bold text-slate-900">Paused</p>
                  <button
                    type="button"
                    onClick={togglePause}
                    className="vt-btn-primary mt-5 px-6 py-2.5 text-sm cursor-pointer"
                  >
                    <Play className="w-4 h-4" />
                    <span>Resume</span>
                  </button>
                </div>
              )}

              {gameState === 'GAME_OVER' && (
                <div className="absolute inset-2.5 rounded-lg bg-white/92 backdrop-blur-[2px] flex flex-col items-center justify-center p-6 text-center">
                  <p className="text-xs font-semibold text-blue-600">Final Score</p>
                  <p className="mt-1 font-mono text-3xl font-bold text-slate-900 tabular-nums">
                    {score.toLocaleString()}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 tabular-nums">
                    {lines} lines · Level {level}
                  </p>
                  <button
                    type="button"
                    onClick={startGame}
                    className="vt-btn-primary mt-5 px-6 py-2.5 text-sm cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Play Again</span>
                  </button>
                </div>
              )}
            </div>

            {/* Mobile touch controls */}
            {gameState === 'PLAYING' && (
              <div className="mt-4 lg:hidden grid grid-cols-3 gap-2 w-full max-w-[300px]">
                <button
                  type="button"
                  onClick={() => moveHorizontal(-1)}
                  aria-label="Move left"
                  className="vt-btn-secondary h-12 cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={rotatePiece}
                  aria-label="Rotate piece"
                  className="vt-btn-secondary h-12 cursor-pointer"
                >
                  <RotateCw className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveHorizontal(1)}
                  aria-label="Move right"
                  className="vt-btn-secondary h-12 cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={holdPiece}
                  aria-label="Hold piece"
                  className="vt-btn-secondary h-12 cursor-pointer"
                >
                  <Repeat2 className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => softDrop(true)}
                  aria-label="Soft drop"
                  className="vt-btn-secondary h-12 cursor-pointer"
                >
                  <ChevronDown className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={hardDrop}
                  aria-label="Hard drop"
                  className="vt-btn-primary h-12 cursor-pointer"
                >
                  <ArrowDownToLine className="w-5 h-5" />
                </button>
              </div>
            )}
          </div>

          {/* Right sidebar: Stats + Next + Actions */}
          <div className="order-3 lg:col-span-3 space-y-4">
            <PiecePreview type={nextType} label="Next Piece" />

            <div className="vt-card p-4 space-y-3">
              <div>
                <p className="text-xs font-medium text-slate-500">Score</p>
                <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {score.toLocaleString()}
                </p>
              </div>
              <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-xs text-slate-500">Level</p>
                  <p className="font-mono font-bold text-slate-900 tabular-nums">{level}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Lines</p>
                  <p className="font-mono font-bold text-slate-900 tabular-nums">{lines}</p>
                </div>
              </div>
              <div className="pt-3 border-t border-slate-100">
                <p className="text-xs text-slate-500">Best Score</p>
                <p className="font-mono text-base font-bold text-blue-600 tabular-nums">
                  {bestScore.toLocaleString()}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              {gameState === 'PLAYING' && (
                <button
                  type="button"
                  onClick={togglePause}
                  className="vt-btn-secondary w-full py-2.5 text-sm cursor-pointer"
                >
                  <Pause className="w-4 h-4" />
                  <span>Pause</span>
                </button>
              )}
              {gameState === 'PAUSED' && (
                <button
                  type="button"
                  onClick={togglePause}
                  className="vt-btn-primary w-full py-2.5 text-sm cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  <span>Resume</span>
                </button>
              )}
              <button
                type="button"
                onClick={startGame}
                className={
                  gameState === 'TITLE_MENU'
                    ? 'vt-btn-primary w-full py-2.5 text-sm cursor-pointer'
                    : 'vt-btn-secondary w-full py-2.5 text-sm cursor-pointer'
                }
              >
                <RotateCcw className="w-4 h-4" />
                <span>{gameState === 'TITLE_MENU' ? 'Start Game' : 'Restart'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
