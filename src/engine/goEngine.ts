import {
  BLACK,
  EMPTY,
  WHITE,
  oppositeColor,
  type BlunderAlert,
  type GameState,
  type GroupInfo,
  type MovePreview,
  type MoveRecord,
  type PotentialLink,
  type PotentialLinkType,
  type StoneColor,
  type TerritoryResult,
} from './types';

export function getStarPoints(size: number): [number, number][] {
  if (size === 19) {
    const pts = [3, 9, 15];
    const out: [number, number][] = [];
    for (const r of pts) for (const c of pts) out.push([r, c]);
    return out;
  }
  if (size === 13) {
    return [
      [3, 3],
      [3, 9],
      [6, 6],
      [9, 3],
      [9, 9],
    ];
  }
  if (size === 9) {
    return [
      [2, 2],
      [2, 6],
      [4, 4],
      [6, 2],
      [6, 6],
    ];
  }
  if (size === 7) {
    return [[3, 3]];
  }
  if (size === 5) {
    return [[2, 2]];
  }
  return [];
}

export function getHandicapPoints(size: number, handicap: number): [number, number][] {
  if (handicap < 2) return [];
  if (size === 19) {
    const h: [number, number][] = [
      [3, 15],
      [15, 3],
      [15, 15],
      [3, 3],
      [9, 9],
      [9, 3],
      [9, 15],
      [3, 9],
      [15, 9],
    ];
    if (handicap === 2) return [h[0], h[1]];
    if (handicap === 3) return [h[0], h[1], h[2]];
    if (handicap === 4) return [h[0], h[1], h[2], h[3]];
    if (handicap === 5) return [h[0], h[1], h[2], h[3], h[4]];
    if (handicap === 6) return [h[0], h[1], h[2], h[3], h[5], h[6]];
    if (handicap === 7) return [h[0], h[1], h[2], h[3], h[5], h[6], h[4]];
    if (handicap === 8) return [h[0], h[1], h[2], h[3], h[5], h[6], h[7], h[8]];
    return h.slice(0, 9);
  }
  if (size === 13) {
    const h: [number, number][] = [
      [3, 9],
      [9, 3],
      [9, 9],
      [3, 3],
      [6, 6],
      [6, 3],
      [6, 9],
      [3, 6],
      [9, 6],
    ];
    if (handicap === 2) return [h[0], h[1]];
    if (handicap === 3) return [h[0], h[1], h[2]];
    if (handicap === 4) return [h[0], h[1], h[2], h[3]];
    if (handicap === 5) return [h[0], h[1], h[2], h[3], h[4]];
    if (handicap === 6) return [h[0], h[1], h[2], h[3], h[5], h[6]];
    if (handicap === 7) return [h[0], h[1], h[2], h[3], h[5], h[6], h[4]];
    if (handicap === 8) return [h[0], h[1], h[2], h[3], h[5], h[6], h[7], h[8]];
    return h.slice(0, 9);
  }
  if (size === 9) {
    const h: [number, number][] = [
      [2, 6],
      [6, 2],
      [6, 6],
      [2, 2],
      [4, 4],
    ];
    return h.slice(0, Math.min(handicap, 5));
  }
  return [];
}

export function idxToRC(idx: number, size: number): [number, number] {
  return [Math.floor(idx / size), idx % size];
}

export function rcToIdx(row: number, col: number, size: number): number {
  return row * size + col;
}

export function getNeighbors(idx: number, size: number): number[] {
  const row = Math.floor(idx / size);
  const col = idx % size;
  const out: number[] = [];
  if (row > 0) out.push(idx - size);
  if (row < size - 1) out.push(idx + size);
  if (col > 0) out.push(idx - 1);
  if (col < size - 1) out.push(idx + 1);
  return out;
}

export function getDiagonals(idx: number, size: number): number[] {
  const row = Math.floor(idx / size);
  const col = idx % size;
  const out: number[] = [];
  if (row > 0 && col > 0) out.push(idx - size - 1);
  if (row > 0 && col < size - 1) out.push(idx - size + 1);
  if (row < size - 1 && col > 0) out.push(idx + size - 1);
  if (row < size - 1 && col < size - 1) out.push(idx + size + 1);
  return out;
}

