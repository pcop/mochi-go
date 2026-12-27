import {
  applyMove,
  estimateInfluenceTerritory,
  getAllGroups,
  getDiagonals,
  getGroupAt,
  getNeighbors,
  getStarPoints,
  isTrueEye,
  previewMove,
} from './goEngine';
import {
  BLACK,
  EMPTY,
  oppositeColor,
  type AIDifficulty,
  type AIMoveRecommendation,
  type GameState,
  type StoneColor,
} from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function getLineDistance(row: number, col: number, size: number): number {
  return Math.min(row, col, size - 1 - row, size - 1 - col);
}

/**
 * Evaluates all legal empty points with beginner-friendly heuristic scores,
 * tags, and Traditional Chinese plain-language explanations.
 */
export function evaluateCandidates(state: GameState): AIMoveRecommendation[] {
  const { size, board, currentTurn } = state;
  const opp = oppositeColor(currentTurn);
  const { groups, stoneToGroup } = getAllGroups(board, size);
  const starSet = new Set(getStarPoints(size).map(([r, c]) => r * size + c));
  const stoneCount = board.reduce((acc, v) => acc + (v !== EMPTY ? 1 : 0), 0);
  const isOpening = stoneCount < Math.max(8, Math.floor(size * size * 0.12));

  // Precompute friendly/enemy groups currently in Atari or with 2 liberties
  const friendlyAtariLibs = new Map<number, number>(); // libIdx -> max stones saved
  const friendlyTwoLibLibs = new Map<number, number>();
  const enemyAtariLibs = new Map<number, number>();
  const enemyTwoLibLibs = new Map<number, number>();

  for (const grp of groups) {
    if (grp.color === currentTurn) {
      if (grp.libertyCount === 1) {
        const lib = grp.liberties[0];
        friendlyAtariLibs.set(lib, Math.max(friendlyAtariLibs.get(lib) ?? 0, grp.stones.length));
      } else if (grp.libertyCount === 2) {
        for (const lib of grp.liberties) {
          friendlyTwoLibLibs.set(lib, Math.max(friendlyTwoLibLibs.get(lib) ?? 0, grp.stones.length));
        }
      }
    } else {
      if (grp.libertyCount === 1) {
        const lib = grp.liberties[0];
        enemyAtariLibs.set(lib, Math.max(enemyAtariLibs.get(lib) ?? 0, grp.stones.length));
      } else if (grp.libertyCount === 2) {
        for (const lib of grp.liberties) {
          enemyTwoLibLibs.set(lib, Math.max(enemyTwoLibLibs.get(lib) ?? 0, grp.stones.length));
        }
      }
    }
  }

  const recommendations: AIMoveRecommendation[] = [];

  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const idx = row * size + col;
      if (board[idx] !== EMPTY) continue;

      const preview = previewMove(state, row, col);
      if (!preview.valid) continue;

      // Skip filling own true eye unless it captures enemy stones
      if (preview.fillsOwnEye && preview.capturedStones.length === 0) continue;

      let score = 0;
      let tag = '穩健落子';
      let reason = '這步能讓盤面保持平衡，慢慢累積地盤喔！';
      let bestPriority = 0;

      const setTag = (priority: number, nextTag: string, nextReason: string) => {
        if (priority >= bestPriority) {
          bestPriority = priority;
          tag = nextTag;
          reason = nextReason;
        }
      };

      // 1. Capturing opponent stones
      if (preview.capturedStones.length > 0) {
        const capCount = preview.capturedStones.length;
        score += 180 + capCount * 55;
        setTag(
          100,
          '提子好手',
          `這一步可以直接吃掉對方 ${capCount} 顆棋子，同時讓自己的氣變超寬喔！`,
        );
      }

      // 2. Saving own group in Atari
      if (friendlyAtariLibs.has(idx)) {
        const savedSize = friendlyAtariLibs.get(idx)!;
        if (preview.resultingLiberties >= 2) {
          score += 155 + savedSize * 28;
          setTag(
            90,
            '救活危棋',
            `快！這 ${savedSize} 顆棋子快沒氣了，下這裡就能把氣接起來逃跑喔！`,
          );
        } else {
          // Extending into another Atari is usually wasteful unless capturing
          score -= 18;
        }
      }

      // 3. Putting opponent in Atari
      if (preview.putsOpponentInAtari.length > 0 && !preview.selfAtari) {
        const targetCount = preview.putsOpponentInAtari.length;
        score += 68 + targetCount * 18;
        setTag(
          80,
          '叫吃進攻',
          `搶先喊「叫吃」！讓對方 ${targetCount} 顆棋只剩 1 口氣，製造壓力吧！`,
        );
      }

      // 4. Connecting distinct friendly groups
      const neighbors = getNeighbors(idx, size);
      const adjacentFriendlyGroups = new Set<number>();
      const adjacentEnemyGroups = new Set<number>();
      let emptyNeighbors = 0;
      let friendlyNeighbors = 0;
      let enemyNeighbors = 0;

      for (const nb of neighbors) {
        const cell = board[nb];
        if (cell === EMPTY) {
          emptyNeighbors++;
        } else if (cell === currentTurn) {
          friendlyNeighbors++;
          const g = stoneToGroup.get(nb);
          if (g) adjacentFriendlyGroups.add(g.id);
        } else if (cell === opp) {
          enemyNeighbors++;
          const g = stoneToGroup.get(nb);
          if (g) adjacentEnemyGroups.add(g.id);
        }
      }

      if (adjacentFriendlyGroups.size >= 2 && !preview.selfAtari) {
        let lowLibBonus = 0;
        for (const nb of neighbors) {
          const g = stoneToGroup.get(nb);
          if (g && g.color === currentTurn && g.libertyCount <= 3) lowLibBonus += 18;
        }
        score += 38 + lowLibBonus;
        setTag(
          65,
          '連結補強',
          '把兩塊同色棋連在一起，氣會共用變超多，變得超堅固！',
        );
      }

      // 5. Cutting opponent distinct groups
      if (adjacentEnemyGroups.size >= 2 && !preview.selfAtari) {
        score += 42;
        setTag(
          70,
          '切斷對手',
          '切開對方的棋子，讓它們沒辦法手牽手互相保護喔！',
        );
      }

      // 6. Extending a 2-liberty friendly group
      if (friendlyTwoLibLibs.has(idx) && preview.resultingLiberties >= 3) {
        const grpSize = friendlyTwoLibLibs.get(idx)!;
        score += 28 + Math.min(grpSize * 5, 22);
        setTag(
          55,
          '延氣穩守',
          '幫快要緊張的棋多長出幾口氣，先站穩腳跟比較安心！',
        );
      }

      // 7. Diagonal / nearby contact fighting or tiger's mouth
      const diags = getDiagonals(idx, size);
      let friendlyDiags = 0;
      let enemyDiags = 0;
      for (const d of diags) {
        if (board[d] === currentTurn) friendlyDiags++;
        else if (board[d] === opp) enemyDiags++;
      }

      // Distance from nearest existing stone (for territory expansion / spacing)
      const lineDist = getLineDistance(row, col, size);
      if (isOpening) {
        if (starSet.has(idx)) {
          score += 40;
          setTag(50, '金角大場', '開局先佔星位或角落，就像蓋房子先打地基，圍地最有效率！');
        } else if (lineDist === 2 || lineDist === 3) {
          score += 26;
          setTag(40, '邊線展開', '往三線或四線發展，兼顧角落的安全與往中央擴張！');
        } else if (lineDist === 0) {
          score -= 30;
        }
      } else {
        // Middle game balance: gently prefer lines 2..4 over line 0 edge
        if (lineDist === 0) score -= 18;
        else if (lineDist === 1) score -= 6;
        else if (lineDist >= 2 && lineDist <= 4) score += 8;
      }

      // Local influence / expansion value
      let localFriendly = friendlyNeighbors * 1.2 + friendlyDiags * 0.7;
      let localEnemy = enemyNeighbors * 1.2 + enemyDiags * 0.7;
      if (localFriendly === 0 && localEnemy === 0) {
        // Open space exploration
        let nearbyAny = 0;
        const rStart = Math.max(0, row - 2);
        const rEnd = Math.min(size - 1, row + 2);
        const cStart = Math.max(0, col - 2);
        const cEnd = Math.min(size - 1, col + 2);
        for (let r = rStart; r <= rEnd; r++) {
          for (let c = cStart; c <= cEnd; c++) {
            if (board[r * size + c] !== EMPTY) nearbyAny++;
          }
        }
        if (nearbyAny > 0 && nearbyAny <= 4) {
          score += 18;
          setTag(35, '擴張地盤', '在附近的空曠地帶落子，把自己的粉彩地盤越圍越大！');
        }
      } else if (localFriendly >= 1 && localEnemy >= 1) {
        score += 14 + Math.min(emptyNeighbors * 3, 9);
        setTag(30, '爭奪邊界', '這是雙方交戰的邊界，搶先一步能多圍不少地喔！');
      } else if (localFriendly >= 2 && enemyNeighbors === 0) {
        score += 6;
      }

      // Penalize self-atari strongly unless it captures or gives meaningful ko/attack
      if (preview.selfAtari && preview.capturedStones.length === 0) {
        score -= 130;
        tag = '危險送吃';
        reason = '這手下去自己只剩 1 口氣，容易被對方一口吃掉喔！';
      }

      // Slight penalty if playing directly adjacent to a huge solid friendly wall with no enemy nearby
      if (friendlyNeighbors >= 3 && enemyNeighbors === 0 && enemyDiags === 0 && preview.capturedStones.length === 0) {
        score -= 22;
      }

      // Center tie-breaker (soft)
      const center = (size - 1) / 2;
      const distCenter = Math.hypot(row - center, col - center);
      score += (size - distCenter) * 0.25;

      recommendations.push({
        row,
        col,
        score,
        winRate: 50,
        tag,
        reason,
      });
    }
  }

  recommendations.sort((a, b) => b.score - a.score);

  // Convert relative heuristic score to intuitive 0..100 confidence/winRate preview
  if (recommendations.length > 0) {
    const topScore = recommendations[0].score;
    for (const rec of recommendations) {
      const diff = rec.score - topScore;
      const base = 50 + clamp(topScore / 8, -18, 28);
      rec.winRate = Math.round(clamp(base + diff * 0.35, 12, 92));
    }
  }

  return recommendations;
}

