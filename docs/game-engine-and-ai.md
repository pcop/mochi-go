# 圍棋規則引擎、AI 與教學資料設計

本文件詳述 `src/engine/` 下的圍棋規則核心、潛在聯絡線、Mini-MCTS AI、SGF FF[4] 匯出，以及 `src/data/` 中的新手教學與規則繪本資料結構。

## 圍棋規則引擎（`src/engine/goEngine.ts`）

### 棋盤表示與星位／讓子規則

- **一維陣列表示**：棋盤採長度為 `size * size` 的 `number[]`，常數為 `EMPTY = 0`、`BLACK = 1`、`WHITE = 2`。索引轉換為 `idx = row * size + col`（`rcToIdx` / `idxToRC`）。
- **支援棋盤尺寸**：對戰支援 `9×9`、`13×13`、`19×19`；教學與星位函式另支援 `5×5`（`[2,2]`）與 `7×7`（`[3,3]`）。
- **讓子與貼目（`createInitialState` / `getHandicapPoints`）**：
  - 分先（`handicap < 2`）：黑棋先手，預設貼目 `komi = 7.5`（中國規則 3.75 子）。
  - 讓子（`handicap >= 2`）：`9×9` 最多 5 子，`13×13` 與 `19×19` 最多 9 子；預設白棋先手，貼目自動調整為 `0.5`（除非呼叫端顯式傳入 `komi`）。

### 連通棋塊與氣數計算

- `getAllGroups(board, size)` 與 `getGroupAt(board, size, idx)` 採用疊代式深度優先搜尋（Iterative DFS）走訪直線四鄰（`getNeighbors`），避免大棋盤遞迴堆疊溢位。
- 每個同色連通區塊會產生唯一 `id`、`stones` 陣列、去重後的 `liberties` 空點陣列與 `libertyCount`。
- `hasAnyAtariGroup(board, size)` 檢查盤面是否存在任一 `libertyCount === 1` 的棋塊，供 `App.tsx` 動態切換背景配樂的緊張節奏。

### 落子預檢與合法性判定（`previewMove`）

執行落子前會依序進行以下檢查並回傳完整 `MovePreview`：

1. **邊界與佔位檢查**：越界或非空點回傳 `{ valid: false, reason: 'occupied' }`。
2. **直接劫點檢查**：若 `koPoint === idx`，回傳 `{ valid: false, reason: 'ko' }`。
3. **模擬提子**：於暫存棋盤放置當前顏色棋子，檢查所有相鄰敵方棋塊；若 `libertyCount === 0` 則加入 `capturedStones` 並移除。
4. **自殺手禁著**：提子後若己方棋塊仍為 `libertyCount === 0`，回傳 `{ valid: false, reason: 'suicide' }`；若能藉由提子騰出氣數則合法。
5. **位置型超劫檢查（Positional Superko）**：以 `computeBoardHash(testBoard)`（`board.join('')`）產生盤面字串雜湊，若已存在於 `previousHashes` 中，回傳 `{ valid: false, reason: 'ko' }`。
6. **戰術旗標計算**：
   - `putsOpponentInAtari`：收集落子後變成只剩 1 口氣的相鄰敵方棋子索引。
   - `savesAtari`：若相鄰己方原為叫吃（1 氣）棋塊，或透過提子使己方叫吃棋塊氣數提升至 `>= 2`，標記為 `true`。
   - `selfAtari`：落子後己方剩餘氣數恰為 `1`。
   - `fillsOwnEye`：呼叫 `isTrueEye(board, size, idx, currentTurn)`。

### 真眼判定（`isTrueEye`）

- 該交點必須為 `EMPTY`。
- 所有存在的直線相鄰點都必須是己方棋子（邊界外視同己方）。
- 斜對角（`getDiagonals`）敵方棋子數量：
  - 中央點（`diags.length === 4`）：最多允許 `1` 顆敵方斜子。
  - 邊角點（`diags.length < 4`）：必須為 `0` 顆敵方斜子。

