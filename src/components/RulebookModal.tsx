import { X } from 'lucide-react';
import { MENTOR_TIPS } from '../data/mentorTips';

interface RulebookModalProps {
  onClose: () => void;
}

export function RulebookModal({ onClose }: RulebookModalProps) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>📖 麻糬貓的圍棋小繪本</h2>
          <button type="button" className="candy-btn sm" onClick={onClose} aria-label="關閉">
            <X size={16} />
          </button>
        </div>

        <div className="rule-grid">
          {MENTOR_TIPS.map((tip) => (
            <div key={tip.id} className="rule-card">
              <div className="emoji">{tip.emoji}</div>
              <h3>{tip.title}</h3>
              <p style={{ marginBottom: 6, fontWeight: 800, color: '#4a3b47' }}>{tip.summary}</p>
              <p>{tip.detail}</p>
            </div>
          ))}
        </div>

        <div
          style={{
            marginTop: 14,
            background: '#fff3d6',
            border: '2.5px solid #4a3b47',
            borderRadius: 16,
            padding: '10px 14px',
            fontSize: '0.82rem',
            fontWeight: 700,
            lineHeight: 1.5,
          }}
        >
          💡 小技巧：滑鼠移到任何空點都會預覽「落子後幾口氣」與是否能吃子；點選上方「新手 5 關小教室」可以用 1 分鐘快速學會實戰招數喔！
        </div>
      </div>
    </div>
  );
}