/**
 * Fast tactical rollout move picker for lightweight MCTS playouts.
 */
function pickRolloutMove(
  board: number[],
  size: number,
  color: StoneColor,
  koPoint: number | null,
): number {
  const n = size * size;
  const opp = oppositeColor(color);
  // Sample a subset of empty points on larger boards for speed
  const empties: number[] = [];
  for (let i = 0; i < n; i++) {
    if (board[i] === EMPTY && i !== koPoint) {
      empties.push(i);
    }
  }
  if (empties.length === 0) return -1;

  // Prefer immediate capture or Atari escape among sampled spots
  const sampleLimit = size >= 19 ? 28 : empties.length;
  const step = empties.length > sampleLimit ? Math.floor(empties.length / sampleLimit) : 1;
  const offset = Math.floor(Math.random() * step);

  let fallback = -1;
  for (let k = offset; k < empties.length; k += step) {
    const idx = empties[k];
    if (isTrueEye(board, size, idx, color)) continue;
    const neighbors = getNeighbors(idx, size);
    let captures = false;
    let emptyLib = 0;
    for (const nb of neighbors) {
      if (board[nb] === EMPTY) emptyLib++;
      else if (board[nb] === opp) {
        const g = getGroupAt(board, size, nb);
        if (g && g.libertyCount === 1) {
          captures = true;
          break;
        }
      }
    }
    if (captures) return idx;
    if (emptyLib > 0 && fallback === -1) {
      fallback = idx;
    } else if (emptyLib > 0 && Math.random() < 0.25) {
      fallback = idx;
    }
  }

  if (fallback !== -1) return fallback;
  return -1;
}

