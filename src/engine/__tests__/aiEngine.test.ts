import { describe, expect, it } from 'vitest';
import { chooseAIMove, getTopRecommendations } from '../aiEngine';
import { createInitialState, previewMove } from '../goEngine';
import { BLACK, EMPTY, WHITE } from '../types';

describe('aiEngine', () => {
  it('returns legal moves on 9x9, 13x13, and 19x19 within reasonable time', () => {
    for (const size of [9, 13, 19] as const) {
      const state = createInitialState(size);
      const t0 = Date.now();
      const move = chooseAIMove(state, 'intermediate');
      const elapsed = Date.now() - t0;
      expect(elapsed).toBeLessThan(2000);
      expect(move.pass).not.toBe(true);
      expect(previewMove(state, move.row, move.col).valid).toBe(true);
    }
  });

  it('captures an obvious 1-liberty enemy stone', () => {
    const b = new Array<number>(9 * 9).fill(EMPTY);
    b[4 * 9 + 4] = WHITE;
    b[3 * 9 + 4] = BLACK;
    b[4 * 9 + 3] = BLACK;
    b[4 * 9 + 5] = BLACK;
    const state = createInitialState(9, 0, 7.5, b, BLACK);
    const move = chooseAIMove(state, 'advanced');
    expect(move.row).toBe(5);
    expect(move.col).toBe(4);
    expect(move.tag).toBe('提子好手');
  });

  it('saves its own 2-stone group in Atari', () => {
    const b = new Array<number>(9 * 9).fill(EMPTY);
    b[4 * 9 + 3] = BLACK;
    b[4 * 9 + 4] = BLACK;
    b[3 * 9 + 3] = WHITE;
    b[3 * 9 + 4] = WHITE;
    b[4 * 9 + 2] = WHITE;
    b[5 * 9 + 3] = WHITE;
    b[5 * 9 + 4] = WHITE;
    const state = createInitialState(9, 0, 7.5, b, BLACK);
    const move = chooseAIMove(state, 'advanced');
    expect(move.row).toBe(4);
    expect(move.col).toBe(5);
    expect(move.tag).toBe('救活危棋');
  });

  it('returns up to 3 distinct valid recommendations with Traditional Chinese tags and reasons', () => {
    const state = createInitialState(9);
    const recs = getTopRecommendations(state, 3);
    expect(recs.length).toBe(3);
    const coords = new Set(recs.map((r) => `${r.row},${r.col}`));
    expect(coords.size).toBe(3);
    for (const r of recs) {
      expect(previewMove(state, r.row, r.col).valid).toBe(true);
      expect(r.tag.length).toBeGreaterThan(0);
      expect(r.reason.length).toBeGreaterThan(0);
      expect(r.winRate).toBeGreaterThanOrEqual(0);
      expect(r.winRate).toBeLessThanOrEqual(100);
    }
  });
});
