import { describe, expect, it } from 'vitest';
import { TUTORIAL_STAGES } from '../../data/tutorials';
import { applyMove, createInitialState, isTrueEye, previewMove } from '../goEngine';
import { BLACK } from '../types';

describe('tutorial stages validation', () => {
  it('all 5 stages are legally solvable step-by-step', () => {
    expect(TUTORIAL_STAGES).toHaveLength(5);

    for (const stage of TUTORIAL_STAGES) {
      let state = createInitialState(stage.size, 0, 7.5, stage.board, stage.firstTurn);
      for (const step of stage.steps) {
        const [r, c] = step.acceptedMoves[0];
        const res = applyMove(state, r, c);
        expect(res, `Stage ${stage.id} move (${r},${c}) should be valid`).not.toBeNull();
        state = res!.nextState;

        if (stage.id === 'tut_ko_illegal' && step.autoReply) {
          // Verify Ko point blocks immediate recapture by White
          const koPreview = previewMove(state, 2, 2);
          expect(koPreview.valid).toBe(false);
          expect(koPreview.reason).toBe('ko');
          // Verify corner (0,0) is suicide showcase for Black
          expect(previewMove({ ...state, currentTurn: BLACK }, 0, 0).reason).toBe('suicide');
        }

        if (step.autoReply) {
          const reply = applyMove(state, step.autoReply.row, step.autoReply.col);
          expect(reply, `Stage ${stage.id} autoReply should be valid`).not.toBeNull();
          state = reply!.nextState;
        }
      }

      // Stage 5 should leave two distinct true eyes at (0,0) and (0,2)
      if (stage.id === 'tut_two_eyes') {
        expect(isTrueEye(state.board, 5, 0, BLACK)).toBe(true);
        expect(isTrueEye(state.board, 5, 2, BLACK)).toBe(true);
      }
    }
  });
});
