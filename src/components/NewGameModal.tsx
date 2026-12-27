import { useState } from 'react';
import { X } from 'lucide-react';
import {
  BLACK,
  WHITE,
  type AIDifficulty,
  type GameBoardSize,
  type GameMode,
  type StoneColor,
} from '../engine/types';

export interface NewGameConfig {
  mode: GameMode;
  size: GameBoardSize;
  difficulty: AIDifficulty;
  playerColor: StoneColor;
  handicap: number;
}

interface NewGameModalProps {
  initial: NewGameConfig;
  onStart: (config: NewGameConfig) => void;
  onClose: () => void;
}

export function NewGameModal({ initial, onStart, onClose }: NewGameModalProps) {
  const [config, setConfig] = useState<NewGameConfig>(initial);

  const maxHandicap = config.size === 9 ? 4 : 9;
  const handicapOptions = config.size === 9 ? [0, 2, 3, 4] : [0, 2, 3, 4, 5, 6];

  const updateSize = (size: GameBoardSize) => {
    setConfig((prev) => ({
      ...prev,
      size,
      handicap: prev.handicap > (size === 9 ? 4 : 6) ? 0 : prev.handicap,
    }));
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>🎮 開啟新對局</h2>
          <button type="button" className="candy-btn sm" onClick={onClose} aria-label="關閉">
            <X size={16} />
          </button>
        </div>

        <div className="option-group">
          <span className="option-label">對戰模式</span>
          <div className="option-pills">
            <button
              type="button"
              className={`candy-btn ${config.mode === 'pve' ? 'active' : ''}`}
              onClick={() => setConfig({ ...config, mode: 'pve' })}
            >
              🤖 人對電腦
            </button>
            <button
              type="button"
              className={`candy-btn ${config.mode === 'pvp' ? 'active' : ''}`}
              onClick={() => setConfig({ ...config, mode: 'pvp' })}
            >
              👥 本機雙人
            </button>
          </div>
        </div>

        <div className="option-group">
          <span className="option-label">棋盤尺寸</span>
          <div className="option-pills">
            <button
              type="button"
              className={`candy-btn ${config.size === 9 ? 'active' : ''}`}
              onClick={() => updateSize(9)}
            >
              9×9（新手推薦）
            </button>
            <button
              type="button"
              className={`candy-btn ${config.size === 13 ? 'active' : ''}`}
              onClick={() => updateSize(13)}
            >
              13×13（進階）
            </button>
            <button
              type="button"
              className={`candy-btn ${config.size === 19 ? 'active' : ''}`}
              onClick={() => updateSize(19)}
            >
              19×19（標準）
            </button>
          </div>
        </div>

        {config.mode === 'pve' && (
          <>
            <div className="option-group">
              <span className="option-label">電腦棋力</span>
              <div className="option-pills">
                <button
                  type="button"
                  className={`candy-btn ${config.difficulty === 'beginner' ? 'active' : ''}`}
                  onClick={() => setConfig({ ...config, difficulty: 'beginner' })}
                >
                  🌱 萌新
                </button>
                <button
                  type="button"
                  className={`candy-btn ${config.difficulty === 'intermediate' ? 'active' : ''}`}
                  onClick={() => setConfig({ ...config, difficulty: 'intermediate' })}
                >
                  🍡 入門
                </button>
                <button
                  type="button"
                  className={`candy-btn ${config.difficulty === 'advanced' ? 'active' : ''}`}
                  onClick={() => setConfig({ ...config, difficulty: 'advanced' })}
                >
                  🏆 進階
                </button>
              </div>
            </div>

            <div className="option-group">
              <span className="option-label">你的棋色</span>
              <div className="option-pills">
                <button
                  type="button"
                  className={`candy-btn ${config.playerColor === BLACK ? 'active' : ''}`}
                  onClick={() => setConfig({ ...config, playerColor: BLACK })}
                >
                  ⚫ 黑棋先下
                </button>
                <button
                  type="button"
                  className={`candy-btn ${config.playerColor === WHITE ? 'active' : ''}`}
                  onClick={() => setConfig({ ...config, playerColor: WHITE })}
                >
                  ⚪ 白棋後下（貼 7.5 目）
                </button>
              </div>
            </div>
          </>
        )}

        <div className="option-group">
          <span className="option-label">讓子設定（最多 {maxHandicap} 子，讓子時貼 0.5 目）</span>
          <div className="option-pills">
            {handicapOptions.map((h) => (
              <button
                key={h}
                type="button"
                className={`candy-btn sm ${config.handicap === h ? 'active' : ''}`}
                onClick={() => setConfig({ ...config, handicap: h })}
              >
                {h === 0 ? '無讓子' : `讓 ${h} 子`}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 18 }}>
          <button type="button" className="candy-btn" onClick={onClose}>
            取消
          </button>
          <button
            type="button"
            className="candy-btn primary"
            onClick={() => {
              onStart(config);
              onClose();
            }}
          >
            開始對弈！
          </button>
        </div>
      </div>
    </div>
  );
}
