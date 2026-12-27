import { useState } from 'react';
import { Music, Volume2, VolumeX } from 'lucide-react';
import type { AudioSettings } from '../audio/soundEngine';

interface AudioControlsProps {
  settings: AudioSettings;
  inTension: boolean;
  onChange: (next: Partial<AudioSettings>) => void;
}

export function AudioControls({ settings, inTension, onChange }: AudioControlsProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="audio-popover-wrap">
      <button
        type="button"
        className={`candy-btn sm ${open ? 'active' : 'sky'}`}
        onClick={() => setOpen((v) => !v)}
        aria-label="音效設定"
      >
        {settings.bgmMuted && settings.sfxMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
        <span>音效</span>
      </button>

      {open && (
        <div className="audio-popover">
          <div className="slider-row">
            <label>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Music size={14} /> 背景音樂 BGM
              </span>
              <span>{settings.bgmMuted ? '靜音' : `${Math.round(settings.bgmVolume * 100)}%`}</span>
            </label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.bgmVolume}
                style={{ flex: 1 }}
                onChange={(e) => onChange({ bgmVolume: Number(e.target.value), bgmMuted: false })}
              />
              <button
                type="button"
                className={`candy-btn sm ${settings.bgmMuted ? '' : 'mint'}`}
                onClick={() => onChange({ bgmMuted: !settings.bgmMuted })}
              >
                {settings.bgmMuted ? '開' : '關'}
              </button>
            </div>
          </div>

          <div className="slider-row">
            <label>
              <span>下棋音效 SFX</span>
              <span>{settings.sfxMuted ? '靜音' : `${Math.round(settings.sfxVolume * 100)}%`}</span>
            </label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.sfxVolume}
                style={{ flex: 1 }}
                onChange={(e) => onChange({ sfxVolume: Number(e.target.value), sfxMuted: false })}
              />
              <button
                type="button"
                className={`candy-btn sm ${settings.sfxMuted ? '' : 'mint'}`}
                onClick={() => onChange({ sfxMuted: !settings.sfxMuted })}
              >
                {settings.sfxMuted ? '開' : '關'}
              </button>
            </div>
          </div>

          <div className={`tension-pill ${inTension ? 'active' : ''}`}>
            {inTension ? '心跳加速中！有棋剩 1 口氣 😱' : '療癒五聲音階 BGM 播放中 ♪'}
          </div>
        </div>
      )}
    </div>
  );
}