function fastApply(
  board: number[],
  size: number,
  idx: number,
  color: StoneColor,
): { valid: boolean; nextKo: number | null } {
  if (board[idx] !== EMPTY) return { valid: false, nextKo: null };
  const opp = oppositeColor(color);
  board[idx] = color;
  const neighbors = getNeighbors(idx, size);
  let capturedCount = 0;
  let lastCaptured = -1;

  for (const nb of neighbors) {
    if (board[nb] === opp) {
      const grp = getGroupAt(board, size, nb);
      if (grp && grp.libertyCount === 0) {
        capturedCount += grp.stones.length;
        for (const s of grp.stones) {
          board[s] = EMPTY;
          lastCaptured = s;
        }
      }
    }
  }

  const myGrp = getGroupAt(board, size, idx);
  if (!myGrp || myGrp.libertyCount === 0) {
    board[idx] = EMPTY;
    return { valid: false, nextKo: null };
  }

  const nextKo =
    capturedCount === 1 && myGrp.stones.length === 1 && myGrp.libertyCount === 1
      ? lastCaptured
      : null;

  return { valid: true, nextKo };
}

interface MCTSNode {
  rec: AIMoveRecommendation;
  visits: number;
  wins: number;
}

function runMiniMCTS(
  state: GameState,
  candidates: AIMoveRecommendation[],
  budgetMs: number,
  maxPlies: number,
): AIMoveRecommendation[] {
  if (candidates.length <= 1) return candidates;

  const nodes: MCTSNode[] = candidates.map((rec) => ({
    rec,
    visits: 0,
    wins: 0,
  }));

  const rootColor = state.currentTurn;
  const startTime = Date.now();
  let totalVisits = 0;
  const exploration = 1.15;

  // Ensure every candidate gets at least 1 rollout, then use UCB1 until budget expires
  while (Date.now() - startTime < budgetMs) {
    let selected = nodes[0];
    if (totalVisits < nodes.length) {
      selected = nodes[totalVisits];
    } else {
      let bestUcb = -Infinity;
      const logTotal = Math.log(totalVisits);
      for (const node of nodes) {
        const winRate = node.wins / Math.max(1, node.visits);
        const ucb = winRate + exploration * Math.sqrt(logTotal / Math.max(1, node.visits));
        if (ucb > bestUcb) {
          bestUcb = ucb;
          selected = node;
        }
      }
    }

    const applied = applyMove(state, selected.rec.row, selected.rec.col);
    if (!applied) {
      selected.visits += 1;
      totalVisits += 1;
      continue;
    }

    const simBoard = [...applied.nextState.board];
    let simColor = applied.nextState.currentTurn;
    let simKo = applied.nextState.koPoint;
    let consecutivePasses = 0;

    for (let ply = 0; ply < maxPlies; ply++) {
      const moveIdx = pickRolloutMove(simBoard, state.size, simColor, simKo);
      if (moveIdx === -1) {
        consecutivePasses++;
        if (consecutivePasses >= 2) break;
        simKo = null;
      } else {
        const res = fastApply(simBoard, state.size, moveIdx, simColor);
        if (res.valid) {
          consecutivePasses = 0;
          simKo = res.nextKo;
        } else {
          consecutivePasses++;
          simKo = null;
        }
      }
      simColor = oppositeColor(simColor);
    }

    const evalRes = estimateInfluenceTerritory(simBoard, state.size, state.komi);
    const rootLead = rootColor === BLACK ? evalRes.lead : -evalRes.lead;
    // Soft win score via sigmoid so small territory gains still differentiate candidates
    const winScore = 1 / (1 + Math.exp(-rootLead / (state.size >= 13 ? 8 : 5)));

    selected.visits += 1;
    selected.wins += winScore;
    totalVisits += 1;
  }

  // Blend heuristic prior with MCTS win rate so tactical sanity is preserved
  const topHeuristic = Math.max(...nodes.map((n) => n.rec.score));
  const minHeuristic = Math.min(...nodes.map((n) => n.rec.score));
  const span = Math.max(1, topHeuristic - minHeuristic);

  const ranked = nodes.map((n) => {
    const mctsRate = n.visits > 0 ? n.wins / n.visits : 0.5;
    const hNorm = (n.rec.score - minHeuristic) / span;
    const combined = mctsRate * 0.62 + hNorm * 0.38;
    return {
      ...n.rec,
      winRate: Math.round(clamp(mctsRate * 100, 8, 95)),
      score: combined * 100,
    };
  });

  ranked.sort((a, b) => b.score - a.score);
  return ranked;
}