### 悔棋重放與打劫更新

- **標準打劫偵測（`applyMove`）**：當且僅當「提走恰好 1 顆敵子」且「落子後己方棋塊只有 1 顆且剩 1 口氣」時，將 `koPoint` 設為被提子位置；否則清空為 `null`。
- **確定性悔棋（`undoMove`）**：從 `initialBoard`／`initialTurn`／`handicap`／`komi` 重新建立初始狀態，並依序重放保留的 `history` 紀錄，確保棋盤、提子數、`koPoint` 與 `previousHashes` 完全精確。
  - 在 `App.tsx` 的人機對戰模式（PvE）中，若當前輪到玩家且 `history.length >= 2`，按「悔棋」會一次退回 `2` 手（電腦回覆＋玩家上一手）。

### 終局數子與盤中勢力估算

- **進入結算（`applyPass`）**：連續 2 次虛手（`consecutivePasses >= 2`）後進入 `phase: 'scoring'`，並呼叫 `estimateDeadStones` 自動標記可能死子（氣數 `<= 1`，或 `<= 5` 子且氣數 `<= 3` 並被敵方勢力完全包圍的棋塊）。
- **死子切換（`toggleDeadGroup`）**：點擊任一棋塊即可整塊切換死／活標記。
- **中國數子計目（`estimateTerritory`）**：將 `deadStones` 視同空點後，以 DFS 掃描空地連通區域；僅接觸單一顏色的空地歸該方領地，兩側皆接觸者為單官（中立）。總分公式：
  - `blackScore = blackStones + blackTerritory`
  - `whiteScore = whiteStones + whiteTerritory + komi`
  - `lead = blackScore - whiteScore`
- **盤中勢力估算（`computeInfluenceField` / `estimateInfluenceTerritory`）**：活子初始勢力為黑 `+16`／白 `-16`，進行 `6` 輪四鄰擴散（自身保留 `0.45`、鄰居各 `0.25`，限幅 `[-15, 15]`）；空點勢力 `> 2.2` 判為黑方影響區、`< -2.2` 判為白方影響區，供即時領地疊層與優勢條使用。

### 新手溫柔失誤偵測（`detectBlunder`）

每次玩家落子後依序檢查（命中即回傳 `BlunderAlert` 並提供一鍵悔棋）：

| 類型 (`type`) | 觸發條件 |
| --- | --- |
| `filled_eye` | `preview.fillsOwnEye === true` 且未提子（`capturedStones.length === 0`） |
| `self_atari` | `preview.selfAtari === true` 且未提子、也未叫吃對手 |
| `ignored_atari` | 本手未提子且未救回叫吃，盤面仍存在 `>= 2` 顆、剩 1 口氣且該唯一氣點可合法延伸至 `>= 2` 氣的己方棋塊 |

### 潛在聯絡線／虛連偵測（`getPotentialLinks`）

用於偵測「尚未實連，但形勢上有機會聯絡」的兩塊不同同色棋塊（`gA.id !== gB.id`）。

| 棋形 (`type`) | 中文名稱 | 相對位移 | 優先級 | 強度 (`strength`) | 關鍵點 (`keyPoints`) 與切斷條件 | 威脅 (`threatened`) |
| --- | --- | --- | --- | --- | --- | --- |
| `diagonal` | 小尖 | `(±1, ±1)` | `4` | `tight` | 兩個共用直角轉角空點；兩角都被填則略過 | 任一轉角為敵子 |
| `one_jump` | 一間跳 | `(0, 2)` / `(2, 0)` | `3` | `tight` | 中間 1 個空點；中間被佔則略過 | 中間點兩側任一為敵子 |
| `knight` | 小飛 | `(1, ±2)` / `(2, ±1)` | `2` | `loose` | 腰部 2 格空點；任一腰格有己子或雙腰皆為敵子則略過 | 任一腰格為敵子 |
| `two_jump` | 二間跳 | `(0, 3)` / `(3, 0)` | `1` | `loose` | 中間 2 個皆須為空點 | 兩空點兩側任一為敵子 |