export function computeBoardHash(board: number[]): string {
  return board.join('');
}

export function getAllGroups(
  board: number[],
  size: number,
): { groups: GroupInfo[]; stoneToGroup: Map<number, GroupInfo> } {
  const visited = new Uint8Array(size * size);
  const groups: GroupInfo[] = [];
  const stoneToGroup = new Map<number, GroupInfo>();
  let nextId = 1;

  for (let i = 0; i < board.length; i++) {
    const color = board[i];
    if (color === EMPTY || visited[i]) continue;

    const stack = [i];
    const stones: number[] = [];
    const libertySet = new Set<number>();
    visited[i] = 1;

    while (stack.length > 0) {
      const curr = stack.pop()!;
      stones.push(curr);
      const neighbors = getNeighbors(curr, size);
      for (let k = 0; k < neighbors.length; k++) {
        const nb = neighbors[k];
        const nbColor = board[nb];
        if (nbColor === EMPTY) {
          libertySet.add(nb);
        } else if (nbColor === color && !visited[nb]) {
          visited[nb] = 1;
          stack.push(nb);
        }
      }
    }

    const liberties = Array.from(libertySet);
    const group: GroupInfo = {
      id: nextId++,
      color: color as StoneColor,
      stones,
      liberties,
      libertyCount: liberties.length,
    };
    groups.push(group);
    for (let s = 0; s < stones.length; s++) {
      stoneToGroup.set(stones[s], group);
    }
  }

  return { groups, stoneToGroup };
}

export function getGroupAt(board: number[], size: number, idx: number): GroupInfo | null {
  const color = board[idx];
  if (color === EMPTY || color === undefined) return null;

  const visited = new Uint8Array(size * size);
  const stack = [idx];
  const stones: number[] = [];
  const libertySet = new Set<number>();
  visited[idx] = 1;

  while (stack.length > 0) {
    const curr = stack.pop()!;
    stones.push(curr);
    const neighbors = getNeighbors(curr, size);
    for (let k = 0; k < neighbors.length; k++) {
      const nb = neighbors[k];
      const nbColor = board[nb];
      if (nbColor === EMPTY) {
        libertySet.add(nb);
      } else if (nbColor === color && !visited[nb]) {
        visited[nb] = 1;
        stack.push(nb);
      }
    }
  }

  const liberties = Array.from(libertySet);
  return {
    id: idx + 1,
    color: color as StoneColor,
    stones,
    liberties,
    libertyCount: liberties.length,
  };
}

export function createInitialState(
  size: number,
  handicap = 0,
  komi?: number,
  customBoard?: number[],
  firstTurn?: StoneColor,
): GameState {
  const board = customBoard ? [...customBoard] : new Array<number>(size * size).fill(EMPTY);
  let effectiveHandicap = handicap;
  let currentTurn: StoneColor = firstTurn ?? BLACK;
  let effectiveKomi = komi ?? 7.5;

  if (!customBoard && handicap >= 2) {
    const pts = getHandicapPoints(size, handicap);
    for (const [r, c] of pts) {
      board[r * size + c] = BLACK;
    }
    effectiveHandicap = pts.length;
    currentTurn = firstTurn ?? WHITE;
    if (komi === undefined) effectiveKomi = 0.5;
  }

  const initHash = computeBoardHash(board);
  return {
    size,
    board,
    currentTurn,
    koPoint: null,
    previousHashes: [initHash],
    captures: { black: 0, white: 0 },
    consecutivePasses: 0,
    phase: 'playing',
    deadStones: [],
    history: [],
    komi: effectiveKomi,
    handicap: effectiveHandicap,
    lastMove: null,
    initialBoard: customBoard ? [...customBoard] : undefined,
    initialTurn: currentTurn,
  };
}

/**
 * Determines whether an empty intersection is a "true eye" for `color`.
 * All orthogonal neighbors must be friendly (and off-board edges count as friendly),
 * and at most 1 diagonal may be enemy (0 on edges/corners).
 */
