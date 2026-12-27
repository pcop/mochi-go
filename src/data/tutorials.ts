import { BLACK, EMPTY, WHITE, type StoneColor } from '../engine/types';

export interface TutorialStep {
  instruction: string;
  acceptedMoves: [number, number][];
  hintText: string;
  wrongMoveFeedback: string;
  autoReply?: {
    row: number;
    col: number;
    message: string;
  };
  successText: string;
}

export interface TutorialStage {
  id: string;
  number: number;
  emoji: string;
  title: string;
  shortTitle: string;
  goal: string;
  size: number;
  board: number[];
  firstTurn: StoneColor;
  steps: TutorialStep[];
}

function buildBoard(size: number, black: [number, number][], white: [number, number][]): number[] {
  const b = new Array<number>(size * size).fill(EMPTY);
  for (const [r, c] of black) b[r * size + c] = BLACK;
  for (const [r, c] of white) b[r * size + c] = WHITE;
  return b;
}

export const TUTORIAL_STAGES: TutorialStage[] = [
  {
    id: 'tut_liberties',
    number: 1,
    emoji: '✨',
    title: '第 1 關：認識「氣」與連結',
    shortTitle: '氣與連結',
    goal: '把兩顆孤單的黑棋手牽手連在一起，看看氣點怎麼一口氣暴增！',
    size: 5,
    firstTurn: BLACK,
    // Black (2,2) is surrounded by White on 3 sides, only 1 liberty at (2,3)
    // Friendly Black stone awaits at (2,4)
    board: buildBoard(
      5,
      [
        [2, 2],
        [2, 4],
      ],
      [
        [1, 2],
        [2, 1],
        [3, 2],
      ],
    ),
    steps: [
      {
        instruction:
          '中間的黑棋只剩 1 口氣，嚇得直發抖啦！快下在它和右邊夥伴中間的空點，讓它們融合成一整塊麻糬吧！',
        acceptedMoves: [[2, 3]],
        hintText: '點擊兩顆黑棋正中間閃亮亮的那個空點（C3 旁邊的 D3）。',
        wrongMoveFeedback: '差一點點～要下在「兩顆黑棋中間」才能把它們連在一起喔！',
        successText: '太棒啦！✨ 同色棋子連在一起會共用氣，從 1 口氣變成超安心的 4 口氣！',
      },
    ],
  },
  {
    id: 'tut_capture',
    number: 2,
    emoji: '🫧',
    title: '第 2 關：叫吃與提子',
    shortTitle: '叫吃提子',
    goal: '堵住對手最後 1 口氣，讓它變成可愛泡泡消失吧！',
    size: 5,
    firstTurn: BLACK,
    // White (2,2) surrounded by Black (1,2),(2,1),(2,3); only liberty at (3,2)
    board: buildBoard(
      5,
      [
        [1, 2],
        [2, 1],
        [2, 3],
      ],
      [[2, 2]],
    ),
    steps: [
      {
        instruction: '這顆白棋正流著汗只剩 1 口氣！把最後那個粉紅泡泡氣點填起來，就能吃掉它喔！',
        acceptedMoves: [[3, 2]],
        hintText: '找找白棋正下方那個會呼吸閃動的粉紅氣點！',
        wrongMoveFeedback: '要直接踩在白棋最後那 1 個相鄰的空點上，才能把它提走喔！',
        successText: '啵！吃掉 +1！🫧 沒氣的棋子會立刻從棋盤上消失，這就是「提子」！',
      },
    ],
  },
  {
    id: 'tut_escape',
    number: 3,
    emoji: '🏃',
    title: '第 3 關：逃跑與延伸氣',
    shortTitle: '逃跑延氣',
    goal: '兩顆連在一起的黑棋被包圍叫吃了，快往開闊的地方長出新氣！',
    size: 5,
    firstTurn: BLACK,
    // Black (2,1),(2,2) surrounded except (2,3)
    board: buildBoard(
      5,
      [
        [2, 1],
        [2, 2],
      ],
      [
        [1, 1],
        [1, 2],
        [2, 0],
        [3, 1],
        [3, 2],
      ],
    ),
    steps: [
      {
        instruction: '黑棋雙人組快沒氣囉！它們唯一的出口就在右邊，快幫它們往右伸出去呼吸新鮮空氣！',
        acceptedMoves: [[2, 3]],
        hintText: '看粉紅氣點指示，點在黑棋右邊那一格。',
        wrongMoveFeedback: '再不救它們，下一手白棋就要把它們吃光囉！先幫黑棋往右延伸吧！',
        successText: '成功逃出生天！🏃 氣從 1 口變成 3 口，表情也瞬間放鬆下來囉～',
      },
    ],
  },
  {
    id: 'tut_ko_illegal',
    number: 4,
    emoji: '🔁',
    title: '第 4 關：禁著點與打劫',
    shortTitle: '禁著打劫',
    goal: '體驗一次真正的「打劫」，並學會在白棋找劫材時黏起來結束打劫！',
    size: 5,
    firstTurn: BLACK,
    // Classic Ko shape in center; also corner (0,0) surrounded by white (0,1),(1,0) so hovering shows Suicide shield
    board: buildBoard(
      5,
      [
        [1, 2],
        [2, 1],
        [3, 2],
      ],
      [
        [1, 3],
        [2, 4],
        [3, 3],
        [2, 2],
        [0, 1],
        [1, 0],
      ],
    ),
    steps: [
      {
        instruction:
          '先吃掉中間的白棋製造「打劫」吧！（偷偷告訴你：把滑鼠移到左上角 A5 可以偷看「自殺手禁著」盾牌喔！）',
        acceptedMoves: [[2, 3]],
        hintText: '點擊白棋右邊的空點（2,3 的位置）把中間那顆白棋吃掉。',
        wrongMoveFeedback: '這關要先吃掉中間那顆流汗的白棋，才能觸發打劫規則喔！',
        autoReply: {
          row: 4,
          col: 0,
          message: '白棋剛被限制不能立刻提回來，只好先在左下角下了一手「劫材」喔！',
        },
        successText: '帥啊！提成打劫了！白棋被規則鎖住不能馬上提回來～',
      },
      {
        instruction: '白棋去別處下了，現在輪到黑棋！快把剛剛被鎖住的洞補起來（黏劫），徹底保護黑棋！',
        acceptedMoves: [[2, 2]],
        hintText: '點回原本白棋被吃掉的那個中心空點，把 4 顆黑棋黏緊緊！',
        wrongMoveFeedback: '現在打劫封印解除囉！直接下在黑棋中間的空點把它黏起來吧！',
        successText: '完美收官！🔁 黏起來後就不會被白棋無限來回吃囉！',
      },
    ],
  },
  {
    id: 'tut_two_eyes',
    number: 5,
    emoji: '👀',
    title: '第 5 關：做兩隻真眼活棋',
    shortTitle: '兩眼活棋',
    goal: '把 3 格相連的空地一分為二，做出兩隻永遠吃不掉的「真眼」！',
    size: 5,
    firstTurn: BLACK,
    // Row 0: E, E, E, B, W
    // Row 1: B, B, B, B, W
    // Row 2: W, W, W, W, _
    board: buildBoard(
      5,
      [
        [0, 3],
        [1, 0],
        [1, 1],
        [1, 2],
        [1, 3],
      ],
      [
        [0, 4],
        [1, 4],
        [2, 0],
        [2, 1],
        [2, 2],
        [2, 3],
      ],
    ),
    steps: [
      {
        instruction:
          '黑棋在左上角有連續 3 個空點，快下在最關鍵的「正中間」，把它分成兩隻獨立的真眼吧！',
        acceptedMoves: [[0, 1]],
        hintText: '點擊第一橫排的 B5（左上角第 2 格），就能左右各留出 1 隻真眼！',
        wrongMoveFeedback: '如果下在旁邊，空地還是連在一起會被白棋點殺喔！試試下在正中間！',
        successText: '恭喜畢業！🎉 你已經做出兩隻真眼「活棋」，白棋再怎麼努力也吃不掉你啦！',
      },
    ],
  },
];
