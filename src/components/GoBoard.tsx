import React, { useMemo, useState } from 'react';
import {
  getAllGroups,
  getNeighbors,
  getPotentialLinks,
  getStarPoints,
  previewMove,
} from '../engine/goEngine';
import {
  BLACK,
  EMPTY,
  oppositeColor,
  type AIMoveRecommendation,
  type GameState,
  type TerritoryResult,
} from '../engine/types';

export interface ComicVfx {
  id: number;
  row: number;
  col: number;
  text: string;
  color: string;
}

export interface BurstVfx {
  id: number;
  indices: number[];
  color: string;
}

interface GoBoardProps {
  state: GameState;
  interactive: boolean;
  showAllLiberties: boolean;
  showTerritory: boolean;
  showPotentialLinks?: boolean;
  territory?: TerritoryResult | null;
  hints?: AIMoveRecommendation[];
  highlightedHintIdx?: number | null;
  confirmTapMode: boolean;
  happyStones: Set<number>;
  comicVfx: ComicVfx[];
  burstVfx: BurstVfx[];
  tutorialTargetSpots?: [number, number][];
  onPlaceStone: (row: number, col: number) => void;
  onIllegalAttempt?: (row: number, col: number, reason: 'occupied' | 'suicide' | 'ko') => void;
  onToggleDeadGroup?: (row: number, col: number) => void;
  onHintHover?: (index: number | null) => void;
}

const COL_LABELS = 'ABCDEFGHJKLMNOPQRST';