export function isTrueEye(board: number[], size: number, idx: number, color: StoneColor): boolean {
  if (board[idx] !== EMPTY) return false;
  const opp = oppositeColor(color);
  const neighbors = getNeighbors(idx, size);
  for (let i = 0; i < neighbors.length; i++) {
    if (board[neighbors[i]] !== color) return false;
  }
  const diags = getDiagonals(idx, size);
  let enemyDiag = 0;
  for (let i = 0; i < diags.length; i++) {
    if (board[diags[i]] === opp) enemyDiag++;
  }
  // On edge or corner (diags.length < 4), allow 0 enemy diagonals; in center allow at most 1
  if (diags.length < 4) {
    return enemyDiag === 0;
  }
  return enemyDiag <= 1;
}

export function previewMove(state: GameState, row: number, col: number): MovePreview {
  const { size, board, currentTurn, koPoint, previousHashes } = state;
  if (row < 0 || row >= size || col < 0 || col >= size) {
    return {
      valid: false,
      reason: 'occupied',
      capturedStones: [],
      resultingLiberties: 0,
      savesAtari: false,
      putsOpponentInAtari: [],
      selfAtari: false,
      fillsOwnEye: false,
    };
  }

  const idx = row * size + col;
  if (board[idx] !== EMPTY) {
    return {
      valid: false,
      reason: 'occupied',
      capturedStones: [],
      resultingLiberties: 0,
      savesAtari: false,
      putsOpponentInAtari: [],
      selfAtari: false,
      fillsOwnEye: false,
    };
  }

  if (koPoint === idx) {
    return {
      valid: false,
      reason: 'ko',
      capturedStones: [],
      resultingLiberties: 0,
      savesAtari: false,
      putsOpponentInAtari: [],
      selfAtari: false,
      fillsOwnEye: false,
    };
  }

  const opp = oppositeColor(currentTurn);
  const testBoard = [...board];
  testBoard[idx] = currentTurn;

  // Check adjacent friendly groups that were in Atari before this move
  const neighbors = getNeighbors(idx, size);
  let adjacentFriendlyInAtari = false;
  for (let i = 0; i < neighbors.length; i++) {
    const nb = neighbors[i];
    if (board[nb] === currentTurn) {
      const grp = getGroupAt(board, size, nb);
      if (grp && grp.libertyCount === 1) {
        adjacentFriendlyInAtari = true;
      }
    }
  }

  const fillsOwnEye = isTrueEye(board, size, idx, currentTurn);

  // Capture adjacent enemy groups with 0 liberties
  const capturedSet = new Set<number>();
  const checkedOpp = new Set<number>();
  for (let i = 0; i < neighbors.length; i++) {
    const nb = neighbors[i];
    if (testBoard[nb] === opp && !checkedOpp.has(nb)) {
      const oppGrp = getGroupAt(testBoard, size, nb);
      if (oppGrp) {
        for (const s of oppGrp.stones) checkedOpp.add(s);
        if (oppGrp.libertyCount === 0) {
          for (const s of oppGrp.stones) capturedSet.add(s);
        }
      }
    }
  }

  const capturedStones = Array.from(capturedSet);
  for (const cIdx of capturedStones) {
    testBoard[cIdx] = EMPTY;
  }

  const myGrp = getGroupAt(testBoard, size, idx)!;
  if (myGrp.libertyCount === 0) {
    return {
      valid: false,
      reason: 'suicide',
      capturedStones: [],
      resultingLiberties: 0,
      savesAtari: false,
      putsOpponentInAtari: [],
      selfAtari: false,
      fillsOwnEye,
    };
  }

  // Superko check (prevent repeating any earlier board state)
  const newHash = computeBoardHash(testBoard);
  if (previousHashes.includes(newHash)) {
    return {
      valid: false,
      reason: 'ko',
      capturedStones: [],
      resultingLiberties: 0,
      savesAtari: false,
      putsOpponentInAtari: [],
      selfAtari: false,
      fillsOwnEye,
    };
  }

  // Find opponent groups newly put into Atari (1 liberty)
  const putsOpponentInAtariSet = new Set<number>();
  const seenAfterOpp = new Set<number>();
  for (let i = 0; i < neighbors.length; i++) {
    const nb = neighbors[i];
    if (testBoard[nb] === opp && !seenAfterOpp.has(nb)) {
      const oppGrp = getGroupAt(testBoard, size, nb);
      if (oppGrp) {
        for (const s of oppGrp.stones) seenAfterOpp.add(s);
        if (oppGrp.libertyCount === 1) {
          for (const s of oppGrp.stones) putsOpponentInAtariSet.add(s);
        }
      }
    }
  }

  // Also check if capturing freed a friendly group that was previously in Atari
  let savesAtari = adjacentFriendlyInAtari && myGrp.libertyCount >= 2;
  if (!savesAtari && capturedStones.length > 0) {
    for (const cIdx of capturedStones) {
      for (const nb of getNeighbors(cIdx, size)) {
        if (board[nb] === currentTurn) {
          const prevGrp = getGroupAt(board, size, nb);
          const afterGrp = getGroupAt(testBoard, size, nb);
          if (prevGrp && prevGrp.libertyCount === 1 && afterGrp && afterGrp.libertyCount >= 2) {
            savesAtari = true;
          }
        }
      }
    }
  }

  const resultingLiberties = myGrp.libertyCount;
  const selfAtari = resultingLiberties === 1;

  return {
    valid: true,
    capturedStones,
    resultingLiberties,
    savesAtari,
    putsOpponentInAtari: Array.from(putsOpponentInAtariSet),
    selfAtari,
    fillsOwnEye,
  };
}

