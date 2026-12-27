export type MentorMood = 'happy' | 'excited' | 'surprised' | 'thinking' | 'worried' | 'cheer';

interface MochiMentorProps {
  mood: MentorMood;
  size?: number;
}

export function MochiMentor({ mood, size = 76 }: MochiMentorProps) {
  const isFast = mood === 'excited' || mood === 'cheer' || mood === 'surprised';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={isFast ? 'mascot-bob-fast' : 'mascot-bob'}
      aria-label="麻糬貓棋仙"
    >
      {/* Sparkles for happy/cheer/excited */}
      {(mood === 'excited' || mood === 'cheer') && (
        <g fill="#ffce5c" stroke="#4a3b47" strokeWidth="1.5">
          <path d="M16 20 l3 6 l6 3 l-6 3 l-3 6 l-3 -6 l-6 -3 l6 -3 z" />
          <path d="M84 18 l2.2 4.5 l4.5 2.2 l-4.5 2.2 l-2.2 4.5 l-2.2 -4.5 l-4.5 -2.2 l4.5 -2.2 z" />
        </g>
      )}

      {/* Thinking dots */}
      {mood === 'thinking' && (
        <g fill="#8ad3ff" stroke="#4a3b47" strokeWidth="1.8">
          <circle cx="80" cy="24" r="5" />
          <circle cx="88" cy="14" r="3.5" />
        </g>
      )}

      {/* Ears */}
      <path
        d="M25 40 Q20 14 40 24 Z"
        fill="#fff8f5"
        stroke="#4a3b47"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <path d="M29 35 Q26 22 36 27 Z" fill="#ffb6cc" />
      <path
        d="M75 40 Q80 14 60 24 Z"
        fill="#fff8f5"
        stroke="#4a3b47"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <path d="M71 35 Q74 22 64 27 Z" fill="#ffb6cc" />

      {/* Plump mochi body/head */}
      <path
        d="M17 62 C15 36, 30 24, 50 24 C70 24, 85 36, 83 62 C82 80, 69 88, 50 88 C31 88, 18 80, 17 62 Z"
        fill="#fffdf9"
        stroke="#4a3b47"
        strokeWidth="3.5"
      />

      {/* Soft cream belly highlight */}
      <ellipse cx="42" cy="36" rx="12" ry="5" fill="#fff" opacity="0.9" transform="rotate(-12 42 36)" />

      {/* Pastel ribbon on top */}
      <g transform="translate(50 22)">
        <ellipse cx="-8" cy="2" rx="7" ry="4.5" fill="#ff8fb1" stroke="#4a3b47" strokeWidth="2.2" transform="rotate(-18 -8 2)" />
        <ellipse cx="8" cy="2" rx="7" ry="4.5" fill="#ff8fb1" stroke="#4a3b47" strokeWidth="2.2" transform="rotate(18 8 2)" />
        <circle cx="0" cy="2" r="3.5" fill="#ffe08a" stroke="#4a3b47" strokeWidth="2" />
      </g>

      {/* Rosy cheeks */}
      <ellipse cx="29" cy="60" rx="6.5" ry="4" fill="#ffb8cb" opacity="0.8" />
      <ellipse cx="71" cy="60" rx="6.5" ry="4" fill="#ffb8cb" opacity="0.8" />

      {/* Eyes by mood */}
      {mood === 'happy' && (
        <g fill="#4a3b47">
          <circle cx="37" cy="52" r="4.2" />
          <circle cx="63" cy="52" r="4.2" />
          <circle cx="35.6" cy="50.6" r="1.4" fill="#fff" />
          <circle cx="61.6" cy="50.6" r="1.4" fill="#fff" />
        </g>
      )}
      {(mood === 'excited' || mood === 'cheer') && (
        <g fill="none" stroke="#4a3b47" strokeWidth="3.4" strokeLinecap="round">
          <path d="M32 54 Q37 46 42 54" />
          <path d="M58 54 Q63 46 68 54" />
        </g>
      )}
      {mood === 'surprised' && (
        <g>
          <circle cx="37" cy="51" r="5.5" fill="#fff" stroke="#4a3b47" strokeWidth="2.5" />
          <circle cx="63" cy="51" r="5.5" fill="#fff" stroke="#4a3b47" strokeWidth="2.5" />
          <circle cx="37" cy="51" r="2.2" fill="#4a3b47" />
          <circle cx="63" cy="51" r="2.2" fill="#4a3b47" />
        </g>
      )}
      {mood === 'thinking' && (
        <g>
          <circle cx="37" cy="50" r="3.8" fill="#4a3b47" />
          <circle cx="63" cy="50" r="3.8" fill="#4a3b47" />
          <path d="M33 44 L41 42" stroke="#4a3b47" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M59 42 L67 44" stroke="#4a3b47" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      )}
      {mood === 'worried' && (
        <g>
          <path d="M33 49 L41 53 L33 56" fill="none" stroke="#4a3b47" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M67 49 L59 53 L67 56" fill="none" stroke="#4a3b47" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          <path
            className="svg-sweat"
            d="M78 38 C78 38 73 45 73 48 C73 51 75.5 53 78 53 C80.5 53 83 51 83 48 C83 45 78 38 78 38 Z"
            fill="#82d4ff"
            stroke="#4a3b47"
            strokeWidth="1.8"
          />
        </g>
      )}

      {/* Cat mouth */}
      {mood === 'surprised' ? (
        <ellipse cx="50" cy="64" rx="4.5" ry="5.5" fill="#ff8fb1" stroke="#4a3b47" strokeWidth="2.2" />
      ) : mood === 'worried' ? (
        <path d="M43 66 Q47 61 50 65 Q53 61 57 66" fill="none" stroke="#4a3b47" strokeWidth="2.6" strokeLinecap="round" />
      ) : mood === 'thinking' ? (
        <path d="M46 64 Q51 62 55 64" fill="none" stroke="#4a3b47" strokeWidth="2.6" strokeLinecap="round" />
      ) : mood === 'cheer' || mood === 'excited' ? (
        <path d="M43 61 Q50 72 57 61 Z" fill="#ff9bb8" stroke="#4a3b47" strokeWidth="2.2" strokeLinejoin="round" />
      ) : (
        <path d="M43 61 Q46.5 65 50 61 Q53.5 65 57 61" fill="none" stroke="#4a3b47" strokeWidth="2.5" strokeLinecap="round" />
      )}

      {/* Paws holding a cute Go stone */}
      <circle cx="50" cy="83" r="10.5" fill="#4f4463" stroke="#4a3b47" strokeWidth="2.5" />
      <ellipse cx="46.5" cy="79.5" rx="3.2" ry="1.8" fill="#fff" opacity="0.55" transform="rotate(-25 46.5 79.5)" />
      <circle cx="37" cy="82" r="5.5" fill="#fffdf9" stroke="#4a3b47" strokeWidth="2.4" />
      <circle cx="63" cy="82" r="5.5" fill="#fffdf9" stroke="#4a3b47" strokeWidth="2.4" />
    </svg>
  );
}
