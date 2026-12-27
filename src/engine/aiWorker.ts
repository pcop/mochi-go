import { chooseAIMove, getTopRecommendations } from './aiEngine';
import type { AIDifficulty, AIMoveRecommendation, GameState } from './types';

export type AIWorkerRequest =
  | {
      id: number;
      type: 'chooseMove';
      state: GameState;
      difficulty: AIDifficulty;
    }
  | {
      id: number;
      type: 'hints';
      state: GameState;
      count: number;
    };

export type AIWorkerResponse =
  | {
      id: number;
      type: 'chooseMove';
      result: AIMoveRecommendation;
    }
  | {
      id: number;
      type: 'hints';
      result: AIMoveRecommendation[];
    }
  | {
      id: number;
      type: 'error';
      error: string;
    };

self.onmessage = (event: MessageEvent<AIWorkerRequest>) => {
  const msg = event.data;
  try {
    if (msg.type === 'chooseMove') {
      const result = chooseAIMove(msg.state, msg.difficulty);
      const response: AIWorkerResponse = { id: msg.id, type: 'chooseMove', result };
      self.postMessage(response);
    } else if (msg.type === 'hints') {
      const result = getTopRecommendations(msg.state, msg.count);
      const response: AIWorkerResponse = { id: msg.id, type: 'hints', result };
      self.postMessage(response);
    }
  } catch (err) {
    const response: AIWorkerResponse = {
      id: msg.id,
      type: 'error',
      error: err instanceof Error ? err.message : String(err),
    };
    self.postMessage(response);
  }
};
