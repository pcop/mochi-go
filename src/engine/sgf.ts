import { getHandicapPoints } from './goEngine';
import { BLACK, WHITE, type GameState } from './types';

function toSgfCoord(row: number, col: number): string {
  if (row < 0 || col < 0) return '';
  const c = String.fromCharCode(97 + col);
  const r = String.fromCharCode(97 + row);
  return `${c}${r}`;
}

function escapeSgfText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/]/g, '\\]');
}

export function exportToSGF(
  state: GameState,
  meta?: { blackName?: string; whiteName?: string; result?: string },
): string {
  const parts: string[] = [];
  const blackName = escapeSgfText(meta?.blackName ?? '黑方');
  const whiteName = escapeSgfText(meta?.whiteName ?? '白方');

  parts.push(
    `(;GM[1]FF[4]CA[UTF-8]AP[MochiGo:1.0]SZ[${state.size}]KM[${state.komi}]PB[${blackName}]PW[${whiteName}]`,
  );

  if (state.handicap >= 2) {
    parts.push(`HA[${state.handicap}]`);
  }
  if (meta?.result) {
    parts.push(`RE[${escapeSgfText(meta.result)}]`);
  }

  // Output preset Black stones (handicap or custom board)
  if (state.history.length === 0) {
    const ab: string[] = [];
    const aw: string[] = [];
    for (let i = 0; i < state.board.length; i++) {
      const v = state.board[i];
      if (v === BLACK) ab.push(`[${toSgfCoord(Math.floor(i / state.size), i % state.size)}]`);
      else if (v === WHITE) aw.push(`[${toSgfCoord(Math.floor(i / state.size), i % state.size)}]`);
    }
    if (ab.length > 0) parts.push(`AB${ab.join('')}`);
    if (aw.length > 0) parts.push(`AW${aw.join('')}`);
  } else if (state.initialBoard) {
    const ab: string[] = [];
    const aw: string[] = [];
    for (let i = 0; i < state.initialBoard.length; i++) {
      const v = state.initialBoard[i];
      if (v === BLACK) ab.push(`[${toSgfCoord(Math.floor(i / state.size), i % state.size)}]`);
      else if (v === WHITE) aw.push(`[${toSgfCoord(Math.floor(i / state.size), i % state.size)}]`);
    }
    if (ab.length > 0) parts.push(`AB${ab.join('')}`);
    if (aw.length > 0) parts.push(`AW${aw.join('')}`);
  } else if (state.handicap >= 2) {
    const pts = getHandicapPoints(state.size, state.handicap);
    if (pts.length > 0) {
      parts.push(`AB${pts.map(([r, c]) => `[${toSgfCoord(r, c)}]`).join('')}`);
    }
  }

  for (const move of state.history) {
    const color = move.color === BLACK ? 'B' : 'W';
    const coord = move.pass ? '' : toSgfCoord(move.row, move.col);
    parts.push(`;${color}[${coord}]`);
  }

  parts.push(')');
  return parts.join('');
}
