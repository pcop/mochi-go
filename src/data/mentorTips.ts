export type MentorTipId =
  | 'atari'
  | 'capture'
  | 'suicide'
  | 'ko'
  | 'two_eyes'
  | 'scoring'
  | 'shape_link';

export interface MentorTip {
  id: MentorTipId;
  emoji: string;
  title: string;
  shortTag: string;
  summary: string;
  detail: string;
}

export const MENTOR_TIPS: MentorTip[] = [
  {
    id: 'atari',
    emoji: '😱',
    title: '叫吃（只剩 1 口氣！）',
    shortTag: '危機警報',
    summary: '當棋子周圍只剩下最後 1 個空點時，就叫做「叫吃」喔！',
    detail:
      '你會看到快沒氣的棋子開始發抖、流汗。如果是你的棋被叫吃，趕快把氣接出去逃跑；如果是對手的棋，下一手就能直接把它吃掉囉！',
  },
  {
    id: 'capture',
    emoji: '🫧',
    title: '提子（把沒氣的棋吃掉）',
    shortTag: '得分好手',
    summary: '把對手一塊棋的「最後一口氣」也堵起來，整塊棋就會變成泡泡消失！',
    detail:
      '同色相連的棋子會融合成一整塊麻糬「共用氣」。只要把它們周圍所有直線相鄰的空點都填滿，就能一次提走整串棋子，並增加地盤優勢！',
  },
  {
    id: 'suicide',
    emoji: '🚫',
    title: '自殺手禁著（不能主動送死）',
    shortTag: '規則禁著',
    summary: '如果落子後自己完全沒有氣，而且也沒有吃掉對方任何棋，這裡不能下喔！',
    detail:
      '不過有一個超帥的例外：只要這一步能先「吃掉對方的棋」騰出氣來，就不算自殺手，是可以合法落子的！',
  },
  {
    id: 'ko',
    emoji: '🔁',
    title: '打劫禁著（不能馬上提回來）',
    shortTag: '循環防呆',
    summary: '剛剛被對方單獨吃掉 1 顆形成對稱局時，下一手不能立刻原樣提回來！',
    detail:
      '這是為了避免雙方無限來回吃同一顆棋子。被鎖住時要先在別處下 1 手（製造威脅，叫做「劫材」），下一輪才能再提回來喔！',
  },
  {
    id: 'two_eyes',
    emoji: '👀',
    title: '兩隻真眼（永遠活棋！）',
    shortTag: '終極防禦',
    summary: '一塊棋只要穩穩圍出 2 個互不相連的安全空點，對手就永遠吃不掉它！',
    detail:
      '因為對手沒辦法同時填滿兩個自殺禁著點。新手只要慢慢學會「圍地」和「做兩隻眼」，棋力馬上突飛猛進喔！',
  },
  {
    id: 'scoring',
    emoji: '🏁',
    title: '中國數子規則（終局比大小）',
    shortTag: '勝負結算',
    summary: '雙方都按「虛手（Pass）」後進入結算：盤面活著的棋子＋圍住的空點＝總分！',
    detail:
      '因為黑棋先下有優勢，中國規則會給白棋貼 3.75 子（也就是 7.5 目）。結算時如果系統標錯死子，直接點擊那塊棋就能切換死活喔！',
  },
  {
    id: 'shape_link',
    emoji: '🍡',
    title: '實連（融合長條貓）vs 虛連（半透明細融合帶）',
    shortTag: '棋形聯絡',
    summary: '融合成長條貓才算「真的共用氣」；半透明細融合帶代表「有機會牽手，還沒共用氣」喔！',
    detail:
      '小尖（斜鄰）、一間跳（隔 1 空）、小飛（日字）、二間跳（隔 2 空）都是經典的聯絡棋形。如果融合帶邊框變成微閃紅光，表示對手逼近、快被切斷啦，快決定要補斷還是反擊吧！',
  },
];

export const MENTOR_TIP_MAP: Record<MentorTipId, MentorTip> = MENTOR_TIPS.reduce(
  (acc, tip) => {
    acc[tip.id] = tip;
    return acc;
  },
  {} as Record<MentorTipId, MentorTip>,
);