export function applyMove(
  state: GameState,
  row: number,
  col: number,
): { nextState: GameState; preview: MovePreview } | null {
  const preview = previewMove(state, row, col);
  if (!preview.valid) return null;

  const { size, board, currentTurn, captures, previousHashes, history } = state;
  const idx = row * size + col;
  const nextBoard = [...board];
  nextBoard[idx] = currentTurn;
  for (const cIdx of preview.capturedStones) {
    nextBoard[cIdx] = EMPTY;
  }

  // Standard Ko detection: single stone captured by a single-stone group that now has 1 liberty
  let nextKoPoint: number | null = null;
  if (preview.capturedStones.length === 1) {
    const myGrp = getGroupAt(nextBoard, size, idx);
    if (myGrp && myGrp.stones.length === 1 && myGrp.libertyCount === 1) {
      nextKoPoint = preview.capturedStones[0];
    }
  }

  const nextCaptures = { ...captures };
  if (currentTurn === BLACK) {
    nextCaptures.black += preview.capturedStones.length;
  } else {
    nextCaptures.white += preview.capturedStones.length;
  }

  const moveRecord: MoveRecord = {
    row,
    col,
    color: currentTurn,
    pass: false,
    captured: preview.capturedStones,
    timestamp: Date.now(),
  };

  const nextHash = computeBoardHash(nextBoard);
  const nextState: GameState = {
    ...state,
    board: nextBoard,
    currentTurn: oppositeColor(currentTurn),
    koPoint: nextKoPoint,
    previousHashes: [...previousHashes, nextHash],
    captures: nextCaptures,
    consecutivePasses: 0,
    phase: 'playing',
    deadStones: [],
    history: [...history, moveRecord],
    lastMove: idx,
  };

  return { nextState, preview };
}

export function applyPass(state: GameState): GameState {
  const nextPasses = state.consecutivePasses + 1;
  const moveRecord: MoveRecord = {
    row: -1,
    col: -1,
    color: state.currentTurn,
    pass: true,
    captured: [],
    timestamp: Date.now(),
  };

  const enterScoring = nextPasses >= 2;
  const deadStones = enterScoring ? estimateDeadStones(state.board, state.size) : [];

  return {
    ...state,
    currentTurn: oppositeColor(state.currentTurn),
    koPoint: null,
    consecutivePasses: nextPasses,
    phase: enterScoring ? 'scoring' : 'playing',
    deadStones,
    history: [...state.history, moveRecord],
    lastMove: null,
  };
}

export function toggleDeadGroup(state: GameState, row: number, col: number): GameState {
  const idx = row * state.size + col;
  const grp = getGroupAt(state.board, state.size, idx);
  if (!grp) return state;

  const deadSet = new Set(state.deadStones);
  const isCurrentlyDead = deadSet.has(idx);
  for (const s of grp.stones) {
    if (isCurrentlyDead) {
      deadSet.delete(s);
    } else {
      deadSet.add(s);
    }
  }
  return {
    ...state,
    deadStones: Array.from(deadSet),
  };
}