- **棋塊對去重**：以無序鍵 `${Math.min(gA.id, gB.id)}-${Math.max(gA.id, gB.id)}` 分組，每對棋塊**最多保留 1 條最強的聯絡線**；若處於 `threatened` 狀態，排序優先級額外 `+0.5`。

## AI 決策與推薦引擎（`src/engine/aiEngine.ts`）

### 啟發式評分（`evaluateCandidates`）

遍歷所有合法且「不會填自己真眼（除非提子）」的空點，疊加以下分數並決定最優先的繁體中文白話標籤與理由：

| 優先序 | 標籤 (`tag`) | 啟發式加／扣分規則 |
| --- | --- | --- |
| 100 | `提子好手` | `+(180 + capCount * 55)` |
| 90 | `救活危棋` | 若救活後 `resultingLiberties >= 2`：`+(155 + savedSize * 28)`；若延伸後仍為 1 氣則 `-18` |
| 80 | `叫吃進攻` | 未自緊叫吃且能叫吃對手：`+(68 + targetCount * 18)` |
| 70 | `切斷對手` | 未自緊叫吃且相鄰 `>= 2` 個不同敵方棋塊：`+42` |
| 65 | `連結補強` | 未自緊叫吃且相鄰 `>= 2` 個不同己方棋塊：`+38`（若其中含 `<= 3` 氣棋塊各加 `+18`） |
| 55 | `延氣穩守` | 延伸 2 氣己方棋塊且結果 `>= 3` 氣：`+(28 + min(grpSize * 5, 22))` |
| 50 / 40 | `金角大場` / `邊線展開` | 開局階段：星位 `+40`、三／四線 `+26`、一路線 `-30`；中盤一路 `-18`、二路 `-6`、三至五路 `+8` |
| 35 / 30 | `擴張地盤` / `爭奪邊界` | 空曠附近（5×5 內 1～4 子）`+18`；雙方接觸邊界 `+(14 + min(emptyNeighbors * 3, 9))` |
| 覆蓋 | `危險送吃` | `selfAtari` 且無提子：`-130` |

另有貼牆懲罰（相鄰 `>= 3` 己子且附近無敵子時 `-22`）與微量靠中心平手打破權重。

### 時間預算制 UCB1 Mini-MCTS（`runMiniMCTS`）

- 確保所有候選點至少模擬 1 次，之後於 `budgetMs` 內使用 UCB1 選點（探索常數 `exploration = 1.15`）。
- 模擬（Rollout）使用輕量 `pickRolloutMove` 與 `fastApply`（大盤面採樣上限 `28` 點、避開己方真眼、優先立即提子）。
- 終局／達 `maxPlies` 後呼叫 `estimateInfluenceTerritory`，以 Sigmoid 轉換為軟勝率：`winScore = 1 / (1 + exp(-rootLead / scale))`（`size >= 13` 時 `scale = 8`，否則 `5`）。
- 最終排序融合先驗與搜尋結果：`combined = mctsRate * 0.62 + hNorm * 0.38`。

### 難度與推薦參數表

| 模式／難度 | 演算法與預算 | `maxK`（9／13／19） | `maxPlies`（9／13／19） |
| --- | --- | --- | --- |
| `beginner`（萌新） | 不跑 MCTS；自前 6 名安全啟發式候選點做 Softmax 抽樣（溫度 `28`） | — | — |
| `intermediate`（入門） | Mini-MCTS `350ms` | `12 / 10 / 8` | `28 / 24 / 20` |
| `advanced`（進階） | Mini-MCTS `650ms` | `12 / 10 / 8` | `28 / 24 / 20` |
| `getTopRecommendations`（前 3 名提示） | Mini-MCTS `260ms` | `10 / 8 / 7` | `24 / 20 / 16` |

