import { useRef, useState } from 'react';
import { Award, Lightbulb, RotateCcw } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { TUTORIAL_STAGES } from '../data/tutorials';
import { applyMove, createInitialState } from '../engine/goEngine';
import { GoBoard, type BurstVfx, type ComicVfx } from './GoBoard';
import { MochiMentor, type MentorMood } from './MochiMentor';

interface TutorialViewProps {
  completedIds: string[];
  confirmTapMode: boolean;
  onCompleteStage: (stageId: string) => void;
  onBackToPlay: () => void;
}

export function TutorialView({
  completedIds,
  confirmTapMode,
  onCompleteStage,
  onBackToPlay,
}: TutorialViewProps) {
  const [stageIdx, setStageIdx] = useState(0);
  const stage = TUTORIAL_STAGES[stageIdx];

  const [stepIdx, setStepIdx] = useState(0);
  const [gameState, setGameState] = useState(() =>
    createInitialState(stage.size, 0, 7.5, stage.board, stage.firstTurn),
  );
  const [stageCleared, setStageCleared] = useState(false);
  const [showHintTarget, setShowHintTarget] = useState(false);
  const [mentorText, setMentorText] = useState(stage.steps[0].instruction);
  const [mentorMood, setMentorMood] = useState<MentorMood>('happy');
  const [happyStones, setHappyStones] = useState<Set<number>>(new Set());
  const [comicVfx, setComicVfx] = useState<ComicVfx[]>([]);
  const [burstVfx, setBurstVfx] = useState<BurstVfx[]>([]);
  const [busy, setBusy] = useState(false);

  const fxIdRef = useRef(1);

  const pushComic = (row: number, col: number, text: string, color: string) => {
    const id = fxIdRef.current++;
    setComicVfx((prev) => [...prev, { id, row, col, text, color }]);
    window.setTimeout(() => {
      setComicVfx((prev) => prev.filter((item) => item.id !== id));
    }, 1250);
  };

  const pushBurst = (indices: number[], color: string) => {
    if (indices.length === 0) return;
    const id = fxIdRef.current++;
    setBurstVfx((prev) => [...prev, { id, indices, color }]);
    window.setTimeout(() => {
      setBurstVfx((prev) => prev.filter((item) => item.id !== id));
    }, 600);
  };

  const loadStage = (nextIdx: number) => {
    soundEngine.playButton();
    const s = TUTORIAL_STAGES[nextIdx];
    setStageIdx(nextIdx);
    setStepIdx(0);
    setGameState(createInitialState(s.size, 0, 7.5, s.board, s.firstTurn));
    setStageCleared(false);
    setShowHintTarget(false);
    setMentorText(s.steps[0].instruction);
    setMentorMood('happy');
    setHappyStones(new Set());
    setBusy(false);
  };

  const currentStep = stage.steps[Math.min(stepIdx, stage.steps.length - 1)];

  const handlePlaceStone = (row: number, col: number) => {
    if (stageCleared || busy) return;

    const accepted = currentStep.acceptedMoves.some(([r, c]) => r === row && c === col);
    if (!accepted) {
      soundEngine.playIllegal();
      setMentorMood('worried');
      setMentorText(currentStep.wrongMoveFeedback);
      pushComic(row, col, '再想想～', '#ffd8a8');
      return;
    }

    const res = applyMove(gameState, row, col);
    if (!res) return;

    soundEngine.playStonePlace(true);
    setGameState(res.nextState);
    setShowHintTarget(false);

    const stoneIdx = row * stage.size + col;
    setHappyStones(new Set([stoneIdx]));
    window.setTimeout(() => setHappyStones(new Set()), 1400);

    if (res.preview.capturedStones.length > 0) {
      soundEngine.playCapture(res.preview.capturedStones.length);
      pushBurst(res.preview.capturedStones, '#ff8fb1');
      pushComic(row, col, `吃掉 +${res.preview.capturedStones.length}！`, '#b7f5de');
    } else if (res.preview.savesAtari) {
      pushComic(row, col, '救回來了！', '#ffe08a');
    } else {
      pushComic(row, col, '漂亮！', '#b7f5de');
    }

    const hasNext = stepIdx + 1 < stage.steps.length;
    if (hasNext && currentStep.autoReply) {
      const reply = currentStep.autoReply;
      setBusy(true);
      setMentorMood('excited');
      setMentorText(`${currentStep.successText} ${reply.message}`);
      window.setTimeout(() => {
        const afterReply = applyMove(res.nextState, reply.row, reply.col);
        if (afterReply) {
          soundEngine.playStonePlace(false);
          setGameState(afterReply.nextState);
          pushComic(reply.row, reply.col, '劫材！', '#ffd6e7');
        }
        const nextStep = stage.steps[stepIdx + 1];
        setStepIdx(stepIdx + 1);
        setMentorMood('happy');
        setMentorText(nextStep.instruction);
        setBusy(false);
      }, 950);
      return;
    }

    // Stage cleared!
    soundEngine.playVictory();
    setStageCleared(true);
    setMentorMood('cheer');
    setMentorText(currentStep.successText);
    onCompleteStage(stage.id);
  };

  const handleIllegal = (row: number, col: number, reason: 'occupied' | 'suicide' | 'ko') => {
    soundEngine.playIllegal();
    setMentorMood('surprised');
    if (reason === 'suicide') {
      setMentorText('你發現「自殺手禁著」啦！這格放下去完全沒氣又沒吃子，被保護盾擋下來囉～');
      pushComic(row, col, '自殺手禁著！', '#ffc9c9');
    } else if (reason === 'ko') {
      setMentorText('打劫規則啟動中！不能立刻把剛剛的棋提回來喔～');
      pushComic(row, col, '打劫禁著！', '#ffc9c9');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Stage selector strip */}
      <div className="comic-card">
        <div className="comic-card-title">
          <span>🎓 新手 5 關 1 分鐘小教室（已通關 {completedIds.length} / {TUTORIAL_STAGES.length}）</span>
          <button type="button" className="candy-btn sm primary" onClick={onBackToPlay}>
            回到自由對弈
          </button>
        </div>
        <div className="tutorial-stages">
          {TUTORIAL_STAGES.map((s, idx) => {
            const cleared = completedIds.includes(s.id);
            return (
              <button
                key={s.id}
                type="button"
                className={`stage-tab ${idx === stageIdx ? 'active' : ''} ${cleared ? 'cleared' : ''}`}
                onClick={() => loadStage(idx)}
              >
                <span style={{ fontSize: '1.2rem' }}>{cleared ? '🏅' : s.emoji}</span>
                <span>
                  {s.number}. {s.shortTitle}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="arena-grid">
        <div className="board-column">
          <div className="board-card">
            <div style={{ fontWeight: 900, fontSize: '1rem', textAlign: 'center' }}>
              {stage.emoji} {stage.title}
            </div>
            <GoBoard
              state={gameState}
              interactive={!stageCleared && !busy}
              showAllLiberties={true}
              showTerritory={false}
              showPotentialLinks={true}
              confirmTapMode={confirmTapMode}
              happyStones={happyStones}
              comicVfx={comicVfx}
              burstVfx={burstVfx}
              tutorialTargetSpots={showHintTarget ? currentStep.acceptedMoves : []}
              onPlaceStone={handlePlaceStone}
              onIllegalAttempt={handleIllegal}
            />
          </div>
        </div>

        <div className="side-column">
          <div className="comic-card">
            <h3 className="comic-card-title">
              <span>🐾 麻糬貓小老師</span>
              <span style={{ fontSize: '0.76rem', color: '#756272' }}>
                步驟 {Math.min(stepIdx + 1, stage.steps.length)} / {stage.steps.length}
              </span>
            </h3>
            <div className="mentor-box">
              <div className="mentor-avatar">
                <MochiMentor mood={mentorMood} size={68} />
              </div>
              <div className={`speech-bubble ${stageCleared ? 'success' : ''}`}>
                <div className="speech-title">{stage.goal}</div>
                <div>{mentorText}</div>
                <div className="speech-actions">
                  {!stageCleared && (
                    <button
                      type="button"
                      className="candy-btn sm butter"
                      onClick={() => {
                        soundEngine.playHint();
                        setShowHintTarget(true);
                        setMentorMood('thinking');
                        setMentorText(currentStep.hintText);
                      }}
                    >
                      <Lightbulb size={14} /> 提示位置
                    </button>
                  )}
                  <button
                    type="button"
                    className="candy-btn sm"
                    onClick={() => loadStage(stageIdx)}
                  >
                    <RotateCcw size={14} /> 重玩這關
                  </button>
                </div>
              </div>
            </div>

            {stageCleared && (
              <div
                style={{
                  marginTop: 14,
                  background: '#e3fbf2',
                  border: '2.5px solid #4a3b47',
                  borderRadius: 18,
                  padding: '12px 14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  alignItems: 'center',
                  textAlign: 'center',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 900, fontSize: '1rem' }}>
                  <Award size={20} /> 獲得「{stage.shortTitle}」通關徽章！
                </div>
                {stageIdx + 1 < TUTORIAL_STAGES.length ? (
                  <button
                    type="button"
                    className="candy-btn primary"
                    onClick={() => loadStage(stageIdx + 1)}
                  >
                    挑戰下一關：{TUTORIAL_STAGES[stageIdx + 1].shortTitle} →
                  </button>
                ) : (
                  <button type="button" className="candy-btn mint" onClick={onBackToPlay}>
                    太強了！去自由對弈大顯身手 🎉
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