export function finalizeScoring(state: GameState): GameState {
  return { ...state, phase: 'finished' };
}

export function resumePlayingFromScoring(state: GameState): GameState {
  return {
    ...state,
    phase: 'playing',
    consecutivePasses: 0,
    deadStones: [],
  };
}

export function undoMove(state: GameState, steps = 1): GameState {
  if (state.history.length === 0) return state;
  const keepCount = Math.max(0, state.history.length - steps);
  const keptHistory = state.history.slice(0, keepCount);

  let rebuilt = createInitialState(
    state.size,
    state.handicap,
    state.komi,
    state.initialBoard,
    state.initialTurn,
  );

  for (const rec of keptHistory) {
    if (rec.pass) {
      rebuilt = applyPass(rebuilt);
    } else {
      const res = applyMove(rebuilt, rec.row, rec.col);
      if (res) {
        rebuilt = res.nextState;
      }
    }
  }

  // Always return to playing phase after undo
  return {
    ...rebuilt,
    phase: 'playing',
    deadStones: [],
    consecutivePasses: Math.min(rebuilt.consecutivePasses, 1),
  };
}

/**
 * Simple influence field radiated from living stones (6 diffusion steps).
 * Returns float array where > 0 favors Black, < 0 favors White.
 */
function computeInfluenceField(board: number[], size: number, iterations = 6): Float32Array {
  const n = size * size;
  let curr = new Float32Array(n);
  let next = new Float32Array(n);

  for (let i = 0; i < n; i++) {
    if (board[i] === BLACK) curr[i] = 16;
    else if (board[i] === WHITE) curr[i] = -16;
  }

  for (let iter = 0; iter < iterations; iter++) {
    for (let i = 0; i < n; i++) {
      if (board[i] === BLACK) {
        next[i] = 16;
        continue;
      }
      if (board[i] === WHITE) {
        next[i] = -16;
        continue;
      }
      const neighbors = getNeighbors(i, size);
      let sum = curr[i] * 0.45;
      for (let k = 0; k < neighbors.length; k++) {
        sum += curr[neighbors[k]] * 0.25;
      }
      // Gentle decay on corners/edges normalized
      next[i] = Math.max(-15, Math.min(15, sum));
    }
    const tmp = curr;
    curr = next;
    next = tmp;
  }

  return curr;
}

/**
 * Heuristic dead stone estimator for entering scoring phase.
 * Marks small/low-liberty groups completely surrounded by opposing influence.
 */
export function estimateDeadStones(board: number[], size: number): number[] {
  const { groups } = getAllGroups(board, size);
  const influence = computeInfluenceField(board, size, 5);
  const dead = new Set<number>();

  for (const grp of groups) {
    if (grp.libertyCount <= 1) {
      for (const s of grp.stones) dead.add(s);
      continue;
    }
    if (grp.stones.length <= 5 && grp.libertyCount <= 3) {
      // Check liberties' surrounding influence
      const sign = grp.color === BLACK ? 1 : -1;
      let oppSurrounding = 0;
      for (const lib of grp.liberties) {
        const neighbors = getNeighbors(lib, size);
        let libOppSum = 0;
        for (const nb of neighbors) {
          if (!grp.stones.includes(nb)) {
            libOppSum += influence[nb] * -sign;
          }
        }
        if (libOppSum > 10) oppSurrounding++;
      }
      if (oppSurrounding === grp.liberties.length) {
        for (const s of grp.stones) dead.add(s);
      }
    }
  }
  return Array.from(dead);
}

/**
 * Exact Chinese area scoring (living stones + surrounded empty points + komi).
 */
