import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Download,
  Eye,
  Flag,
  GraduationCap,
  Lightbulb,
  Link2,
  Map as MapIcon,
  PlusCircle,
  Undo2,
} from 'lucide-react';
import { soundEngine, type AudioSettings } from './audio/soundEngine';
import { AudioControls } from './components/AudioControls';
import { GoBoard, type BurstVfx, type ComicVfx } from './components/GoBoard';
import { MochiMentor, type MentorMood } from './components/MochiMentor';
import { NewGameModal, type NewGameConfig } from './components/NewGameModal';
import { RulebookModal } from './components/RulebookModal';
import { TutorialView } from './components/TutorialView';
import { MENTOR_TIP_MAP, type MentorTipId } from './data/mentorTips';
import { aiClient } from './engine/aiClient';
import {
  applyMove,
  applyPass,
  createInitialState,
  detectBlunder,
  estimateInfluenceTerritory,
  estimateTerritory,
  finalizeScoring,
  getAllGroups,
  hasAnyAtariGroup,
  isTrueEye,
  resumePlayingFromScoring,
  toggleDeadGroup,
  undoMove,
} from './engine/goEngine';
import { exportToSGF } from './engine/sgf';
import {
  BLACK,
  WHITE,
  coordToLabel,
  type AIDifficulty,
  type AIMoveRecommendation,
  type BlunderAlert,
  type GameBoardSize,
  type GameMode,
  type GameState,
  type StoneColor,
} from './engine/types';
import { loadPersistedData, savePersistedData, type AppPreferences } from './utils/storage';

const DIFFICULTY_LABELS: Record<AIDifficulty, string> = {
  beginner: '萌新',
  intermediate: '入門',
  advanced: '進階',
};

interface MentorMessage {
  mood: MentorMood;
  title: string;
  body: string;
  tone?: 'normal' | 'alert' | 'success';
  blunder?: BlunderAlert;
  tipId?: MentorTipId;
}

