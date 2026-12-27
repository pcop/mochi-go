import { chooseAIMove, getTopRecommendations } from './aiEngine';
import type { AIWorkerRequest, AIWorkerResponse } from './aiWorker';
import type { AIDifficulty, AIMoveRecommendation, GameState } from './types';

interface PendingTask<T> {
  resolve: (value: T) => void;
  reject: (err: unknown) => void;
}

class AIClient {
  private worker: Worker | null = null;
  private workerFailed = false;
  private nextId = 1;
  private latestMoveReqId = 0;
  private latestHintReqId = 0;
  private pending = new Map<number, PendingTask<unknown>>();

  private getWorker(): Worker | null {
    if (this.workerFailed) return null;
    if (this.worker) return this.worker;
    try {
      const w = new Worker(new URL('./aiWorker.ts', import.meta.url), {
        type: 'module',
      });
      w.onmessage = (event: MessageEvent<AIWorkerResponse>) => {
        const msg = event.data;
        const task = this.pending.get(msg.id);
        if (!task) return;
        this.pending.delete(msg.id);
        if (msg.type === 'error') {
          task.reject(new Error(msg.error));
        } else {
          task.resolve(msg.result);
        }
      };
      w.onerror = () => {
        this.workerFailed = true;
        this.worker?.terminate();
        this.worker = null;
      };
      this.worker = w;
      return w;
    } catch {
      this.workerFailed = true;
      return null;
    }
  }

  public cancelAll(): void {
    this.latestMoveReqId++;
    this.latestHintReqId++;
  }

  public async requestMove(
    state: GameState,
    difficulty: AIDifficulty,
  ): Promise<AIMoveRecommendation | null> {
    const reqTag = ++this.latestMoveReqId;
    const worker = this.getWorker();

    let result: AIMoveRecommendation;
    if (worker) {
      const id = this.nextId++;
      const payload: AIWorkerRequest = { id, type: 'chooseMove', state, difficulty };
      try {
        result = await new Promise<AIMoveRecommendation>((resolve, reject) => {
          this.pending.set(id, {
            resolve: resolve as (v: unknown) => void,
            reject,
          });
          worker.postMessage(payload);
        });
      } catch {
        result = await new Promise<AIMoveRecommendation>((resolve) => {
          setTimeout(() => resolve(chooseAIMove(state, difficulty)), 0);
        });
      }
    } else {
      result = await new Promise<AIMoveRecommendation>((resolve) => {
        setTimeout(() => resolve(chooseAIMove(state, difficulty)), 16);
      });
    }

    if (reqTag !== this.latestMoveReqId) return null;
    return result;
  }

  public async requestHints(
    state: GameState,
    count = 3,
  ): Promise<AIMoveRecommendation[] | null> {
    const reqTag = ++this.latestHintReqId;
    const worker = this.getWorker();

    let result: AIMoveRecommendation[];
    if (worker) {
      const id = this.nextId++;
      const payload: AIWorkerRequest = { id, type: 'hints', state, count };
      try {
        result = await new Promise<AIMoveRecommendation[]>((resolve, reject) => {
          this.pending.set(id, {
            resolve: resolve as (v: unknown) => void,
            reject,
          });
          worker.postMessage(payload);
        });
      } catch {
        result = await new Promise<AIMoveRecommendation[]>((resolve) => {
          setTimeout(() => resolve(getTopRecommendations(state, count)), 0);
        });
      }
    } else {
      result = await new Promise<AIMoveRecommendation[]>((resolve) => {
        setTimeout(() => resolve(getTopRecommendations(state, count)), 16);
      });
    }

    if (reqTag !== this.latestHintReqId) return null;
    return result;
  }
}

export const aiClient = new AIClient();