export function estimateTerritory(
  board: number[],
  size: number,
  deadStones: number[] = [],
  komi = 7.5,
): TerritoryResult {
  const n = size * size;
  const deadSet = new Set(deadStones);
  const cleanBoard = board.map((cell, idx) => (deadSet.has(idx) ? EMPTY : cell));

  const owner = new Array<number>(n).fill(EMPTY);
  let blackStones = 0;
  let whiteStones = 0;
  let blackTerritory = 0;
  let whiteTerritory = 0;

  for (let i = 0; i < n; i++) {
    if (cleanBoard[i] === BLACK) {
      owner[i] = BLACK;
      blackStones++;
    } else if (cleanBoard[i] === WHITE) {
      owner[i] = WHITE;
      whiteStones++;
    }
  }

  const visited = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (cleanBoard[i] !== EMPTY || visited[i]) continue;

    const stack = [i];
    const region: number[] = [];
    visited[i] = 1;
    let touchesBlack = false;
    let touchesWhite = false;

    while (stack.length > 0) {
      const curr = stack.pop()!;
      region.push(curr);
      for (const nb of getNeighbors(curr, size)) {
        const c = cleanBoard[nb];
        if (c === BLACK) touchesBlack = true;
        else if (c === WHITE) touchesWhite = true;
        else if (!visited[nb]) {
          visited[nb] = 1;
          stack.push(nb);
        }
      }
    }

    if (touchesBlack && !touchesWhite) {
      blackTerritory += region.length;
      for (const rIdx of region) owner[rIdx] = BLACK;
    } else if (touchesWhite && !touchesBlack) {
      whiteTerritory += region.length;
      for (const rIdx of region) owner[rIdx] = WHITE;
    }
  }

  const blackScore = blackStones + blackTerritory;
  const whiteScore = whiteStones + whiteTerritory + komi;
  return {
    owner,
    blackTerritory,
    whiteTerritory,
    blackStones,
    whiteStones,
    blackScore,
    whiteScore,
    komi,
    lead: blackScore - whiteScore,
  };
}

/**
 * Soft influence-based territory estimate for mid-game live overlay & advantage bar.
 */
export function estimateInfluenceTerritory(
  board: number[],
  size: number,
  komi = 7.5,
): TerritoryResult {
  const n = size * size;
  const stoneCount = board.reduce((acc, v) => acc + (v !== EMPTY ? 1 : 0), 0);
  if (stoneCount === 0) {
    return {
      owner: new Array<number>(n).fill(EMPTY),
      blackTerritory: 0,
      whiteTerritory: 0,
      blackStones: 0,
      whiteStones: 0,
      blackScore: 0,
      whiteScore: komi,
      komi,
      lead: -komi,
    };
  }

  const field = computeInfluenceField(board, size, 6);
  const owner = new Array<number>(n).fill(EMPTY);
  let blackStones = 0;
  let whiteStones = 0;
  let blackTerritory = 0;
  let whiteTerritory = 0;

  for (let i = 0; i < n; i++) {
    if (board[i] === BLACK) {
      owner[i] = BLACK;
      blackStones++;
    } else if (board[i] === WHITE) {
      owner[i] = WHITE;
      whiteStones++;
    } else if (field[i] > 2.2) {
      owner[i] = BLACK;
      blackTerritory++;
    } else if (field[i] < -2.2) {
      owner[i] = WHITE;
      whiteTerritory++;
    }
  }

  const blackScore = blackStones + blackTerritory;
  const whiteScore = whiteStones + whiteTerritory + komi;
  return {
    owner,
    blackTerritory,
    whiteTerritory,
    blackStones,
    whiteStones,
    blackScore,
    whiteScore,
    komi,
    lead: blackScore - whiteScore,
  };
}

/**
 * Friendly blunder detector for beginners.
 * Checks: filled_eye, self_atari (without capturing/atari-ing), ignored_atari.
 */