export function GoBoard({
  state,
  interactive,
  showAllLiberties,
  showTerritory,
  showPotentialLinks = true,
  territory,
  hints = [],
  highlightedHintIdx = null,
  confirmTapMode,
  happyStones,
  comicVfx,
  burstVfx,
  tutorialTargetSpots = [],
  onPlaceStone,
  onIllegalAttempt,
  onToggleDeadGroup,
  onHintHover,
}: GoBoardProps) {
  const { size, board, phase, deadStones, lastMove, currentTurn, koPoint } = state;

  const [hoverRC, setHoverRC] = useState<[number, number] | null>(null);
  const [pendingRC, setPendingRC] = useState<[number, number] | null>(null);

  // Virtual SVG coordinate system
  const boardPx = 600;
  const pad = size >= 19 ? 36 : size >= 13 ? 40 : size >= 9 ? 46 : 58;
  const gridSpan = boardPx - pad * 2;
  const cell = size > 1 ? gridSpan / (size - 1) : gridSpan;
  const stoneR = cell * (size >= 19 ? 0.45 : size >= 13 ? 0.44 : 0.42);

  const cx = (col: number) => pad + col * cell;
  const cy = (row: number) => pad + row * cell;

  const starPoints = useMemo(() => getStarPoints(size), [size]);
  const { groups, stoneToGroup } = useMemo(() => getAllGroups(board, size), [board, size]);
  const potentialLinks = useMemo(
    () => (showPotentialLinks ? getPotentialLinks(board, size) : []),
    [board, size, showPotentialLinks],
  );
  const deadSet = useMemo(() => new Set(deadStones), [deadStones]);

  // Compute connected group geometry (orthogonal pairs, 2x2 quads & cat head stone) for seamless long-cat mochi fusion
  const groupRenderData = useMemo(() => {
    return groups.map((grp) => {
      const stoneSet = new Set(grp.stones);
      const pairs: { key: string; r1: number; c1: number; r2: number; c2: number }[] = [];
      const quads: { key: string; r: number; c: number }[] = [];

      let headIdx = grp.stones[0];
      let bestKey: [number, number, number, number, number] | null = null;

      for (const idx of grp.stones) {
        const r = Math.floor(idx / size);
        const c = idx % size;
        const hasRight = c + 1 < size && stoneSet.has(idx + 1);
        const hasBottom = r + 1 < size && stoneSet.has(idx + size);
        const hasLeft = c > 0 && stoneSet.has(idx - 1);
        const hasTop = r > 0 && stoneSet.has(idx - size);

        if (hasRight) {
          pairs.push({ key: `h-${r}-${c}`, r1: r, c1: c, r2: r, c2: c + 1 });
        }
        if (hasBottom) {
          pairs.push({ key: `v-${r}-${c}`, r1: r, c1: c, r2: r + 1, c2: c });
        }
        if (hasRight && hasBottom && stoneSet.has(idx + size + 1)) {
          quads.push({ key: `q-${r}-${c}`, r, c });
        }

        const deg = (hasRight ? 1 : 0) + (hasBottom ? 1 : 0) + (hasLeft ? 1 : 0) + (hasTop ? 1 : 0);
        // Priority: no stone directly above -> endpoint (deg <= 1) -> lowest deg -> top-most -> right-most
        const key: [number, number, number, number, number] = [
          hasTop ? 1 : 0,
          deg <= 1 ? 0 : 1,
          deg,
          r,
          -c,
        ];
        if (
          !bestKey ||
          key[0] < bestKey[0] ||
          (key[0] === bestKey[0] &&
            (key[1] < bestKey[1] ||
              (key[1] === bestKey[1] &&
                (key[2] < bestKey[2] ||
                  (key[2] === bestKey[2] &&
                    (key[3] < bestKey[3] ||
                      (key[3] === bestKey[3] && key[4] < bestKey[4])))))))
        ) {
          bestKey = key;
          headIdx = idx;
        }
      }

      return { grp, pairs, quads, headIdx };
    });
  }, [groups, size]);

  // Hovered existing stone group (to show its liberties + pill)
  const hoveredGroup = useMemo(() => {
    if (!hoverRC) return null;
    const idx = hoverRC[0] * size + hoverRC[1];
    if (board[idx] === EMPTY) return null;
    return stoneToGroup.get(idx) ?? null;
  }, [hoverRC, board, size, stoneToGroup]);

  // Active preview intersection (pending touch selection takes priority over hover)
  const activePreviewRC = useMemo(() => {
    if (phase !== 'playing' || !interactive) return null;
    const rc = pendingRC ?? hoverRC;
    if (!rc) return null;
    const idx = rc[0] * size + rc[1];
    if (board[idx] !== EMPTY) return null;
    return rc;
  }, [pendingRC, hoverRC, board, size, phase, interactive]);

  const movePreview = useMemo(() => {
    if (!activePreviewRC) return null;
    return previewMove(state, activePreviewRC[0], activePreviewRC[1]);
  }, [state, activePreviewRC]);

  // Which liberty bubbles to display
  const libertyBubbleMap = useMemo(() => {
    // idx -> severity (1 = critical coral, 2 = amber, 3 = calm aqua)
    const map = new Map<number, 1 | 2 | 3>();
    for (const grp of groups) {
      const shouldShow =
        showAllLiberties ||
        grp.libertyCount <= 2 ||
        (hoveredGroup !== null && hoveredGroup.id === grp.id);
      if (!shouldShow) continue;

      const sev: 1 | 2 | 3 = grp.libertyCount === 1 ? 1 : grp.libertyCount === 2 ? 2 : 3;
      for (const lib of grp.liberties) {
        const existing = map.get(lib);
        if (!existing || sev < existing) {
          map.set(lib, sev);
        }
      }
    }
    return map;
  }, [groups, showAllLiberties, hoveredGroup]);

  const pointerToRC = (evt: React.PointerEvent<SVGSVGElement>): [number, number] | null => {
    const svg = evt.currentTarget;
    const rect = svg.getBoundingClientRect();
    const x = ((evt.clientX - rect.left) / rect.width) * boardPx;
    const y = ((evt.clientY - rect.top) / rect.height) * boardPx;
    const col = Math.round((x - pad) / cell);
    const row = Math.round((y - pad) / cell);
    if (row < 0 || row >= size || col < 0 || col >= size) return null;
    return [row, col];
  };

  const handlePointerMove = (evt: React.PointerEvent<SVGSVGElement>) => {
    const rc = pointerToRC(evt);
    if (!rc) {
      setHoverRC(null);
      return;
    }
    if (!hoverRC || hoverRC[0] !== rc[0] || hoverRC[1] !== rc[1]) {
      setHoverRC(rc);
    }
  };

  const handleClick = (evt: React.PointerEvent<SVGSVGElement>) => {
    const rc = pointerToRC(evt);
    if (!rc) return;
    const [row, col] = rc;
    const idx = row * size + col;

    // Scoring phase: toggle dead group
    if (phase === 'scoring') {
      if (board[idx] !== EMPTY && onToggleDeadGroup) {
        onToggleDeadGroup(row, col);
      }
      return;
    }

    if (!interactive || phase !== 'playing') return;

    if (board[idx] !== EMPTY) {
      // Allow clicking stone briefly to inspect its liberties on touch
      setHoverRC(rc);
      setPendingRC(null);
      return;
    }

    const p = previewMove(state, row, col);
    if (!p.valid) {
      if (onIllegalAttempt && p.reason) {
        onIllegalAttempt(row, col, p.reason);
      }
      setPendingRC(null);
      return;
    }

    if (confirmTapMode) {
      if (pendingRC && pendingRC[0] === row && pendingRC[1] === col) {
        setPendingRC(null);
        onPlaceStone(row, col);
      } else {
        setPendingRC([row, col]);
      }
      return;
    }

    setPendingRC(null);
    onPlaceStone(row, col);
  };

  const buildPreviewLabel = () => {
    if (!movePreview) return '';
    if (!movePreview.valid) {
      if (movePreview.reason === 'ko') return '禁著：打劫不能立刻提回';
      if (movePreview.reason === 'suicide') return '禁著：自殺手';
      return '已有棋子囉';
    }
    if (movePreview.capturedStones.length > 0) {
      return `可吃 ${movePreview.capturedStones.length} 子！`;
    }
    if (movePreview.savesAtari) {
      return `救回危棋！(${movePreview.resultingLiberties}氣)`;
    }
    if (movePreview.selfAtari) {
      return '小心！剩 1 氣';
    }
    if (activePreviewRC) {
      const idx = activePreviewRC[0] * size + activePreviewRC[1];
      const opp = oppositeColor(currentTurn);
      const adjFriendlyGroups = new Set<number>();
      for (const nb of getNeighbors(idx, size)) {
        if (board[nb] === currentTurn) {
          const g = stoneToGroup.get(nb);
          if (g) adjFriendlyGroups.add(g.id);
        }
      }
      if (adjFriendlyGroups.size >= 2) {
        return `連成一大隻！(${movePreview.resultingLiberties}氣)`;
      }
      if (potentialLinks.some((l) => l.color === currentTurn && l.threatened && l.keyPoints.includes(idx))) {
        return '補斷！連回夥伴';
      }
      if (
        potentialLinks.some(
          (l) =>
            l.color === opp &&
            (l.strength === 'tight' || l.threatened) &&
            l.keyPoints.includes(idx),
        )
      ) {
        return '切斷對方聯絡！';
      }
    }
    if (movePreview.putsOpponentInAtari.length > 0) {
      return `叫吃！剩 ${movePreview.resultingLiberties} 氣`;
    }
    if (movePreview.fillsOwnEye) {
      return '提醒：自己的眼位';
    }
    return `落子後 ${movePreview.resultingLiberties} 氣`;
  };

  const showLabels = size <= 13 || boardPx >= 500;
  const labelFontSize = size >= 19 ? 10 : size >= 13 ? 11.5 : 13;

  return (
    <>
      <div className="board-svg-wrap">
        <svg
          viewBox={`0 0 ${boardPx} ${boardPx}`}
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setHoverRC(null)}
          onClick={handleClick}
          role="img"
          aria-label={`${size}×${size} 圍棋棋盤`}
          style={{ cursor: phase === 'scoring' ? 'pointer' : interactive ? 'pointer' : 'default' }}
        >
          <defs>
            {/* Pastel honey wood board */}
            <linearGradient id="boardWood" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffe7bc" />
              <stop offset="50%" stopColor="#ffd7a2" />
              <stop offset="100%" stopColor="#fcc590" />
            </linearGradient>

            {/* Black mochi cat body & single-stone shading */}
            <radialGradient id="jellyBlack" cx="34%" cy="30%" r="68%">
              <stop offset="0%" stopColor="#7a6f8f" />
              <stop offset="52%" stopColor="#52495f" />
              <stop offset="100%" stopColor="#40384c" />
            </radialGradient>

            {/* White Siamese mochi cat body & single-stone shading */}
            <radialGradient id="jellyWhite" cx="34%" cy="28%" r="68%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="58%" stopColor="#fdf2e6" />
              <stop offset="100%" stopColor="#eed8c8" />
            </radialGradient>

            {/* Soft cushion sheen gradients for fused long-cat body stones */}
            <radialGradient id="jellyBlackDome" cx="34%" cy="30%" r="65%">
              <stop offset="0%" stopColor="#7a6f8f" stopOpacity="0.65" />
              <stop offset="58%" stopColor="#52495f" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#40384c" stopOpacity="0" />
            </radialGradient>

            <radialGradient id="jellyWhiteDome" cx="34%" cy="28%" r="65%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.82" />
              <stop offset="58%" stopColor="#fdf2e6" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#eed8c8" stopOpacity="0.12" />
            </radialGradient>

            {/* Soft toasted cocoa Siamese ear gradient blending into cream head */}
            <linearGradient id="siameseEarFill" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#b68d7a" />
              <stop offset="58%" stopColor="#cfa996" />
              <stop offset="100%" stopColor="#fdf2e6" />
            </linearGradient>

            {/* Soft drop shadow for stones */}
            <filter id="stoneShadow" x="-30%" y="-30%" width="160%" height="160%">
              <feDropShadow dx="0" dy="2.5" stdDeviation="1.8" floodColor="#4a3b47" floodOpacity="0.28" />
            </filter>
          </defs>

          {/* Outer comic board body */}
          <rect
            x="6"
            y="8"
            width={boardPx - 12}
            height={boardPx - 12}
            rx="28"
            fill="#4a3b47"
          />
          <rect
            x="6"
            y="4"
            width={boardPx - 12}
            height={boardPx - 12}
            rx="28"
            fill="url(#boardWood)"
            stroke="#4a3b47"
            strokeWidth="4"
          />

          {/* Subtle storybook woodgrain arcs */}
          <g opacity="0.18" stroke="#c88652" strokeWidth="2.5" fill="none" strokeLinecap="round">
            <path d={`M 30 ${boardPx * 0.22} Q ${boardPx * 0.5} ${boardPx * 0.18} ${boardPx - 30} ${boardPx * 0.24}`} />
            <path d={`M 30 ${boardPx * 0.48} Q ${boardPx * 0.42} ${boardPx * 0.52} ${boardPx - 30} ${boardPx * 0.46}`} />
            <path d={`M 30 ${boardPx * 0.76} Q ${boardPx * 0.58} ${boardPx * 0.72} ${boardPx - 30} ${boardPx * 0.78}`} />
          </g>

          {/* Inner rounded cream mat under grid */}
          <rect
            x={pad - cell * 0.34}
            y={pad - cell * 0.34}
            width={gridSpan + cell * 0.68}
            height={gridSpan + cell * 0.68}
            rx="16"
            fill="#fff2d7"
            opacity="0.32"
          />

          {/* Coordinates */}
          {showLabels &&
            Array.from({ length: size }, (_, i) => (
              <g key={`lbl-${i}`} fontSize={labelFontSize} fontWeight="800" fill="#705158" textAnchor="middle">
                <text x={cx(i)} y={pad - cell * 0.55 > 18 ? pad - cell * 0.55 : 22}>
                  {COL_LABELS[i] ?? i + 1}
                </text>
                <text x={pad - cell * 0.58 > 20 ? pad - cell * 0.58 : 21} y={cy(i) + 4}>
                  {size - i}
                </text>
              </g>
            ))}

          {/* Grid lines */}
          <g stroke="#7a5b5a" strokeWidth={size >= 19 ? 1.3 : 1.9} strokeLinecap="round" opacity="0.82">
            {Array.from({ length: size }, (_, i) => (
              <React.Fragment key={`grid-${i}`}>
                <line x1={cx(0)} y1={cy(i)} x2={cx(size - 1)} y2={cy(i)} />
                <line x1={cx(i)} y1={cy(0)} x2={cx(i)} y2={cy(size - 1)} />
              </React.Fragment>
            ))}
          </g>

          {/* Star points */}
          {starPoints.map(([r, c]) => (
            <circle
              key={`star-${r}-${c}`}
              cx={cx(c)}
              cy={cy(r)}
              r={size >= 19 ? 3.2 : 4.2}
              fill="#6a4b4f"
            />
          ))}

          {/* Territory overlay clouds */}
          {(showTerritory || phase === 'scoring' || phase === 'finished') &&
            territory &&
            territory.owner.map((own, idx) => {
              if (own === EMPTY) return null;
              const r = Math.floor(idx / size);
              const c = idx % size;
              const hasStone = board[idx] !== EMPTY;
              if (hasStone && !deadSet.has(idx)) return null;
              const sz = cell * (phase === 'scoring' || phase === 'finished' ? 0.5 : 0.44);
              return (
                <rect
                  key={`terr-${idx}`}
                  x={cx(c) - sz / 2}
                  y={cy(r) - sz / 2}
                  width={sz}
                  height={sz}
                  rx={sz * 0.35}
                  fill={own === BLACK ? '#5b4f82' : '#ff8fb1'}
                  opacity={phase === 'scoring' || phase === 'finished' ? 0.58 : 0.34}
                  stroke={own === BLACK ? '#3f355e' : '#f26a94'}
                  strokeWidth={1.2}
                />
              );
            })}

          {/* Tutorial target shimmer ring */}
          {tutorialTargetSpots.map(([r, c]) => (
            <g key={`tut-target-${r}-${c}`}>
              <circle
                cx={cx(c)}
                cy={cy(r)}
                r={stoneR * 0.92}
                fill="rgba(255, 224, 138, 0.35)"
                stroke="#f59e0b"
                strokeWidth="3"
                strokeDasharray="6 4"
                className="svg-lib-pulse"
              />
            </g>
          ))}

          {/* Liberty dot bubbles ("氣點提示") */}
          <g pointerEvents="none">
            {Array.from(libertyBubbleMap.entries()).map(([idx, sev]) => {
              const r = Math.floor(idx / size);
              const c = idx % size;
              if (board[idx] !== EMPTY) return null;
              const fill = sev === 1 ? '#ff7082' : sev === 2 ? '#ffc14d' : '#65dec2';
              const stroke = '#4a3b47';
              const rad = stoneR * (sev === 1 ? 0.34 : sev === 2 ? 0.28 : 0.24);
              return (
                <g
                  key={`lib-${idx}`}
                  className={sev === 1 ? 'svg-lib-pulse-fast' : sev === 2 ? 'svg-lib-pulse' : undefined}
                >
                  <circle cx={cx(c)} cy={cy(r)} r={rad * 1.4} fill={fill} opacity="0.28" />
                  <circle cx={cx(c)} cy={cy(r)} r={rad} fill={fill} stroke={stroke} strokeWidth="1.6" />
                  <circle cx={cx(c) - rad * 0.28} cy={cy(r) - rad * 0.28} r={rad * 0.26} fill="#fff" opacity="0.85" />
                </g>
              );
            })}
          </g>

          {/* Ko shield marker */}
          {koPoint !== null && board[koPoint] === EMPTY && (
            <g pointerEvents="none">
              <circle
                cx={cx(koPoint % size)}
                cy={cy(Math.floor(koPoint / size))}
                r={stoneR * 0.56}
                fill="rgba(255, 130, 145, 0.28)"
                stroke="#e85656"
                strokeWidth="2.4"
                strokeDasharray="4 3"
              />
              <text
                x={cx(koPoint % size)}
                y={cy(Math.floor(koPoint / size)) + stoneR * 0.18}
                textAnchor="middle"
                fontSize={Math.max(9, stoneR * 0.52)}
                fontWeight="900"
                fill="#c23636"
              >
                劫
              </text>
            </g>
          )}

          {/* Potential shape connection semi-transparent thin mochi bands (虛連：小尖／一間跳／小飛／二間跳) */}
          {showPotentialLinks && potentialLinks.length > 0 && (
            <g pointerEvents="none">
              {potentialLinks.map((link) => {
                const x1 = cx(link.fromIdx % size);
                const y1 = cy(Math.floor(link.fromIdx / size));
                const x2 = cx(link.toIdx % size);
                const y2 = cy(Math.floor(link.toIdx / size));
                const isBlack = link.color === BLACK;
                const isTight = link.strength === 'tight';
                const baseFill = isBlack ? '#52495f' : '#fdf2e6';
                const edgeColor = link.threatened
                  ? '#ef6475'
                  : isBlack
                    ? '#332938'
                    : '#7a5b5a';
                const bandW = isTight
                  ? Math.max(4, stoneR * 0.72)
                  : Math.max(2.6, stoneR * 0.44);
                const edgeW = isTight
                  ? size >= 19
                    ? 1.2
                    : 1.8
                  : size >= 19
                    ? 1.0
                    : 1.4;
                const groupOpacity = isTight
                  ? link.threatened
                    ? 0.62
                    : 0.44
                  : link.threatened
                    ? 0.5
                    : 0.28;

                return (
                  <g
                    key={`plink-${link.id}`}
                    opacity={groupOpacity}
                    className={link.threatened ? 'svg-yarn-alert' : undefined}
                  >
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={edgeColor}
                      strokeWidth={bandW + edgeW * 2}
                      strokeLinecap="round"
                    />
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={baseFill}
                      strokeWidth={bandW}
                      strokeLinecap="round"
                    />
                  </g>
                );
              })}
            </g>
          )}

          {/* Seamless full-width long-cat mochi blocks + ONE expressive cat head per group */}
          <g>
            {groupRenderData.map(({ grp, pairs, quads, headIdx }) => {
              const isBlack = grp.color === BLACK;
              const isMerged = grp.stones.length > 1;
              const isGroupDead = grp.stones.every((s) => deadSet.has(s));
              const isAtari = grp.libertyCount === 1 && !isGroupDead;
              const isTense = grp.libertyCount === 2 && !isGroupDead;
              const isGroupHappy =
                !isAtari && !isTense && !isGroupDead && grp.stones.some((s) => happyStones.has(s));
              const isSingleJustPlaced =
                !isMerged && lastMove !== null && grp.stones[0] === lastMove;

              const outlineW = size >= 19 ? 1.8 : 2.6;
              const outlineColor = isBlack ? '#332938' : '#4a3b47';
              const baseFill = isBlack ? '#52495f' : '#fdf2e6';
              const earFill = isBlack ? baseFill : 'url(#siameseEarFill)';
              const innerEarFill = isBlack ? '#8b7699' : '#e5b9b9';
              const faceInk = isBlack ? '#f7f1fb' : '#4a3b47';
              const bridgeW = stoneR * 2;
              const eyeR = Math.max(1.2, stoneR * 0.14);

              const hx = cx(headIdx % size);
              const hy = cy(Math.floor(headIdx / size));

              // Rounded cat ears seamlessly attached to the top of headIdx
              const earLeftOuter = `M ${hx - stoneR * 0.78} ${hy - stoneR * 0.3} Q ${hx - stoneR * 0.86} ${hy - stoneR * 1.04} ${hx - stoneR * 0.66} ${hy - stoneR * 1.1} Q ${hx - stoneR * 0.42} ${hy - stoneR * 1.02} ${hx - stoneR * 0.18} ${hy - stoneR * 0.76} Z`;
              const earRightOuter = `M ${hx + stoneR * 0.78} ${hy - stoneR * 0.3} Q ${hx + stoneR * 0.86} ${hy - stoneR * 1.04} ${hx + stoneR * 0.66} ${hy - stoneR * 1.1} Q ${hx + stoneR * 0.42} ${hy - stoneR * 1.02} ${hx + stoneR * 0.18} ${hy - stoneR * 0.76} Z`;
              const earLeftInner = `M ${hx - stoneR * 0.66} ${hy - stoneR * 0.56} L ${hx - stoneR * 0.61} ${hy - stoneR * 0.92} L ${hx - stoneR * 0.36} ${hy - stoneR * 0.72} Z`;
              const earRightInner = `M ${hx + stoneR * 0.66} ${hy - stoneR * 0.56} L ${hx + stoneR * 0.61} ${hy - stoneR * 0.92} L ${hx + stoneR * 0.36} ${hy - stoneR * 0.72} Z`;

              const lastInGroup = lastMove !== null && grp.stones.includes(lastMove) ? lastMove : null;

              return (
                <g
                  key={`grp-${grp.id}`}
                  opacity={isGroupDead ? 0.45 : 1}
                  className={
                    isAtari
                      ? 'svg-stone-shiver'
                      : isSingleJustPlaced
                        ? 'svg-stone-pop'
                        : undefined
                  }
                >
                  {/* Layer A: Continuous outer comic outline + shadow (including cat ears) */}
                  <g filter="url(#stoneShadow)" pointerEvents="none">
                    <path
                      d={earLeftOuter}
                      fill={outlineColor}
                      stroke={outlineColor}
                      strokeWidth={outlineW * 2}
                      strokeLinejoin="round"
                    />
                    <path
                      d={earRightOuter}
                      fill={outlineColor}
                      stroke={outlineColor}
                      strokeWidth={outlineW * 2}
                      strokeLinejoin="round"
                    />
                    {grp.stones.map((idx) => (
                      <circle
                        key={`out-c-${idx}`}
                        cx={cx(idx % size)}
                        cy={cy(Math.floor(idx / size))}
                        r={stoneR + outlineW}
                        fill={outlineColor}
                      />
                    ))}
                    {pairs.map((p) => (
                      <line
                        key={`out-${p.key}`}
                        x1={cx(p.c1)}
                        y1={cy(p.r1)}
                        x2={cx(p.c2)}
                        y2={cy(p.r2)}
                        stroke={outlineColor}
                        strokeWidth={(stoneR + outlineW) * 2}
                        strokeLinecap="round"
                      />
                    ))}
                  </g>

                  {/* Layer B: Unified full-width plush body fill (zero internal seams, zero auxiliary colors) */}
                  <g pointerEvents="none">
                    <path d={earLeftOuter} fill={earFill} />
                    <path d={earRightOuter} fill={earFill} />
                    {quads.map((q) => (
                      <rect
                        key={`fill-${q.key}`}
                        x={cx(q.c)}
                        y={cy(q.r)}
                        width={cell}
                        height={cell}
                        fill={baseFill}
                      />
                    ))}
                    {pairs.map((p) => (
                      <line
                        key={`fill-${p.key}`}
                        x1={cx(p.c1)}
                        y1={cy(p.r1)}
                        x2={cx(p.c2)}
                        y2={cy(p.r2)}
                        stroke={baseFill}
                        strokeWidth={bridgeW}
                        strokeLinecap="round"
                      />
                    ))}
                    {grp.stones.map((idx) => (
                      <circle
                        key={`fill-c-${idx}`}
                        cx={cx(idx % size)}
                        cy={cy(Math.floor(idx / size))}
                        r={stoneR}
                        fill={baseFill}
                      />
                    ))}
                    <path d={earLeftInner} fill={innerEarFill} opacity="0.88" />
                    <path d={earRightInner} fill={innerEarFill} opacity="0.88" />
                  </g>

                  {/* Layer C: Ultra-subtle individual stone cushion sheen & Siamese face patch */}
                  <g pointerEvents="none">
                    {grp.stones.map((idx) => {
                      const x = cx(idx % size);
                      const y = cy(Math.floor(idx / size));
                      const isHead = idx === headIdx;
                      return (
                        <g key={`dome-${idx}`}>
                          <circle
                            cx={x}
                            cy={y}
                            r={stoneR * 0.94}
                            fill={
                              isMerged
                                ? isBlack
                                  ? 'url(#jellyBlackDome)'
                                  : 'url(#jellyWhiteDome)'
                                : isBlack
                                  ? 'url(#jellyBlack)'
                                  : 'url(#jellyWhite)'
                            }
                            opacity={isMerged ? 0.55 : 1}
                          />
                          {!isHead && (
                            <ellipse
                              cx={x - stoneR * 0.24}
                              cy={y - stoneR * 0.3}
                              rx={stoneR * 0.28}
                              ry={stoneR * 0.14}
                              fill="#fff"
                              opacity={isBlack ? 0.16 : 0.48}
                              transform={`rotate(-24 ${x - stoneR * 0.24} ${y - stoneR * 0.3})`}
                            />
                          )}
                        </g>
                      );
                    })}

                    {/* Subtle glossy highlight on cat forehead */}
                    <ellipse
                      cx={hx - stoneR * 0.26}
                      cy={hy - stoneR * 0.44}
                      rx={stoneR * 0.26}
                      ry={stoneR * 0.12}
                      fill="#fff"
                      opacity={isBlack ? 0.2 : 0.55}
                      transform={`rotate(-20 ${hx - stoneR * 0.26} ${hy - stoneR * 0.44})`}
                    />

                    {/* Cute toasted-cocoa Siamese face patch for white cats */}
                    {!isBlack && (
                      <ellipse
                        cx={hx}
                        cy={hy + stoneR * 0.05}
                        rx={stoneR * 0.62}
                        ry={stoneR * 0.48}
                        fill="#caa48e"
                        opacity={0.48}
                      />
                    )}
                  </g>

                  {/* Layer D: Cat whiskers, tiered expressions & last-move / dead markers */}
                  <g pointerEvents="none">
                    {/* Tiny cat whiskers */}
                    <g
                      stroke={isBlack ? '#d6cde2' : '#6c5150'}
                      strokeOpacity="0.65"
                      strokeWidth={Math.max(0.8, stoneR * 0.055)}
                      strokeLinecap="round"
                    >
                      <line x1={hx - stoneR * 0.56} y1={hy + stoneR * 0.08} x2={hx - stoneR * 0.88} y2={hy + stoneR * 0.02} />
                      <line x1={hx - stoneR * 0.56} y1={hy + stoneR * 0.2} x2={hx - stoneR * 0.86} y2={hy + stoneR * 0.24} />
                      <line x1={hx + stoneR * 0.56} y1={hy + stoneR * 0.08} x2={hx + stoneR * 0.88} y2={hy + stoneR * 0.02} />
                      <line x1={hx + stoneR * 0.56} y1={hy + stoneR * 0.2} x2={hx + stoneR * 0.86} y2={hy + stoneR * 0.24} />
                    </g>

                    {/* Dead cat sleepy/dizzy eyes */}
                    {isGroupDead && (
                      <g stroke={faceInk} strokeWidth={Math.max(1.2, stoneR * 0.1)} strokeLinecap="round">
                        <line x1={hx - stoneR * 0.4} y1={hy - stoneR * 0.12} x2={hx - stoneR * 0.18} y2={hy + stoneR * 0.08} />
                        <line x1={hx - stoneR * 0.18} y1={hy - stoneR * 0.12} x2={hx - stoneR * 0.4} y2={hy + stoneR * 0.08} />
                        <line x1={hx + stoneR * 0.18} y1={hy - stoneR * 0.12} x2={hx + stoneR * 0.4} y2={hy + stoneR * 0.08} />
                        <line x1={hx + stoneR * 0.4} y1={hy - stoneR * 0.12} x2={hx + stoneR * 0.18} y2={hy + stoneR * 0.08} />
                        <path
                          d={`M ${hx - stoneR * 0.16} ${hy + stoneR * 0.34} Q ${hx} ${hy + stoneR * 0.22} ${hx + stoneR * 0.16} ${hy + stoneR * 0.34}`}
                          fill="none"
                        />
                      </g>
                    )}

                    {/* Tier 1: 1-liberty SCREAMING wide-eyed cat face + sweat drop */}
                    {isAtari && (
                      <g>
                        <circle cx={hx - stoneR * 0.31} cy={hy - stoneR * 0.1} r={eyeR * 1.65} fill="#fff" stroke="#4a3b47" strokeWidth="1.1" />
                        <circle cx={hx + stoneR * 0.31} cy={hy - stoneR * 0.1} r={eyeR * 1.65} fill="#fff" stroke="#4a3b47" strokeWidth="1.1" />
                        <circle cx={hx - stoneR * 0.31} cy={hy - stoneR * 0.1} r={eyeR * 0.56} fill="#332938" />
                        <circle cx={hx + stoneR * 0.31} cy={hy - stoneR * 0.1} r={eyeR * 0.56} fill="#332938" />
                        {/* Wide shouting mouth with cute red tongue */}
                        <rect
                          x={hx - stoneR * 0.22}
                          y={hy + stoneR * 0.16}
                          width={stoneR * 0.44}
                          height={stoneR * 0.4}
                          rx={stoneR * 0.18}
                          fill="#ff6b7a"
                          stroke="#332938"
                          strokeWidth={Math.max(1, stoneR * 0.08)}
                        />
                        <ellipse
                          cx={hx}
                          cy={hy + stoneR * 0.44}
                          rx={stoneR * 0.14}
                          ry={stoneR * 0.09}
                          fill="#ffb3bc"
                        />
                        <path
                          className="svg-sweat"
                          d={`M ${hx + stoneR * 0.78} ${hy - stoneR * 0.58} C ${hx + stoneR * 0.62} ${hy - stoneR * 0.28}, ${hx + stoneR * 0.62} ${hy - stoneR * 0.1}, ${hx + stoneR * 0.78} ${hy - stoneR * 0.1} C ${hx + stoneR * 0.94} ${hy - stoneR * 0.1}, ${hx + stoneR * 0.94} ${hy - stoneR * 0.28}, ${hx + stoneR * 0.78} ${hy - stoneR * 0.58} Z`}
                          fill="#7bd3ff"
                          stroke="#4a3b47"
                          strokeWidth="1"
                        />
                      </g>
                    )}

                    {/* Tier 2: 2-liberty TENSE cat face */}
                    {isTense && (
                      <g>
                        <path
                          d={`M ${hx - stoneR * 0.44} ${hy - stoneR * 0.16} L ${hx - stoneR * 0.2} ${hy - stoneR * 0.04} L ${hx - stoneR * 0.44} ${hy + stoneR * 0.08}`}
                          fill="none"
                          stroke={faceInk}
                          strokeWidth={Math.max(1.2, stoneR * 0.1)}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <path
                          d={`M ${hx + stoneR * 0.44} ${hy - stoneR * 0.16} L ${hx + stoneR * 0.2} ${hy - stoneR * 0.04} L ${hx + stoneR * 0.44} ${hy + stoneR * 0.08}`}
                          fill="none"
                          stroke={faceInk}
                          strokeWidth={Math.max(1.2, stoneR * 0.1)}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <path
                          d={`M ${hx - stoneR * 0.24} ${hy + stoneR * 0.3} Q ${hx - stoneR * 0.1} ${hy + stoneR * 0.2} ${hx} ${hy + stoneR * 0.3} Q ${hx + stoneR * 0.1} ${hy + stoneR * 0.4} ${hx + stoneR * 0.24} ${hy + stoneR * 0.3}`}
                          fill="none"
                          stroke={faceInk}
                          strokeWidth={Math.max(1.1, stoneR * 0.09)}
                          strokeLinecap="round"
                        />
                        <path
                          d={`M ${hx + stoneR * 0.72} ${hy - stoneR * 0.52} C ${hx + stoneR * 0.6} ${hy - stoneR * 0.3}, ${hx + stoneR * 0.6} ${hy - stoneR * 0.18}, ${hx + stoneR * 0.72} ${hy - stoneR * 0.18} C ${hx + stoneR * 0.84} ${hy - stoneR * 0.18}, ${hx + stoneR * 0.84} ${hy - stoneR * 0.3}, ${hx + stoneR * 0.72} ${hy - stoneR * 0.52} Z`}
                          fill="#8edaff"
                          stroke="#4a3b47"
                          strokeWidth="0.9"
                        />
                      </g>
                    )}

                    {/* Tier 3: Temporary HAPPY smiling cat face */}
                    {isGroupHappy && (
                      <g>
                        <ellipse cx={hx - stoneR * 0.42} cy={hy + stoneR * 0.14} rx={stoneR * 0.16} ry={stoneR * 0.1} fill="#ff9bb8" opacity="0.78" />
                        <ellipse cx={hx + stoneR * 0.42} cy={hy + stoneR * 0.14} rx={stoneR * 0.16} ry={stoneR * 0.1} fill="#ff9bb8" opacity="0.78" />
                        <path
                          d={`M ${hx - stoneR * 0.42} ${hy - stoneR * 0.04} Q ${hx - stoneR * 0.26} ${hy - stoneR * 0.28} ${hx - stoneR * 0.1} ${hy - stoneR * 0.04}`}
                          fill="none"
                          stroke={faceInk}
                          strokeWidth={Math.max(1.2, stoneR * 0.11)}
                          strokeLinecap="round"
                        />
                        <path
                          d={`M ${hx + stoneR * 0.1} ${hy - stoneR * 0.04} Q ${hx + stoneR * 0.26} ${hy - stoneR * 0.28} ${hx + stoneR * 0.42} ${hy - stoneR * 0.04}`}
                          fill="none"
                          stroke={faceInk}
                          strokeWidth={Math.max(1.2, stoneR * 0.11)}
                          strokeLinecap="round"
                        />
                        <path
                          d={`M ${hx - stoneR * 0.2} ${hy + stoneR * 0.22} Q ${hx} ${hy + stoneR * 0.46} ${hx + stoneR * 0.2} ${hy + stoneR * 0.22}`}
                          fill="none"
                          stroke={faceInk}
                          strokeWidth={Math.max(1.2, stoneR * 0.11)}
                          strokeLinecap="round"
                        />
                      </g>
                    )}

                    {/* Safe (>=3 liberties): Cozy playful cat face */}
                    {!isGroupDead && !isAtari && !isTense && !isGroupHappy && (
                      <g>
                        {/* Bright cute eyes with tiny sparkle */}
                        <ellipse cx={hx - stoneR * 0.3} cy={hy - stoneR * 0.06} rx={eyeR * 1.25} ry={eyeR * 1.1} fill="#fff" stroke="#332938" strokeWidth="1" />
                        <ellipse cx={hx + stoneR * 0.3} cy={hy - stoneR * 0.06} rx={eyeR * 1.25} ry={eyeR * 1.1} fill="#fff" stroke="#332938" strokeWidth="1" />
                        <circle cx={hx - stoneR * 0.3} cy={hy - stoneR * 0.05} r={eyeR * 0.62} fill="#332938" />
                        <circle cx={hx + stoneR * 0.3} cy={hy - stoneR * 0.05} r={eyeR * 0.62} fill="#332938" />
                        {/* Playful soft cat brows */}
                        <line x1={hx - stoneR * 0.46} y1={hy - stoneR * 0.28} x2={hx - stoneR * 0.16} y2={hy - stoneR * 0.19} stroke={faceInk} strokeWidth={Math.max(1, stoneR * 0.085)} strokeLinecap="round" />
                        <line x1={hx + stoneR * 0.46} y1={hy - stoneR * 0.28} x2={hx + stoneR * 0.16} y2={hy - stoneR * 0.19} stroke={faceInk} strokeWidth={Math.max(1, stoneR * 0.085)} strokeLinecap="round" />
                        {/* Tiny cat nose + ω mouth */}
                        <circle cx={hx} cy={hy + stoneR * 0.12} r={Math.max(1, stoneR * 0.08)} fill={isBlack ? '#ffb6cc' : '#8f5e56'} />
                        <path
                          d={`M ${hx - stoneR * 0.2} ${hy + stoneR * 0.28} Q ${hx - stoneR * 0.1} ${hy + stoneR * 0.39} ${hx} ${hy + stoneR * 0.24} Q ${hx + stoneR * 0.1} ${hy + stoneR * 0.39} ${hx + stoneR * 0.2} ${hy + stoneR * 0.28}`}
                          fill="none"
                          stroke={faceInk}
                          strokeWidth={Math.max(1, stoneR * 0.085)}
                          strokeLinecap="round"
                        />
                      </g>
                    )}

                    {/* Last-move subtle marker */}
                    {lastInGroup !== null && !isGroupDead && (
                      <circle
                        cx={cx(lastInGroup % size)}
                        cy={cy(Math.floor(lastInGroup / size)) + (lastInGroup === headIdx ? stoneR * 0.64 : 0)}
                        r={lastInGroup === headIdx ? Math.max(2.2, stoneR * 0.16) : stoneR * 0.28}
                        fill={lastInGroup === headIdx ? (isBlack ? '#ffe08a' : '#ff6f99') : 'none'}
                        stroke={isBlack ? '#ffe08a' : '#ff6f99'}
                        strokeWidth={Math.max(1.8, stoneR * 0.12)}
                      />
                    )}

                    {/* Dead stone X marks in scoring mode */}
                    {grp.stones.map((idx) => {
                      if (!deadSet.has(idx)) return null;
                      const x = cx(idx % size);
                      const y = cy(Math.floor(idx / size));
                      return (
                        <g key={`dead-${idx}`} stroke="#e85656" strokeWidth={Math.max(2, stoneR * 0.16)} strokeLinecap="round">
                          <line x1={x - stoneR * 0.34} y1={y - stoneR * 0.34} x2={x + stoneR * 0.34} y2={y + stoneR * 0.34} />
                          <line x1={x + stoneR * 0.34} y1={y - stoneR * 0.34} x2={x - stoneR * 0.34} y2={y + stoneR * 0.34} />
                        </g>
                      );
                    })}
                  </g>
                </g>
              );
            })}
          </g>

          {/* AI Decision Assist recommendation markers */}
          {phase === 'playing' &&
            hints.map((h, i) => {
              if (h.pass || board[h.row * size + h.col] !== EMPTY) return null;
              const x = cx(h.col);
              const y = cy(h.row);
              const active = highlightedHintIdx === i;
              const fill = i === 0 ? '#ffe08a' : i === 1 ? '#9ef0d9' : '#ffb8d0';
              return (
                <g
                  key={`hint-${h.row}-${h.col}`}
                  onPointerEnter={() => onHintHover?.(i)}
                  onPointerLeave={() => onHintHover?.(null)}
                  style={{ cursor: 'pointer' }}
                >
                  <circle
                    cx={x}
                    cy={y}
                    r={stoneR * (active ? 0.96 : 0.78)}
                    fill={fill}
                    opacity={active ? 0.52 : 0.28}
                    className={active ? 'svg-lib-pulse-fast' : 'svg-lib-pulse'}
                  />
                  <circle
                    cx={x}
                    cy={y}
                    r={stoneR * 0.62}
                    fill={fill}
                    stroke="#4a3b47"
                    strokeWidth={active ? 3 : 2.2}
                  />
                  <text
                    x={x}
                    y={y + stoneR * 0.24}
                    textAnchor="middle"
                    fontSize={Math.max(10, stoneR * 0.68)}
                    fontWeight="900"
                    fill="#4a3b47"
                  >
                    {i + 1}
                  </text>
                </g>
              );
            })}

          {/* Hover / pre-select ghost stone + comic tooltip pill */}
          {activePreviewRC && movePreview && (
            <g pointerEvents="none">
              {(() => {
                const [r, c] = activePreviewRC;
                const x = cx(c);
                const y = cy(r);
                const invalid = !movePreview.valid;
                const label = buildPreviewLabel();
                const pillW = Math.max(92, label.length * 12.5 + 18);
                const pillH = 26;
                const pillX = Math.max(10, Math.min(boardPx - pillW - 10, x - pillW / 2));
                const pillY = y - stoneR - 36 < 8 ? y + stoneR + 10 : y - stoneR - 36;

                return (
                  <>
                    {invalid ? (
                      <g>
                        <circle
                          cx={x}
                          cy={y}
                          r={stoneR * 0.78}
                          fill="rgba(255, 123, 123, 0.35)"
                          stroke="#e85656"
                          strokeWidth="3"
                        />
                        <path
                          d={`M ${x - stoneR * 0.35} ${y - stoneR * 0.35} L ${x + stoneR * 0.35} ${y + stoneR * 0.35} M ${x + stoneR * 0.35} ${y - stoneR * 0.35} L ${x - stoneR * 0.35} ${y + stoneR * 0.35}`}
                          stroke="#c92a2a"
                          strokeWidth="3.5"
                          strokeLinecap="round"
                        />
                      </g>
                    ) : (
                      <circle
                        cx={x}
                        cy={y}
                        r={stoneR}
                        fill={currentTurn === BLACK ? 'url(#jellyBlack)' : 'url(#jellyWhite)'}
                        opacity="0.58"
                        stroke={pendingRC ? '#ff8fb1' : '#4a3b47'}
                        strokeWidth={pendingRC ? 3.5 : 2}
                        strokeDasharray="5 3"
                      />
                    )}

                    {/* Floating tooltip pill */}
                    <rect
                      x={pillX}
                      y={pillY}
                      width={pillW}
                      height={pillH}
                      rx="13"
                      fill={
                        invalid
                          ? '#ffe0e0'
                          : movePreview.capturedStones.length > 0
                            ? '#e0fff2'
                            : movePreview.selfAtari
                              ? '#fff0d4'
                              : '#fffdf7'
                      }
                      stroke="#4a3b47"
                      strokeWidth="2.4"
                    />
                    <text
                      x={pillX + pillW / 2}
                      y={pillY + 17.5}
                      textAnchor="middle"
                      fontSize="12"
                      fontWeight="900"
                      fill={invalid ? '#b42323' : '#4a3b47'}
                    >
                      {label}
                    </text>
                  </>
                );
              })()}
            </g>
          )}

          {/* Hovered existing stone liberty pill */}
          {hoveredGroup && phase === 'playing' && !activePreviewRC && (
            <g pointerEvents="none">
              {(() => {
                const [r, c] = hoverRC!;
                const x = cx(c);
                const y = cy(r);
                const label = `${hoveredGroup.stones.length} 子・${hoveredGroup.libertyCount} 氣`;
                const pillW = Math.max(82, label.length * 10 + 18);
                const pillH = 24;
                const pillX = Math.max(10, Math.min(boardPx - pillW - 10, x - pillW / 2));
                const pillY = y - stoneR - 32 < 8 ? y + stoneR + 8 : y - stoneR - 32;
                return (
                  <>
                    <rect
                      x={pillX}
                      y={pillY}
                      width={pillW}
                      height={pillH}
                      rx="12"
                      fill={hoveredGroup.libertyCount === 1 ? '#ffd8dc' : '#e8fff7'}
                      stroke="#4a3b47"
                      strokeWidth="2.2"
                    />
                    <text
                      x={pillX + pillW / 2}
                      y={pillY + 16.5}
                      textAnchor="middle"
                      fontSize="11.5"
                      fontWeight="900"
                      fill="#4a3b47"
                    >
                      {label}
                    </text>
                  </>
                );
              })()}
            </g>
          )}

          {/* Capture bubble burst VFX */}
          {burstVfx.map((burst) => (
            <g key={burst.id} pointerEvents="none">
              {burst.indices.map((idx) => {
                const bx = cx(idx % size);
                const by = cy(Math.floor(idx / size));
                return (
                  <g key={`${burst.id}-${idx}`} className="svg-bubble-burst">
                    <circle cx={bx} cy={by} r={stoneR * 0.95} fill="none" stroke={burst.color} strokeWidth="4" />
                    <circle cx={bx - stoneR * 0.45} cy={by - stoneR * 0.4} r="4.5" fill="#fff" stroke="#4a3b47" strokeWidth="1.2" />
                    <circle cx={bx + stoneR * 0.5} cy={by + stoneR * 0.35} r="3.5" fill="#ffe08a" stroke="#4a3b47" strokeWidth="1.1" />
                  </g>
                );
              })}
            </g>
          ))}

          {/* Comic onomatopoeia floating bursts */}
          {comicVfx.map((fx) => {
            const x = cx(fx.col);
            const y = cy(fx.row) - stoneR * 0.6;
            const w = Math.max(66, fx.text.length * 16 + 20);
            const tx = Math.max(w / 2 + 8, Math.min(boardPx - w / 2 - 8, x));
            const ty = Math.max(30, y);
            return (
              <g key={fx.id} className="svg-comic-float" pointerEvents="none">
                <rect
                  x={tx - w / 2}
                  y={ty - 16}
                  width={w}
                  height={30}
                  rx="15"
                  fill={fx.color}
                  stroke="#4a3b47"
                  strokeWidth="3"
                />
                <text
                  x={tx}
                  y={ty + 4}
                  textAnchor="middle"
                  fontSize="14.5"
                  fontWeight="900"
                  fill="#4a3b47"
                >
                  {fx.text}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Confirm tap bar for touch / 19x19 safety */}
      {confirmTapMode && pendingRC && phase === 'playing' && interactive && (
        <div className="confirm-bar">
          <span>
            已預選 {COL_LABELS[pendingRC[1]]}
            {size - pendingRC[0]}
          </span>
          <button
            type="button"
            className="candy-btn mint sm"
            onClick={() => {
              const [r, c] = pendingRC;
              setPendingRC(null);
              onPlaceStone(r, c);
            }}
          >
            確認落子 ✓
          </button>
          <button type="button" className="candy-btn sm" onClick={() => setPendingRC(null)}>
            取消
          </button>
        </div>
      )}
    </>
  );
}
