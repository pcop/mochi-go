export const EMPTY = 0 as const;
export const BLACK = 1 as const;
export const WHITE = 2 as const;

export type CellState = typeof EMPTY | typeof BLACK | typeof WHITE;
export type StoneColor = typeof BLACK | typeof WHITE;
export type GameBoardSize = 9 | 13 | 19;
export type AIDifficulty = 'beginner' | 'intermediate' | 'advanced';
export type GameMode = 'pve' | 'pvp';
export type GamePhase = 'playing' | 'scoring' | 'finished';

export interface GroupInfo {
  id: number;
  color: StoneColor;
  stones: number[];
  liberties: number[];
  libertyCount: number;
}

export type PotentialLinkType = 'diagonal' | 'one_jump' | 'knight' | 'two_jump';

export interface PotentialLink {
  id: string;
  color: StoneColor;
  fromIdx: number;
  toIdx: number;
  groupA: number;
  groupB: number;
  type: PotentialLinkType;
  strength: 'tight' | 'loose';
  threatened: boolean;
  keyPoints: number[];
}

export interface MoveRecord {
  row: number;
  col: number;
  color: StoneColor;
  pass: boolean;
  captured: number[];
  timestamp: number;
}

export interface GameState {
  size: number;
  board: number[];
  currentTurn: StoneColor;
  koPoint: number | null;
  previousHashes: string[];
  captures: {
    black: number;
    white: number;
  };
  consecutivePasses: number;
  phase: GamePhase;
  deadStones: number[];
  history: MoveRecord[];
  komi: number;
  handicap: number;
  lastMove: number | null;
  initialBoard?: number[];
  initialTurn?: StoneColor;
}

export interface MovePreview {
  valid: boolean;
  reason?: 'occupied' | 'suicide' | 'ko';
  capturedStones: number[];
  resultingLiberties: number;
  savesAtari: boolean;
  putsOpponentInAtari: number[];
  selfAtari: boolean;
  fillsOwnEye: boolean;
}

export interface TerritoryResult {
  owner: number[];
  blackTerritory: number;
  whiteTerritory: number;
  blackStones: number;
  whiteStones: number;
  blackScore: number;
  whiteScore: number;
  komi: number;
  lead: number; // positive = Black ahead, negative = White ahead
}

export interface AIMoveRecommendation {
  row: number;
  col: number;
  pass?: boolean;
  score: number;
  winRate: number; // 0..100 for side to move
  tag: string;
  reason: string;
}

export interface BlunderAlert {
  type: 'ignored_atari' | 'self_atari' | 'filled_eye';
  title: string;
  message: string;
  affectedPoints: number[];
}

export function oppositeColor(color: StoneColor): StoneColor {
  return color === BLACK ? WHITE : BLACK;
}

export function coordToLabel(row: number, col: number, size: number): string {
  const letters = 'ABCDEFGHJKLMNOPQRST';
  const colLabel = letters[col] ?? String(col + 1);
  const rowLabel = size - row;
  return `${colLabel}${rowLabel}`;
}