> **瞬時戰術捷徑**：在 `chooseAIMove` 中，若第一名啟發式分數領先第二名超過 `110` 分（例如明顯提子或救活大塊棋），會直接回傳第一名以節省等待時間。

### 虛手判斷（`shouldPass`）與 Worker 訊息協定

- 若無合法候選點或最高分 `< -40`，AI 會選擇虛手；若對手剛虛手且最高分 `< 20`（且己方領先 `>= -1`），或棋盤填滿率 `> 0.62` 且最高分 `< 32`，亦會優雅虛手進入結算。
- `src/engine/aiWorker.ts` 接收 `AIWorkerRequest`（`type: 'chooseMove' | 'hints'`，附帶 `id`），回傳 `AIWorkerResponse`（附帶同 `id` 之 `result` 或 `error`）。

## SGF FF[4] 棋譜匯出（`src/engine/sgf.ts`）

- 檔頭固定格式：`(;GM[1]FF[4]CA[UTF-8]AP[MochiGo:1.0]SZ[<size>]KM[<komi>]PB[<黑名>]PW[<白名>]`
- 條件屬性：讓子 `>= 2` 時輸出 `HA[n]`；已終局時輸出 `RE[B+x.x]` 或 `RE[W+x.x]`。
- 預設擺子：保留 `AB[...]`／`AW[...]`（處理開局未落子狀態、自訂 `initialBoard` 以及標準讓子點）。
- 著手序列：一般著手以小寫雙字母輸出 `;B[cc]`／`;W[gg]`；虛手輸出空座標 `;B[]`／`;W[]`。
- 特殊字元（`\` 與 `]`）會經 `escapeSgfText` 跳脫。

## 新手互動教學（`src/data/tutorials.ts`）

所有關卡皆為 `5×5` 棋盤，並由 `src/engine/__tests__/tutorials.test.ts` 自動驗證每一步皆可合法通關：

| 關卡 | ID | 主題 | 關鍵驗證目標 |
| --- | --- | --- | --- |
| 第 1 關 | `tut_liberties` | 氣與連結 | 連起 `(2,2)` 與 `(2,4)`，示範氣數從 1 暴增為 4 |
| 第 2 關 | `tut_capture` | 叫吃提子 | 下在 `(3,2)` 提掉只剩 1 口氣的白棋 |
| 第 3 關 | `tut_escape` | 逃跑延氣 | 兩顆被包圍的黑棋往 `(2,3)` 延伸呼吸 |
| 第 4 關 | `tut_ko_illegal` | 禁著打劫 | 2 步教學：提子形成打劫 → 白棋自動下劫材 `(4,0)` → 黑棋 `(2,2)` 黏劫；同時於 `(0,0)` 展示自殺手禁著 |
| 第 5 關 | `tut_two_eyes` | 兩眼活棋 | 下在 `(0,1)` 將 3 格空地分割為 `(0,0)` 與 `(0,2)` 兩隻真眼 |

## 規則繪本與首次觸發提示（`src/data/mentorTips.ts`）

`MENTOR_TIPS` 共定義 7 張圖鑑卡（亦供「麻糬貓小老師」於玩家首次遭遇該情況時自動彈出說明，並記錄於 `seenTips`）：

| `MentorTipId` | 標題 | 觸發情境 |
| --- | --- | --- |
| `atari` | 叫吃（只剩 1 口氣！） | 首次出現叫吃 |
| `capture` | 提子（把沒氣的棋吃掉） | 首次提子 |
| `suicide` | 自殺手禁著（不能主動送死） | 首次點擊自殺手禁著點 |
| `ko` | 打劫禁著（不能馬上提回來） | 首次出現打劫或誤點劫點 |
| `two_eyes` | 兩隻真眼（永遠活棋！） | 首次圍出包含 `>= 2` 隻真眼的棋塊 |
| `scoring` | 中國數子規則（終局比大小） | 首次雙虛手進入數子結算 |
| `shape_link` | 實連（融合長條貓）vs 虛連（半透明細融合帶） | 規則繪本查閱 |