export function detectBlunder(
  prevState: GameState,
  row: number,
  col: number,
  preview: MovePreview,
): BlunderAlert | null {
  const { size, board, currentTurn } = prevState;
  const idx = row * size + col;

  if (preview.fillsOwnEye && preview.capturedStones.length === 0) {
    return {
      type: 'filled_eye',
      title: '小心喔！填到自己的眼了',
      message: '這顆空點本來是你圍起來的安全「眼位」，填下去反而會讓自己的氣變少，可以先別填它喔！',
      affectedPoints: [idx],
    };
  }

  if (
    preview.selfAtari &&
    preview.capturedStones.length === 0 &&
    preview.putsOpponentInAtari.length === 0
  ) {
    return {
      type: 'self_atari',
      title: '哎呀！這手自己只剩 1 口氣',
      message: '這手落下去會馬上被對方「叫吃」，下一手可能就被提掉囉！要不要悔棋換個安全一點的地方？',
      affectedPoints: [idx],
    };
  }

  // Check if player ignored a friendly group of >= 2 stones that was in 1-liberty Atari and savable
  if (preview.capturedStones.length === 0 && !preview.savesAtari) {
    const { groups } = getAllGroups(board, size);
    const endangered = groups.filter(
      (g) => g.color === currentTurn && g.libertyCount === 1 && g.stones.length >= 2,
    );
    for (const grp of endangered) {
      const lib = grp.liberties[0];
      if (lib === idx) continue;
      const lr = Math.floor(lib / size);
      const lc = lib % size;
      const savePreview = previewMove(prevState, lr, lc);
      if (savePreview.valid && savePreview.resultingLiberties >= 2) {
        return {
          type: 'ignored_atari',
          title: '糟糕！旁邊有棋正在喊救命',
          message: `你有一塊 ${grp.stones.length} 顆的棋只剩 1 口氣了！如果不去補氣，下一手可能會被吃掉喔～`,
          affectedPoints: grp.stones,
        };
      }
    }
  }

  return null;
}

export function hasAnyAtariGroup(board: number[], size: number): boolean {
  const { groups } = getAllGroups(board, size);
  return groups.some((g) => g.libertyCount === 1);
}

/**
 * Finds potential shape connections (小尖 / 一間跳 / 小飛 / 二間跳) between
 * distinct same-color groups. Deduplicates to at most ONE strongest link per
 * unordered pair of groups so the board stays clean and readable.
 */