export default function App() {
  const initialData = useMemo(() => loadPersistedData(), []);

  const [view, setView] = useState<'play' | 'tutorial'>('play');
  const [showNewGame, setShowNewGame] = useState(false);
  const [showRulebook, setShowRulebook] = useState(false);

  const [preferences, setPreferences] = useState<AppPreferences>(initialData.preferences);
  const [completedTutorials, setCompletedTutorials] = useState<string[]>(
    initialData.completedTutorials,
  );
  const [seenTips, setSeenTips] = useState<MentorTipId[]>(initialData.seenTips);

  const [mode, setMode] = useState<GameMode>(initialData.savedSession?.mode ?? 'pve');
  const [difficulty, setDifficulty] = useState<AIDifficulty>(
    initialData.savedSession?.difficulty ?? 'beginner',
  );
  const [playerColor, setPlayerColor] = useState<StoneColor>(
    initialData.savedSession?.playerColor ?? BLACK,
  );
  const [gameState, setGameState] = useState<GameState>(
    () => initialData.savedSession?.gameState ?? createInitialState(9, 0, 7.5),
  );

  const [hints, setHints] = useState<AIMoveRecommendation[]>([]);
  const [hintLoading, setHintLoading] = useState(false);
  const [highlightedHintIdx, setHighlightedHintIdx] = useState<number | null>(null);
  const [aiThinking, setAiThinking] = useState(false);

  const [mentorMsg, setMentorMsg] = useState<MentorMessage>({
    mood: 'happy',
    title: '歡迎來到麻糬圍棋繪本！',
    body: '我是麻糬貓棋仙～滑鼠移到棋盤上就能預覽氣數，相連的同色棋子會融合成一整塊麻糬，共用氣數喔！隨時可以點「💡 提示」讓我幫忙想想好手～',
    tone: 'normal',
  });

  const [happyStones, setHappyStones] = useState<Set<number>>(new Set());
  const [comicVfx, setComicVfx] = useState<ComicVfx[]>([]);
  const [burstVfx, setBurstVfx] = useState<BurstVfx[]>([]);
  const fxIdRef = useRef(1);
  const happyTimerRef = useRef<number | null>(null);

  // Sync audio settings on mount & change
  useEffect(() => {
    soundEngine.updateSettings(preferences.audio);
  }, [preferences.audio]);

  // Unlock Web Audio on first user interaction
  useEffect(() => {
    const unlock = () => {
      soundEngine.unlock();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Auto-save to localStorage
  useEffect(() => {
    savePersistedData({
      preferences,
      completedTutorials,
      seenTips,
      savedSession: {
        gameState,
        mode,
        difficulty,
        playerColor,
      },
    });
  }, [preferences, completedTutorials, seenTips, gameState, mode, difficulty, playerColor]);

  // Reactive Atari tension check for dynamic BGM
  const inTension = useMemo(
    () => gameState.phase === 'playing' && hasAnyAtariGroup(gameState.board, gameState.size),
    [gameState.board, gameState.size, gameState.phase],
  );

  useEffect(() => {
    soundEngine.setTension(inTension);
  }, [inTension]);

  // Compute territory overlay & live scoring
  const liveTerritory = useMemo(() => {
    if (gameState.phase === 'scoring' || gameState.phase === 'finished') {
      return estimateTerritory(
        gameState.board,
        gameState.size,
        gameState.deadStones,
        gameState.komi,
      );
    }
    if (preferences.showTerritory) {
      return estimateInfluenceTerritory(gameState.board, gameState.size, gameState.komi);
    }
    return null;
  }, [gameState.board, gameState.size, gameState.phase, gameState.deadStones, gameState.komi, preferences.showTerritory]);

  const isAITurn =
    view === 'play' &&
    mode === 'pve' &&
    gameState.phase === 'playing' &&
    gameState.currentTurn !== playerColor;

  const canAssistNow =
    gameState.phase === 'playing' &&
    !isAITurn &&
    (mode === 'pve' || preferences.pvpAssistEnabled);

  const pushComic = useCallback((row: number, col: number, text: string, color: string) => {
    const id = fxIdRef.current++;
    setComicVfx((prev) => [...prev, { id, row, col, text, color }]);
    window.setTimeout(() => {
      setComicVfx((prev) => prev.filter((item) => item.id !== id));
    }, 1250);
  }, []);

  const pushBurst = useCallback((indices: number[], color: string) => {
    if (indices.length === 0) return;
    const id = fxIdRef.current++;
    setBurstVfx((prev) => [...prev, { id, indices, color }]);
    window.setTimeout(() => {
      setBurstVfx((prev) => prev.filter((item) => item.id !== id));
    }, 620);
  }, []);

  const triggerHappyStones = useCallback((indices: number[]) => {
    if (happyTimerRef.current !== null) clearTimeout(happyTimerRef.current);
    setHappyStones(new Set(indices));
    happyTimerRef.current = window.setTimeout(() => {
      setHappyStones(new Set());
    }, 1400);
  }, []);

  const maybeShowFirstTip = useCallback(
    (tipId: MentorTipId): boolean => {
      if (seenTips.includes(tipId)) return false;
      const tip = MENTOR_TIP_MAP[tipId];
      setSeenTips((prev) => (prev.includes(tipId) ? prev : [...prev, tipId]));
      setMentorMsg({
        mood: tipId === 'atari' || tipId === 'suicide' || tipId === 'ko' ? 'surprised' : 'excited',
        title: `${tip.emoji} 小教室：${tip.title}`,
        body: `${tip.summary} ${tip.detail}`,
        tone: tipId === 'capture' || tipId === 'two_eyes' ? 'success' : 'normal',
        tipId,
      });
      return true;
    },
    [seenTips],
  );

  // Detect if player just formed two distinct true eyes on any group
  const checkTwoEyesMilestone = useCallback(
    (state: GameState, color: StoneColor) => {
      if (seenTips.includes('two_eyes')) return false;
      const { groups } = getAllGroups(state.board, state.size);
      for (const grp of groups) {
        if (grp.color !== color || grp.stones.length < 4) continue;
        let eyeCount = 0;
        for (const lib of grp.liberties) {
          if (isTrueEye(state.board, state.size, lib, color)) {
            eyeCount++;
          }
        }
        if (eyeCount >= 2) {
          return maybeShowFirstTip('two_eyes');
        }
      }
      return false;
    },
    [seenTips, maybeShowFirstTip],
  );

  const handleRequestHints = useCallback(
    async (targetState: GameState) => {
      setHintLoading(true);
      setHighlightedHintIdx(null);
      const recs = await aiClient.requestHints(targetState, 3);
      if (!recs) return;
      setHints(recs);
      setHintLoading(false);
    },
    [],
  );

  // Auto-hint trigger when human turn starts and autoHint is enabled
  useEffect(() => {
    if (view !== 'play' || !preferences.autoHint || !canAssistNow) return;
    if (gameState.phase !== 'playing') return;
    void handleRequestHints(gameState);
  }, [view, preferences.autoHint, canAssistNow, gameState, handleRequestHints]);

  // Execute move logic shared by human and AI
  const commitMove = useCallback(
    (prevState: GameState, row: number, col: number, isHumanMove: boolean) => {
      const res = applyMove(prevState, row, col);
      if (!res) return false;

      const { nextState, preview } = res;
      const moverIsBlack = prevState.currentTurn === BLACK;
      soundEngine.playStonePlace(moverIsBlack);
      setGameState(nextState);
      setHints([]);
      setHighlightedHintIdx(null);

      const placedIdx = row * nextState.size + col;
      const happyIds = [placedIdx];

      // SFX + comic VFX feedback
      if (preview.capturedStones.length > 0) {
        soundEngine.playCapture(preview.capturedStones.length);
        pushBurst(preview.capturedStones, moverIsBlack ? '#ffb3c9' : '#80e5cc');
        pushComic(row, col, `吃掉 +${preview.capturedStones.length}！`, '#b7f5de');
        // Adjacent friendly stones celebrate
        const grp = getAllGroups(nextState.board, nextState.size).stoneToGroup.get(placedIdx);
        if (grp) happyIds.push(...grp.stones);
      } else if (preview.savesAtari) {
        pushComic(row, col, '救回來了！', '#ffe08a');
        const grp = getAllGroups(nextState.board, nextState.size).stoneToGroup.get(placedIdx);
        if (grp) happyIds.push(...grp.stones);
      } else if (preview.putsOpponentInAtari.length > 0) {
        soundEngine.playAtari();
        pushComic(row, col, '叫吃！', '#ffb3b3');
      } else {
        pushComic(row, col, '啪！', '#fff2b2');
      }
      triggerHappyStones(happyIds);

      // Learning tips & blunder detection
      let messageShown = false;
      if (isHumanMove) {
        const blunder = detectBlunder(prevState, row, col, preview);
        if (blunder) {
          soundEngine.playIllegal();
          setMentorMsg({
            mood: 'worried',
            title: `⚠️ ${blunder.title}`,
            body: blunder.message,
            tone: 'alert',
            blunder,
          });
          messageShown = true;
        }
      }

      if (!messageShown && preview.capturedStones.length > 0) {
        messageShown = maybeShowFirstTip('capture');
      }
      if (!messageShown && preview.putsOpponentInAtari.length > 0) {
        messageShown = maybeShowFirstTip('atari');
      }
      if (!messageShown && nextState.koPoint !== null) {
        messageShown = maybeShowFirstTip('ko');
      }
      if (!messageShown) {
        messageShown = checkTwoEyesMilestone(nextState, prevState.currentTurn);
      }

      if (!messageShown && !isHumanMove) {
        setMentorMsg({
          mood: preview.putsOpponentInAtari.length > 0 ? 'surprised' : 'happy',
          title:
            preview.putsOpponentInAtari.length > 0
              ? '😱 注意！電腦叫吃你了！'
              : preview.capturedStones.length > 0
                ? '🫧 電腦剛提走了你的棋子！'
                : '輪到你囉～',
          body:
            preview.putsOpponentInAtari.length > 0
              ? '盤面有棋子發抖冒汗囉！趕快把氣接出來，或點「💡 提示」讓我幫忙找救法～'
              : `電腦剛下在 ${coordToLabel(row, col, nextState.size)}。慢慢來，看看哪裡可以圍地盤或補強！`,
          tone: preview.putsOpponentInAtari.length > 0 ? 'alert' : 'normal',
        });
      } else if (!messageShown && isHumanMove && mode === 'pvp') {
        const nextLabel = nextState.currentTurn === BLACK ? '⚫ 黑方' : '⚪ 白方';
        setMentorMsg({
          mood: 'happy',
          title: `換 ${nextLabel} 落子囉！`,
          body: `上一手下在 ${coordToLabel(row, col, nextState.size)}，目前共有 ${nextState.history.length} 手。`,
        });
      }

      return true;
    },
    [pushBurst, pushComic, triggerHappyStones, maybeShowFirstTip, checkTwoEyesMilestone, mode],
  );

  // Auto AI turn in PvE
  useEffect(() => {
    if (!isAITurn) return;
    let cancelled = false;
    setAiThinking(true);
    const startMs = Date.now();

    void (async () => {
      const move = await aiClient.requestMove(gameState, difficulty);
      if (cancelled || !move) {
        setAiThinking(false);
        return;
      }

      const elapsed = Date.now() - startMs;
      const wait = Math.max(0, 320 - elapsed);
      window.setTimeout(() => {
        if (cancelled) return;
        setAiThinking(false);
        if (move.pass) {
          const next = applyPass(gameState);
          setGameState(next);
          soundEngine.playButton();
          if (next.phase === 'scoring') {
            maybeShowFirstTip('scoring');
            setMentorMsg({
              mood: 'excited',
              title: '🏁 雙方虛手！進入數子結算啦',
              body: '系統已自動標出可能的死子（半透明打叉）。如果有標錯，直接點擊那塊棋就能切換死活喔！',
              tone: 'success',
            });
          } else {
            setMentorMsg({
              mood: 'happy',
              title: '電腦選擇虛手（Pass）',
              body: '電腦覺得盤面快結束囉！如果你也覺得沒有好地方可下，按下「虛手」就能結算勝負～',
            });
          }
        } else {
          commitMove(gameState, move.row, move.col, false);
        }
      }, wait);
    })();

    return () => {
      cancelled = true;
    };
  }, [isAITurn, gameState, difficulty, commitMove, maybeShowFirstTip]);

  const handleIllegalAttempt = useCallback(
    (row: number, col: number, reason: 'occupied' | 'suicide' | 'ko') => {
      soundEngine.playIllegal();
      if (reason === 'suicide') {
        const shown = maybeShowFirstTip('suicide');
        if (!shown) {
          setMentorMsg({
            mood: 'surprised',
            title: '🚫 這裡是「自殺手」禁著點喔！',
            body: '落子後自己完全沒氣，而且也沒有吃掉對方棋子，所以不能下在這裡。',
            tone: 'alert',
          });
        }
        pushComic(row, col, '不能下喔！', '#ffc9c9');
      } else if (reason === 'ko') {
        const shown = maybeShowFirstTip('ko');
        if (!shown) {
          setMentorMsg({
            mood: 'surprised',
            title: '🔁 打劫封印中！',
            body: '不能立刻原樣提回來喔！先在別處下 1 手製造威脅（劫材），下回合才能回來提子。',
            tone: 'alert',
          });
        }
        pushComic(row, col, '打劫禁著！', '#ffc9c9');
      }
    },
    [maybeShowFirstTip, pushComic],
  );

  const handleHumanUndo = () => {
    if (gameState.history.length === 0) return;
    aiClient.cancelAll();
    setAiThinking(false);
    setHints([]);
    setHighlightedHintIdx(null);
    soundEngine.playUndo();

    // In PvE, revert 2 plies if it's currently human's turn after AI replied
    const steps =
      mode === 'pve' && gameState.currentTurn === playerColor && gameState.history.length >= 2
        ? 2
        : 1;
    const undone = undoMove(gameState, steps);
    setGameState(undone);
    setMentorMsg({
      mood: 'happy',
      title: '↩️ 幫你退回上一步囉！',
      body: '沒關係，下棋就是要多試試看～這次你想下在哪裡呢？',
    });
  };

  const handlePass = () => {
    if (gameState.phase !== 'playing' || isAITurn) return;
    aiClient.cancelAll();
    setHints([]);
    setHighlightedHintIdx(null);
    soundEngine.playButton();
    const next = applyPass(gameState);
    setGameState(next);
    if (next.phase === 'scoring') {
      maybeShowFirstTip('scoring');
      setMentorMsg({
        mood: 'excited',
        title: '🏁 雙方虛手！進入終局數子',
        body: '點擊棋盤上的任何棋塊可以切換死子／活子標記，確認無誤後按「確認結算」吧！',
        tone: 'success',
      });
    } else {
      setMentorMsg({
        mood: 'thinking',
        title: '選擇了虛手（Pass）',
        body: '如果對方下一手也按虛手，就會進入數地盤結算勝負喔！',
      });
    }
  };

  const handleFinalizeScore = () => {
    const done = finalizeScoring(gameState);
    setGameState(done);
    const terr = estimateTerritory(done.board, done.size, done.deadStones, done.komi);
    soundEngine.playVictory();
    const winner = terr.lead > 0 ? '⚫ 黑方' : '⚪ 白方';
    const margin = Math.abs(terr.lead).toFixed(1);
    setMentorMsg({
      mood: 'cheer',
      title: `🎉 對局結束！${winner}勝 ${margin} 目！`,
      body: `黑方 ${terr.blackScore.toFixed(1)}（活子 ${terr.blackStones}＋地 ${terr.blackTerritory}）對上 白方 ${terr.whiteScore.toFixed(1)}（活子 ${terr.whiteStones}＋地 ${terr.whiteTerritory}＋貼目 ${terr.komi}）。`,
      tone: 'success',
    });
  };

  const handleStartNewGame = (cfg: NewGameConfig) => {
    aiClient.cancelAll();
    soundEngine.playButton();
    setAiThinking(false);
    setMode(cfg.mode);
    setDifficulty(cfg.difficulty);
    setPlayerColor(cfg.playerColor);
    setHints([]);
    setHighlightedHintIdx(null);
    setGameState(createInitialState(cfg.size, cfg.handicap));
    // Gently enable confirm-tap mode suggestion on narrow screens with 19x19
    if (cfg.size === 19 && window.innerWidth <= 768) {
      updatePref({ confirmTapMode: true });
    }
    setView('play');
    setMentorMsg({
      mood: 'excited',
      title: `新對局開始！${cfg.size}×${cfg.size} ${cfg.mode === 'pve' ? `人對電腦（${DIFFICULTY_LABELS[cfg.difficulty]}）` : '雙人同機'}`,
      body:
        cfg.handicap >= 2
          ? `已擺好讓 ${cfg.handicap} 子（白方貼 0.5 目），由白方先下喔！`
          : '先試著佔領星位或邊角，享受可愛的圍棋時光吧！',
      tone: 'success',
    });
  };

  const handleExportSGF = () => {
    soundEngine.playButton();
    const terr = estimateTerritory(
      gameState.board,
      gameState.size,
      gameState.deadStones,
      gameState.komi,
    );
    const result =
      gameState.phase === 'finished'
        ? terr.lead > 0
          ? `B+${Math.abs(terr.lead).toFixed(1)}`
          : `W+${Math.abs(terr.lead).toFixed(1)}`
        : undefined;
    const sgf = exportToSGF(gameState, {
      blackName: mode === 'pve' && playerColor === WHITE ? `MochiAI(${DIFFICULTY_LABELS[difficulty]})` : '黑方玩家',
      whiteName: mode === 'pve' && playerColor === BLACK ? `MochiAI(${DIFFICULTY_LABELS[difficulty]})` : '白方玩家',
      result,
    });
    const blob = new Blob([sgf], { type: 'application/x-go-sgf;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mochi-go-${gameState.size}x${gameState.size}-${Date.now()}.sgf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const updatePref = (partial: Partial<AppPreferences>) => {
    setPreferences((prev) => ({
      ...prev,
      ...partial,
      audio: partial.audio ? { ...prev.audio, ...partial.audio } : prev.audio,
    }));
  };

  const handleAudioChange = (partial: Partial<AudioSettings>) => {
    setPreferences((prev) => ({
      ...prev,
      audio: { ...prev.audio, ...partial },
    }));
  };

  const blackPercent = liveTerritory
    ? Math.max(8, Math.min(92, 50 + liveTerritory.lead * (gameState.size === 9 ? 2.1 : 1.1)))
    : 50;

  const scoringResult =
    gameState.phase === 'scoring' || gameState.phase === 'finished'
      ? estimateTerritory(gameState.board, gameState.size, gameState.deadStones, gameState.komi)
      : null;

  return (
    <div className="app-shell">
      {/* Top Comic Header */}
      <header className="top-bar">
        <div className="brand-group">
          <div className="brand-badge">🍡</div>
          <div>
            <h1 className="brand-title">麻糬圍棋繪本</h1>
            <p className="brand-subtitle">
              {gameState.size}×{gameState.size}・
              {mode === 'pve' ? `人對電腦（${DIFFICULTY_LABELS[difficulty]}）` : '雙人同機對戰'}
              ・中國數子規則
            </p>
          </div>
        </div>

        <nav className="nav-actions">
          <button
            type="button"
            className={`candy-btn sm ${view === 'play' ? 'active' : ''}`}
            onClick={() => {
              soundEngine.playButton();
              setView('play');
            }}
          >
            🎮 自由對弈
          </button>
          <button
            type="button"
            className={`candy-btn sm ${view === 'tutorial' ? 'active' : 'butter'}`}
            onClick={() => {
              soundEngine.playButton();
              setView('tutorial');
            }}
          >
            <GraduationCap size={16} /> 新手 5 關 ({completedTutorials.length}/5)
          </button>
          <button
            type="button"
            className="candy-btn sm lavender"
            onClick={() => {
              soundEngine.playButton();
              setShowRulebook(true);
            }}
          >
            <BookOpen size={16} /> 規則繪本
          </button>
          <AudioControls
            settings={preferences.audio}
            inTension={inTension}
            onChange={handleAudioChange}
          />
          <button
            type="button"
            className="candy-btn sm primary"
            onClick={() => {
              soundEngine.playButton();
              setShowNewGame(true);
            }}
          >
            <PlusCircle size={16} /> 新對局
          </button>
        </nav>
      </header>

      {view === 'tutorial' ? (
        <TutorialView
          completedIds={completedTutorials}
          confirmTapMode={preferences.confirmTapMode}
          onCompleteStage={(id) =>
            setCompletedTutorials((prev) => (prev.includes(id) ? prev : [...prev, id]))
          }
          onBackToPlay={() => setView('play')}
        />
      ) : (
        <main className="arena-grid">
          {/* Left: Scoreboard + Board + Action Dock */}
          <section className="board-column">
            {/* Scoreboard */}
            <div className="scoreboard">
              <div
                className={`player-pill ${
                  gameState.phase === 'playing' && gameState.currentTurn === BLACK ? 'active-turn' : ''
                }`}
              >
                <div className="mini-stone black" />
                <div className="player-meta">
                  <strong>
                    黑方{mode === 'pve' && playerColor === BLACK ? '（你）' : mode === 'pve' ? '（電腦）' : ''}
                  </strong>
                  <span>提子 {gameState.captures.black}</span>
                </div>
              </div>

              <div className="turn-center">
                <span className={`turn-tag ${inTension ? 'atari' : ''}`}>
                  {gameState.phase === 'scoring'
                    ? '數子確認中'
                    : gameState.phase === 'finished'
                      ? '已終局'
                      : aiThinking
                        ? '電腦思考中…'
                        : inTension
                          ? '😱 叫吃警戒！'
                          : gameState.currentTurn === BLACK
                            ? '輪到黑棋'
                            : '輪到白棋'}
                </span>
                <span className="move-counter">第 {gameState.history.length} 手</span>
              </div>

              <div
                className={`player-pill white-side ${
                  gameState.phase === 'playing' && gameState.currentTurn === WHITE ? 'active-turn' : ''
                }`}
              >
                <div className="player-meta">
                  <strong>
                    白方{mode === 'pve' && playerColor === WHITE ? '（你）' : mode === 'pve' ? '（電腦）' : ''}
                  </strong>
                  <span>
                    提子 {gameState.captures.white}・貼 {gameState.komi}
                  </span>
                </div>
                <div className="mini-stone white" />
              </div>
            </div>

            {/* Live Territory Advantage Bar */}
            {liveTerritory && (
              <div className="advantage-bar-wrap">
                <span style={{ fontSize: '0.78rem', fontWeight: 900 }}>⚫ {liveTerritory.blackScore.toFixed(1)}</span>
                <div className="advantage-track">
                  <div className="advantage-fill" style={{ width: `${blackPercent}%` }} />
                  <div className="advantage-midline" />
                </div>
                <span className="advantage-label">
                  {liveTerritory.lead > 0.4
                    ? `黑領先 ${liveTerritory.lead.toFixed(1)}`
                    : liveTerritory.lead < -0.4
                      ? `白領先 ${Math.abs(liveTerritory.lead).toFixed(1)}`
                      : '勢均力敵！'}
                </span>
                <span style={{ fontSize: '0.78rem', fontWeight: 900 }}>⚪ {liveTerritory.whiteScore.toFixed(1)}</span>
              </div>
            )}

            {/* Interactive SVG Board */}
            <div className="board-card">
              <GoBoard
                state={gameState}
                interactive={!isAITurn && !aiThinking}
                showAllLiberties={preferences.showAllLiberties}
                showTerritory={preferences.showTerritory}
                showPotentialLinks={preferences.showPotentialLinks}
                territory={liveTerritory}
                hints={canAssistNow ? hints : []}
                highlightedHintIdx={highlightedHintIdx}
                confirmTapMode={preferences.confirmTapMode}
                happyStones={happyStones}
                comicVfx={comicVfx}
                burstVfx={burstVfx}
                onPlaceStone={(r, c) => commitMove(gameState, r, c, true)}
                onIllegalAttempt={handleIllegalAttempt}
                onToggleDeadGroup={(r, c) => {
                  soundEngine.playButton();
                  setGameState((prev) => toggleDeadGroup(prev, r, c));
                }}
                onHintHover={setHighlightedHintIdx}
              />
            </div>

            {/* Action Dock */}
            <div className="action-dock">
              <button
                type="button"
                className="candy-btn butter"
                disabled={!canAssistNow || hintLoading}
                onClick={() => {
                  soundEngine.playHint();
                  void handleRequestHints(gameState);
                }}
              >
                <Lightbulb size={16} /> {hintLoading ? '思考推薦中…' : 'AI 提示'}
              </button>
              <button
                type="button"
                className="candy-btn"
                disabled={gameState.history.length === 0}
                onClick={handleHumanUndo}
              >
                <Undo2 size={16} /> 悔棋
              </button>
              <button
                type="button"
                className="candy-btn coral"
                disabled={gameState.phase !== 'playing' || isAITurn}
                onClick={handlePass}
              >
                <Flag size={16} /> 虛手
              </button>
              <button
                type="button"
                className={`candy-btn ${preferences.showAllLiberties ? 'mint' : ''}`}
                onClick={() => {
                  soundEngine.playButton();
                  updatePref({ showAllLiberties: !preferences.showAllLiberties });
                }}
              >
                <Eye size={16} /> 全部氣點
              </button>
              <button
                type="button"
                className={`candy-btn ${preferences.showPotentialLinks ? 'mint' : ''}`}
                onClick={() => {
                  soundEngine.playButton();
                  updatePref({ showPotentialLinks: !preferences.showPotentialLinks });
                }}
              >
                <Link2 size={16} /> 聯絡線
              </button>
              <button
                type="button"
                className={`candy-btn ${preferences.showTerritory ? 'sky' : ''}`}
                onClick={() => {
                  soundEngine.playButton();
                  updatePref({ showTerritory: !preferences.showTerritory });
                }}
              >
                <MapIcon size={16} /> 領地透視
              </button>
              <button type="button" className="candy-btn lavender" onClick={handleExportSGF}>
                <Download size={16} /> 匯出 SGF
              </button>
            </div>
          </section>

          {/* Right: Mochi Mentor, Hints, Scoring, Controls */}
          <aside className="side-column">
            {/* Mentor Card */}
            <div className="comic-card">
              <h2 className="comic-card-title">
                <span>🐾 麻糬貓小老師</span>
                {mentorMsg.tipId && (
                  <button
                    type="button"
                    className="candy-btn sm"
                    onClick={() => setShowRulebook(true)}
                  >
                    看繪本
                  </button>
                )}
              </h2>
              <div className="mentor-box">
                <div className="mentor-avatar">
                  <MochiMentor mood={mentorMsg.mood} size={68} />
                </div>
                <div
                  className={`speech-bubble ${
                    mentorMsg.tone === 'alert'
                      ? 'alert'
                      : mentorMsg.tone === 'success'
                        ? 'success'
                        : ''
                  }`}
                >
                  <div className="speech-title">{mentorMsg.title}</div>
                  <div>{mentorMsg.body}</div>
                  {mentorMsg.blunder && gameState.history.length > 0 && (
                    <div className="speech-actions">
                      <button
                        type="button"
                        className="candy-btn sm primary"
                        onClick={handleHumanUndo}
                      >
                        ↩️ 幫我悔棋！
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Scoring Confirmation Panel */}
            {scoringResult && (
              <div className="comic-card" style={{ background: '#fff7dd' }}>
                <h2 className="comic-card-title">
                  <span>{gameState.phase === 'finished' ? '🏆 終局成績單' : '🏁 死子與地盤確認'}</span>
                </h2>
                <div className="scoring-summary">
                  <div className="score-tile black">
                    <div className="sub">⚫ 黑方總分</div>
                    <div className="big">{scoringResult.blackScore.toFixed(1)}</div>
                    <div className="sub">
                      活子 {scoringResult.blackStones} ＋ 地 {scoringResult.blackTerritory}
                    </div>
                  </div>
                  <div className="score-tile white">
                    <div className="sub">⚪ 白方總分</div>
                    <div className="big">{scoringResult.whiteScore.toFixed(1)}</div>
                    <div className="sub">
                      子 {scoringResult.whiteStones}＋地 {scoringResult.whiteTerritory}＋貼 {scoringResult.komi}
                    </div>
                  </div>
                </div>
                <div style={{ textAlign: 'center', fontWeight: 900, marginBottom: 10 }}>
                  {scoringResult.lead > 0
                    ? `⚫ 黑方領先 ${scoringResult.lead.toFixed(1)} 目`
                    : `⚪ 白方領先 ${Math.abs(scoringResult.lead).toFixed(1)} 目`}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
                  {gameState.phase === 'scoring' ? (
                    <>
                      <button type="button" className="candy-btn mint" onClick={handleFinalizeScore}>
                        確認結算 ✓
                      </button>
                      <button
                        type="button"
                        className="candy-btn"
                        onClick={() => {
                          soundEngine.playButton();
                          setGameState((prev) => resumePlayingFromScoring(prev));
                        }}
                      >
                        繼續對弈
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="candy-btn primary"
                      onClick={() => setShowNewGame(true)}
                    >
                      再來一局！
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* AI Decision Assist Panel */}
            <div className="comic-card">
              <h2 className="comic-card-title">
                <span>💡 輔助決策推薦</span>
                {canAssistNow && (
                  <button
                    type="button"
                    className="candy-btn sm butter"
                    disabled={hintLoading}
                    onClick={() => {
                      soundEngine.playHint();
                      void handleRequestHints(gameState);
                    }}
                  >
                    {hintLoading ? '分析中…' : hints.length > 0 ? '重新分析' : '給我建議'}
                  </button>
                )}
              </h2>

              {!canAssistNow && mode === 'pvp' && !preferences.pvpAssistEnabled ? (
                <div style={{ fontSize: '0.82rem', color: '#756272', fontWeight: 700 }}>
                  雙人對戰預設隱藏輔助喔～如果想教學切磋，可以打開下方「雙人模式啟用輔助」。
                </div>
              ) : hints.length === 0 ? (
                <div style={{ fontSize: '0.82rem', color: '#756272', fontWeight: 700, lineHeight: 1.5 }}>
                  按下「AI 提示」就會標出前 3 個推薦落點，並用白話文告訴你為什麼這樣下好喔！
                </div>
              ) : (
                <div className="hint-list">
                  {hints.map((h, i) => (
                    <button
                      key={`card-${h.row}-${h.col}-${i}`}
                      type="button"
                      className={`hint-card ${highlightedHintIdx === i ? 'highlighted' : ''}`}
                      onMouseEnter={() => setHighlightedHintIdx(i)}
                      onMouseLeave={() => setHighlightedHintIdx(null)}
                      onClick={() => {
                        if (h.pass) {
                          handlePass();
                        } else if (canAssistNow) {
                          commitMove(gameState, h.row, h.col, true);
                        }
                      }}
                    >
                      <div className={`hint-rank r${i + 1}`}>{i + 1}</div>
                      <div className="hint-content">
                        <div className="hint-header">
                          <span className="hint-coord">
                            {h.pass ? '虛手' : coordToLabel(h.row, h.col, gameState.size)}
                          </span>
                          <span className="hint-tag">{h.tag}</span>
                          <span className="hint-rate">勝率 {h.winRate}%</span>
                        </div>
                        <div className="hint-reason">{h.reason}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              <div style={{ marginTop: 10 }}>
                <div className="toggle-row">
                  <span>新手自動提示（輪到你時顯示）</span>
                  <button
                    type="button"
                    className={`candy-switch ${preferences.autoHint ? 'on' : ''}`}
                    aria-label="切換新手自動提示"
                    onClick={() => updatePref({ autoHint: !preferences.autoHint })}
                  />
                </div>
                {mode === 'pvp' && (
                  <div className="toggle-row">
                    <span>雙人模式啟用輔助教學</span>
                    <button
                      type="button"
                      className={`candy-switch ${preferences.pvpAssistEnabled ? 'on' : ''}`}
                      aria-label="切換雙人模式輔助"
                      onClick={() => updatePref({ pvpAssistEnabled: !preferences.pvpAssistEnabled })}
                    />
                  </div>
                )}
                <div className="toggle-row">
                  <span>防誤觸（先點預覽、再點確認）</span>
                  <button
                    type="button"
                    className={`candy-switch ${preferences.confirmTapMode ? 'on' : ''}`}
                    aria-label="切換防誤觸模式"
                    onClick={() => updatePref({ confirmTapMode: !preferences.confirmTapMode })}
                  />
                </div>
              </div>
            </div>

            {/* Visual Legend */}
            <div className="comic-card">
              <h2 className="comic-card-title">
                <span>🎨 表情與氣點小圖鑑</span>
              </h2>
              <div className="legend-grid">
                <span className="legend-chip">😱 1氣：驚恐發抖（叫吃）</span>
                <span className="legend-chip">😅 2氣：緊張瞇眼滴汗</span>
                <span className="legend-chip">😄 落子／吃子：開心微笑</span>
                <span className="legend-chip">🐱 同色相連：融合成長條麻糬貓</span>
                <span className="legend-chip">🍡 淡色細連結：有機會融合（未共用氣）</span>
                <span className="legend-chip">🔴 紅泡泡：最後一口氣</span>
              </div>
            </div>
          </aside>
        </main>
      )}

      {showNewGame && (
        <NewGameModal
          initial={{
            mode,
            size: (gameState.size === 13 || gameState.size === 19 ? gameState.size : 9) as GameBoardSize,
            difficulty,
            playerColor,
            handicap: gameState.handicap,
          }}
          onStart={handleStartNewGame}
          onClose={() => setShowNewGame(false)}
        />
      )}

      {showRulebook && <RulebookModal onClose={() => setShowRulebook(false)} />}
    </div>
  );
}
