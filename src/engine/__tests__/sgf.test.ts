import { describe, expect, it } from 'vitest';
import { applyMove, applyPass, createInitialState } from '../goEngine';
import { exportToSGF } from '../sgf';

describe('sgf export', () => {
  it('generates valid SGF FF[4] output with header, coordinates, and pass', () => {
    let state = createInitialState(9, 0, 7.5);
    state = applyMove(state, 2, 2)!.nextState;
    state = applyMove(state, 6, 6)!.nextState;
    state = applyPass(state);

    const sgf = exportToSGF(state, {
      blackName: '小黑',
      whiteName: '小白',
      result: 'B+2.5',
    });

    expect(sgf).toContain('GM[1]FF[4]');
    expect(sgf).toContain('SZ[9]KM[7.5]');
    expect(sgf).toContain('PB[小黑]PW[小白]');
    expect(sgf).toContain('RE[B+2.5]');
    expect(sgf).toContain(';B[cc]');
    expect(sgf).toContain(';W[gg]');
    expect(sgf).toContain(';B[]');
    expect(sgf.endsWith(')')).toBe(true);
  });

  it('includes handicap AB[...] stones when exporting a handicap game', () => {
    const state = createInitialState(9, 2);
    const sgf = exportToSGF(state);
    expect(sgf).toContain('HA[2]');
    expect(sgf).toContain('AB[');
  });
});