export function getPotentialLinks(board: number[], size: number): PotentialLink[] {
  const { stoneToGroup } = getAllGroups(board, size);
  const bestByPair = new Map<string, { priority: number; link: PotentialLink }>();

  const TYPE_PRIORITY: Record<PotentialLinkType, number> = {
    diagonal: 4,
    one_jump: 3,
    knight: 2,
    two_jump: 1,
  };

  const consider = (
    fromIdx: number,
    toIdx: number,
    color: StoneColor,
    type: PotentialLinkType,
    strength: 'tight' | 'loose',
    threatened: boolean,
    keyPoints: number[],
  ) => {
    const gA = stoneToGroup.get(fromIdx);
    const gB = stoneToGroup.get(toIdx);
    if (!gA || !gB || gA.id === gB.id || gA.color !== color || gB.color !== color) return;

    const minG = Math.min(gA.id, gB.id);
    const maxG = Math.max(gA.id, gB.id);
    const pairKey = `${minG}-${maxG}`;
    const priority = TYPE_PRIORITY[type] + (threatened ? 0.5 : 0);

    const existing = bestByPair.get(pairKey);
    if (!existing || priority > existing.priority) {
      bestByPair.set(pairKey, {
        priority,
        link: {
          id: `${pairKey}-${type}`,
          color,
          fromIdx,
          toIdx,
          groupA: gA.id,
          groupB: gB.id,
          type,
          strength,
          threatened,
          keyPoints,
        },
      });
    }
  };

  const isCellColor = (r: number, c: number, colVal: number): boolean => {
    if (r < 0 || r >= size || c < 0 || c >= size) return false;
    return board[r * size + c] === colVal;
  };

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const idx = r * size + c;
      const cell = board[idx];
      if (cell === EMPTY) continue;
      const color = cell as StoneColor;
      const opp = oppositeColor(color);

      // 1. 小尖 (diagonal): (r+1, c+1) and (r+1, c-1)
      for (const dc of [1, -1]) {
        const r2 = r + 1;
        const c2 = c + dc;
        if (r2 >= size || c2 < 0 || c2 >= size) continue;
        const toIdx = r2 * size + c2;
        if (board[toIdx] !== color) continue;
        const m1 = r * size + c2;
        const m2 = r2 * size + c;
        const keyPoints: number[] = [];
        if (board[m1] === EMPTY) keyPoints.push(m1);
        if (board[m2] === EMPTY) keyPoints.push(m2);
        if (keyPoints.length === 0) continue; // already fused or completely cut
        const threatened = board[m1] === opp || board[m2] === opp;
        consider(idx, toIdx, color, 'diagonal', 'tight', threatened, keyPoints);
      }

      // 2. 一間跳 (one-space jump): (r, c+2) and (r+2, c)
      if (c + 2 < size && board[r * size + (c + 2)] === color) {
        const midR = r;
        const midC = c + 1;
        const mid = midR * size + midC;
        if (board[mid] === EMPTY) {
          const threatened = isCellColor(midR - 1, midC, opp) || isCellColor(midR + 1, midC, opp);
          consider(idx, r * size + (c + 2), color, 'one_jump', 'tight', threatened, [mid]);
        }
      }
      if (r + 2 < size && board[(r + 2) * size + c] === color) {
        const midR = r + 1;
        const midC = c;
        const mid = midR * size + midC;
        if (board[mid] === EMPTY) {
          const threatened = isCellColor(midR, midC - 1, opp) || isCellColor(midR, midC + 1, opp);
          consider(idx, (r + 2) * size + c, color, 'one_jump', 'tight', threatened, [mid]);
        }
      }

      // 3. 小飛 (knight's move): (1, 2), (1, -2), (2, 1), (2, -1)
      const knightOffsets: [number, number][] = [
        [1, 2],
        [1, -2],
        [2, 1],
        [2, -1],
      ];
      for (const [dr, dc] of knightOffsets) {
        const r2 = r + dr;
        const c2 = c + dc;
        if (r2 < 0 || r2 >= size || c2 < 0 || c2 >= size) continue;
        const toIdx = r2 * size + c2;
        if (board[toIdx] !== color) continue;

        let w1: number;
        let w2: number;
        if (Math.abs(dc) === 2) {
          const sc = Math.sign(dc);
          w1 = r * size + (c + sc);
          w2 = r2 * size + (c + sc);
        } else {
          const sr = Math.sign(dr);
          w1 = (r + sr) * size + c;
          w2 = (r + sr) * size + c2;
        }
        // If either waist already has a friendly stone, it's already a closer diagonal/jump
        if (board[w1] === color || board[w2] === color) continue;
        const keyPoints: number[] = [];
        if (board[w1] === EMPTY) keyPoints.push(w1);
        if (board[w2] === EMPTY) keyPoints.push(w2);
        // If both waists are enemy stones, the knight's move is completely cut
        if (keyPoints.length === 0) continue;
        const threatened = board[w1] === opp || board[w2] === opp;
        consider(idx, toIdx, color, 'knight', 'loose', threatened, keyPoints);
      }

      // 4. 二間跳 (two-space jump): (r, c+3) and (r+3, c)
      if (c + 3 < size && board[r * size + (c + 3)] === color) {
        const m1 = r * size + (c + 1);
        const m2 = r * size + (c + 2);
        if (board[m1] === EMPTY && board[m2] === EMPTY) {
          const threatened =
            isCellColor(r - 1, c + 1, opp) ||
            isCellColor(r + 1, c + 1, opp) ||
            isCellColor(r - 1, c + 2, opp) ||
            isCellColor(r + 1, c + 2, opp);
          consider(idx, r * size + (c + 3), color, 'two_jump', 'loose', threatened, [m1, m2]);
        }
      }
      if (r + 3 < size && board[(r + 3) * size + c] === color) {
        const m1 = (r + 1) * size + c;
        const m2 = (r + 2) * size + c;
        if (board[m1] === EMPTY && board[m2] === EMPTY) {
          const threatened =
            isCellColor(r + 1, c - 1, opp) ||
            isCellColor(r + 1, c + 1, opp) ||
            isCellColor(r + 2, c - 1, opp) ||
            isCellColor(r + 2, c + 1, opp);
          consider(idx, (r + 3) * size + c, color, 'two_jump', 'loose', threatened, [m1, m2]);
        }
      }
    }
  }

  return Array.from(bestByPair.values(), (entry) => entry.link);
}
