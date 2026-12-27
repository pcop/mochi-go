import { describe, expect, it } from 'vitest';
import {
  applyMove,
  applyPass,
  createInitialState,
  detectBlunder,
  estimateTerritory,
  getAllGroups,
  getGroupAt,
  getHandicapPoints,
  getPotentialLinks,
  isTrueEye,
  previewMove,
  toggleDeadGroup,
  undoMove,
} from '../goEngine';
import { BLACK, EMPTY, WHITE } from '../types';

describe('goEngine core rules', () => {
  it('merges same-color adjacent stones and computes shared liberties', () => {
    let state = createInitialState(9);
    state = applyMove(state, 4, 4)!.nextState; // B center (4 libs)
    state = applyMove(state, 0, 0)!.nextState; // W corner (2 libs)
    state = applyMove(state, 4, 5)!.nextState; // B adjacent (6 libs)

    const grp = getGroupAt(state.board, 9, 4 * 9 + 4);
    expect(grp).not.toBeNull();
    expect(grp!.stones).toHaveLength(2);
    expect(grp!.libertyCount).toBe(6);

    const { groups } = getAllGroups(state.board, 9);
    expect(groups).toHaveLength(2);
  });

  it('handles 19x19 group liberty tracking accurately', () => {
    let state = createInitialState(19);
    state = applyMove(state, 3, 3)!.nextState; // B
    state = applyMove(state, 15, 15)!.nextState; // W
    const grp = getGroupAt(state.board, 19, 3 * 19 + 3);
    expect(grp!.libertyCount).toBe(4);
  });

  it('captures a single stone and multi-stone group', () => {
    // Single stone capture at (2,2)
    const board = new Array<number>(5 * 5).fill(EMPTY);
    board[1 * 5 + 2] = BLACK;
    board[2 * 5 + 1] = BLACK;
    board[2 * 5 + 3] = BLACK;
    board[2 * 5 + 2] = WHITE;

    const state = createInitialState(5, 0, 7.5, board, BLACK);
    const res = applyMove(state, 3, 2);
    expect(res).not.toBeNull();
    expect(res!.preview.capturedStones).toEqual([2 * 5 + 2]);
    expect(res!.nextState.board[2 * 5 + 2]).toBe(EMPTY);
    expect(res!.nextState.captures.black).toBe(1);

    // Multi-stone capture: 2 white stones at (2,1),(2,2)
    const board2 = new Array<number>(5 * 5).fill(EMPTY);
    board2[2 * 5 + 1] = WHITE;
    board2[2 * 5 + 2] = WHITE;
    board2[1 * 5 + 1] = BLACK;
    board2[1 * 5 + 2] = BLACK;
    board2[3 * 5 + 1] = BLACK;
    board2[3 * 5 + 2] = BLACK;
    board2[2 * 5 + 0] = BLACK;
    const state2 = createInitialState(5, 0, 7.5, board2, BLACK);
    const res2 = applyMove(state2, 2, 3);
    expect(res2).not.toBeNull();
    expect(res2!.preview.capturedStones).toHaveLength(2);
    expect(res2!.nextState.captures.black).toBe(2);
  });

  it('rejects suicide moves, but allows moves that capture to create liberties', () => {
    // Corner suicide at (0,0)
    const board = new Array<number>(5 * 5).fill(EMPTY);
    board[0 * 5 + 1] = WHITE;
    board[1 * 5 + 0] = WHITE;
    const state = createInitialState(5, 0, 7.5, board, BLACK);
    const p = previewMove(state, 0, 0);
    expect(p.valid).toBe(false);
    expect(p.reason).toBe('suicide');

    // Capture resolves suicide
    board[0 * 5 + 2] = BLACK;
    board[1 * 5 + 1] = BLACK;
    board[2 * 5 + 0] = BLACK;
    const state2 = createInitialState(5, 0, 7.5, board, BLACK);
    const p2 = previewMove(state2, 0, 0);
    expect(p2.valid).toBe(true);
    expect(p2.capturedStones).toHaveLength(2);
  });

  it('enforces Ko rule and clears Ko after an intervening move', () => {
    const board = new Array<number>(5 * 5).fill(EMPTY);
    board[1 * 5 + 2] = BLACK;
    board[2 * 5 + 1] = BLACK;
    board[3 * 5 + 2] = BLACK;
    board[2 * 5 + 2] = WHITE;
    board[1 * 5 + 3] = WHITE;
    board[2 * 5 + 4] = WHITE;
    board[3 * 5 + 3] = WHITE;

    const s0 = createInitialState(5, 0, 7.5, board, BLACK);
    const s1 = applyMove(s0, 2, 3)!.nextState;
    expect(s1.koPoint).toBe(2 * 5 + 2);

    // Immediate recapture by White at (2,2) must be rejected
    const pKo = previewMove(s1, 2, 2);
    expect(pKo.valid).toBe(false);
    expect(pKo.reason).toBe('ko');

    // After White plays elsewhere and Black plays elsewhere, Ko clears
    const s2 = applyMove(s1, 0, 0)!.nextState;
    expect(s2.koPoint).toBeNull();
    const s3 = applyMove(s2, 4, 4)!.nextState;
    const pAfter = previewMove(s3, 2, 2);
    expect(pAfter.valid).toBe(true);
  });

  it('detects true eyes in corner, edge, and center', () => {
    const b = new Array<number>(5 * 5).fill(EMPTY);
    // Corner true eye at (0,0)
    b[0 * 5 + 1] = BLACK;
    b[1 * 5 + 0] = BLACK;
    b[1 * 5 + 1] = BLACK;
    expect(isTrueEye(b, 5, 0, BLACK)).toBe(true);

    // Add enemy diagonal -> false eye on corner
    b[1 * 5 + 1] = WHITE;
    expect(isTrueEye(b, 5, 0, BLACK)).toBe(false);

    // Center true eye at (2,2) with 1 enemy diagonal allowed
    const b2 = new Array<number>(5 * 5).fill(EMPTY);
    b2[1 * 5 + 2] = BLACK;
    b2[3 * 5 + 2] = BLACK;
    b2[2 * 5 + 1] = BLACK;
    b2[2 * 5 + 3] = BLACK;
    b2[1 * 5 + 1] = WHITE; // 1 enemy diagonal still true eye
    expect(isTrueEye(b2, 5, 2 * 5 + 2, BLACK)).toBe(true);
    b2[3 * 5 + 3] = WHITE; // 2 enemy diagonals -> false eye
    expect(isTrueEye(b2, 5, 2 * 5 + 2, BLACK)).toBe(false);
  });

  it('detects beginner blunders: filled_eye, self_atari, ignored_atari', () => {
    // Self-atari
    const b1 = new Array<number>(5 * 5).fill(EMPTY);
    b1[0 * 5 + 1] = WHITE;
    b1[1 * 5 + 2] = WHITE;
    const s1 = createInitialState(5, 0, 7.5, b1, BLACK);
    const p1 = previewMove(s1, 0, 2);
    expect(p1.valid).toBe(true);
    expect(p1.selfAtari).toBe(true);
    expect(detectBlunder(s1, 0, 2, p1)?.type).toBe('self_atari');

    // Filled eye
    const b2 = new Array<number>(5 * 5).fill(EMPTY);
    b2[0 * 5 + 1] = BLACK;
    b2[1 * 5 + 0] = BLACK;
    b2[1 * 5 + 1] = BLACK;
    const s2 = createInitialState(5, 0, 7.5, b2, BLACK);
    const p2 = previewMove(s2, 0, 0);
    expect(detectBlunder(s2, 0, 0, p2)?.type).toBe('filled_eye');

    // Ignored atari of 2-stone friendly group
    const b3 = new Array<number>(5 * 5).fill(EMPTY);
    b3[2 * 5 + 1] = BLACK;
    b3[2 * 5 + 2] = BLACK;
    b3[1 * 5 + 1] = WHITE;
    b3[1 * 5 + 2] = WHITE;
    b3[2 * 5 + 0] = WHITE;
    b3[3 * 5 + 1] = WHITE;
    b3[3 * 5 + 2] = WHITE;
    const s3 = createInitialState(5, 0, 7.5, b3, BLACK);
    const p3 = previewMove(s3, 4, 4);
    expect(detectBlunder(s3, 4, 4, p3)?.type).toBe('ignored_atari');
  });

  it('restores exact state, captures, and Ko point on undo', () => {
    const board = new Array<number>(5 * 5).fill(EMPTY);
    board[1 * 5 + 2] = BLACK;
    board[2 * 5 + 1] = BLACK;
    board[3 * 5 + 2] = BLACK;
    board[2 * 5 + 2] = WHITE;
    board[1 * 5 + 3] = WHITE;
    board[2 * 5 + 4] = WHITE;
    board[3 * 5 + 3] = WHITE;

    const s0 = createInitialState(5, 0, 7.5, board, BLACK);
    const s1 = applyMove(s0, 2, 3)!.nextState;
    const s2 = applyMove(s1, 0, 0)!.nextState;

    const backTo1 = undoMove(s2, 1);
    expect(backTo1.koPoint).toBe(2 * 5 + 2);
    expect(backTo1.captures.black).toBe(1);
    expect(backTo1.board[0]).toBe(EMPTY);

    const backTo0 = undoMove(s2, 2);
    expect(backTo0.board[2 * 5 + 2]).toBe(WHITE);
    expect(backTo0.captures.black).toBe(0);
    expect(backTo0.koPoint).toBeNull();
  });

  it('computes Chinese area score with dead stones and komi', () => {
    // 5x5 board: Black wall at col 2 (owns cols 0,1 = 10 empty + 5 stones = 15),
    // White wall at col 3 (owns col 4 = 5 empty + 5 stones + 7.5 komi = 17.5)
    const board = new Array<number>(5 * 5).fill(EMPTY);
    for (let r = 0; r < 5; r++) {
      board[r * 5 + 2] = BLACK;
      board[r * 5 + 3] = WHITE;
    }

    const score = estimateTerritory(board, 5, [], 7.5);
    expect(score.blackStones).toBe(5);
    expect(score.blackTerritory).toBe(10); // cols 0 & 1
    expect(score.blackScore).toBe(15);
    expect(score.whiteStones).toBe(5);
    expect(score.whiteTerritory).toBe(5); // col 4
    expect(score.whiteScore).toBe(17.5);
    expect(score.lead).toBe(-2.5);

    // Toggle entire White wall as dead -> entire board becomes Black area
    const scoredState = toggleDeadGroup(
      applyPass(applyPass(createInitialState(5, 0, 7.5, board, BLACK))),
      2,
      3,
    );
    const afterToggle = estimateTerritory(scoredState.board, 5, scoredState.deadStones, 7.5);
    expect(afterToggle.blackScore).toBe(25);
  });

  it('places handicap stones properly and adjusts turn & komi', () => {
    const pts = getHandicapPoints(9, 4);
    expect(pts).toHaveLength(4);
    const state = createInitialState(9, 4);
    expect(state.handicap).toBe(4);
    expect(state.currentTurn).toBe(WHITE);
    expect(state.komi).toBe(0.5);
    for (const [r, c] of pts) {
      expect(state.board[r * 9 + c]).toBe(BLACK);
    }
  });

  it('detects potential shape links and deduplicates between groups', () => {
    // 1. Diagonal (小尖)
    const bDiag = new Array<number>(9 * 9).fill(EMPTY);
    bDiag[3 * 9 + 3] = BLACK;
    bDiag[4 * 9 + 4] = BLACK;
    const diagLinks = getPotentialLinks(bDiag, 9);
    expect(diagLinks).toHaveLength(1);
    expect(diagLinks[0].type).toBe('diagonal');
    expect(diagLinks[0].strength).toBe('tight');
    expect(diagLinks[0].threatened).toBe(false);

    // 2. Diagonal threatened by 1 enemy stone, and omitted when both corners blocked
    bDiag[3 * 9 + 4] = WHITE;
    const diagThreat = getPotentialLinks(bDiag, 9);
    expect(diagThreat).toHaveLength(1);
    expect(diagThreat[0].threatened).toBe(true);
    bDiag[4 * 9 + 3] = WHITE;
    expect(getPotentialLinks(bDiag, 9)).toHaveLength(0);

    // 3. One-space jump (一間跳) & threatened by flank
    const bOne = new Array<number>(9 * 9).fill(EMPTY);
    bOne[4 * 9 + 2] = WHITE;
    bOne[4 * 9 + 4] = WHITE;
    const oneLinks = getPotentialLinks(bOne, 9);
    expect(oneLinks).toHaveLength(1);
    expect(oneLinks[0].type).toBe('one_jump');
    expect(oneLinks[0].keyPoints).toEqual([4 * 9 + 3]);
    bOne[3 * 9 + 3] = BLACK;
    expect(getPotentialLinks(bOne, 9)[0].threatened).toBe(true);

    // 4. Knight's move (小飛) & cut when both waists occupied by opponent
    const bKnight = new Array<number>(9 * 9).fill(EMPTY);
    bKnight[3 * 9 + 3] = BLACK;
    bKnight[4 * 9 + 5] = BLACK;
    const kLinks = getPotentialLinks(bKnight, 9);
    expect(kLinks).toHaveLength(1);
    expect(kLinks[0].type).toBe('knight');
    expect(kLinks[0].strength).toBe('loose');
    bKnight[3 * 9 + 4] = WHITE;
    expect(getPotentialLinks(bKnight, 9)[0].threatened).toBe(true);
    bKnight[4 * 9 + 4] = WHITE;
    expect(getPotentialLinks(bKnight, 9)).toHaveLength(0);

    // 5. Two-space jump (二間跳)
    const bTwo = new Array<number>(9 * 9).fill(EMPTY);
    bTwo[2 * 9 + 2] = BLACK;
    bTwo[2 * 9 + 5] = BLACK;
    const twoLinks = getPotentialLinks(bTwo, 9);
    expect(twoLinks).toHaveLength(1);
    expect(twoLinks[0].type).toBe('two_jump');
    expect(twoLinks[0].strength).toBe('loose');
    expect(twoLinks[0].keyPoints).toEqual([2 * 9 + 3, 2 * 9 + 4]);

    // 6. Ignores pairs inside the same fused group
    const bFused = new Array<number>(9 * 9).fill(EMPTY);
    bFused[2 * 9 + 2] = BLACK;
    bFused[2 * 9 + 3] = BLACK;
    bFused[2 * 9 + 4] = BLACK;
    expect(getPotentialLinks(bFused, 9)).toHaveLength(0);

    // 7. Deduplicates multiple links between the same 2 groups to 1 strongest (diagonal beats two_jump)
    const bDedup = new Array<number>(9 * 9).fill(EMPTY);
    // Group A: (3,2)-(3,3)
    bDedup[3 * 9 + 2] = BLACK;
    bDedup[3 * 9 + 3] = BLACK;
    // Group B: (4,4)-(4,5) -> has diagonal (3,3)-(4,4) AND knight (3,2)-(4,4) AND knight (3,3)-(4,5)
    bDedup[4 * 9 + 4] = BLACK;
    bDedup[4 * 9 + 5] = BLACK;
    const dedupLinks = getPotentialLinks(bDedup, 9);
    expect(dedupLinks).toHaveLength(1);
    expect(dedupLinks[0].type).toBe('diagonal');
  });
});