function shouldPass(state: GameState, topCandidate?: AIMoveRecommendation): boolean {
  if (!topCandidate) return true;
  const stoneCount = state.board.reduce((acc, v) => acc + (v !== EMPTY ? 1 : 0), 0);
  const fillRatio = stoneCount / (state.size * state.size);

  // If opponent just passed and no clearly good tactical move remains, pass gracefully
  if (state.consecutivePasses >= 1) {
    const terr = estimateInfluenceTerritory(state.board, state.size, state.komi);
    const myLead = state.currentTurn === BLACK ? terr.lead : -terr.lead;
    if (topCandidate.score < 20 && myLead >= -1) return true;
    if (fillRatio > 0.62 && topCandidate.score < 32) return true;
  }

  // Very late game with only negative-score moves
  if (topCandidate.score < -40) return true;
  return false;
}

export function chooseAIMove(state: GameState, difficulty: AIDifficulty): AIMoveRecommendation {
  const candidates = evaluateCandidates(state);
  if (candidates.length === 0 || shouldPass(state, candidates[0])) {
    return {
      row: -1,
      col: -1,
      pass: true,
      score: 0,
      winRate: 50,
      tag: '虛手',
      reason: '盤面差不多定型囉，我選擇虛手準備來數地盤吧！',
    };
  }

  if (difficulty === 'beginner') {
    // Softmax pick among top 6 safe heuristic moves
    const safe = candidates.filter((c) => c.score > -20);
    const pool = (safe.length > 0 ? safe : candidates).slice(0, 6);
    const maxS = pool[0].score;
    const weights = pool.map((p) => Math.exp((p.score - maxS) / 28));
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (let i = 0; i < pool.length; i++) {
      r -= weights[i];
      if (r <= 0) return pool[i];
    }
    return pool[0];
  }

  const maxK = state.size === 9 ? 12 : state.size === 13 ? 10 : 8;
  const maxPlies = state.size === 9 ? 28 : state.size === 13 ? 24 : 20;
  const budgetMs = difficulty === 'intermediate' ? 350 : 650;

  const topK = candidates.slice(0, maxK);
  // If top move is a huge immediate capture or saving critical stones with massive lead, keep instant speed
  if (topK.length >= 2 && topK[0].score - topK[1].score > 110) {
    return topK[0];
  }

  const refined = runMiniMCTS(state, topK, budgetMs, maxPlies);
  return refined[0];
}

export function getTopRecommendations(state: GameState, count = 3): AIMoveRecommendation[] {
  const candidates = evaluateCandidates(state);
  if (candidates.length === 0) {
    return [
      {
        row: -1,
        col: -1,
        pass: true,
        score: 0,
        winRate: 50,
        tag: '虛手',
        reason: '目前沒有其他好地方可以下了，點選虛手就能進入數子結算喔！',
      },
    ];
  }

  const maxK = state.size === 9 ? 10 : state.size === 13 ? 8 : 7;
  const maxPlies = state.size === 9 ? 24 : state.size === 13 ? 20 : 16;
  const topK = candidates.slice(0, maxK);

  const refined = runMiniMCTS(state, topK, 260, maxPlies);
  return refined.slice(0, count);
}
