# 系統架構與資料設計

本文件說明 **麻糬圍棋繪本（Mochi Go）** 的整體分層架構、目錄職責、核心互動流程、資料型別與瀏覽器端持久化規格。

## 系統分層架構

專案採純前端（Zero-Backend）單頁應用程式架構，所有圍棋規則運算、AI 搜尋、音訊合成與對局保存皆於瀏覽器端完成。

```mermaid
flowchart TD
  subgraph UI["UI 互動層 (src/App.tsx, src/components/)"]
    App["App.tsx (狀態協調與生命週期)"]
    Board["GoBoard.tsx (SVG 棋盤與融合渲染)"]
    Mentor["MochiMentor.tsx (吉祥物表情)"]
    Tutorial["TutorialView.tsx (5 關互動教學)"]
    Modals["NewGameModal.tsx / RulebookModal.tsx / AudioControls.tsx"]
  end

  subgraph Data["靜態學習資料層 (src/data/)"]
    TutData["tutorials.ts (5 個 5x5 關卡)"]
    TipData["mentorTips.ts (7 張規則繪本卡)"]
  end

  subgraph Engine["核心引擎層 (src/engine/)"]
    Types["types.ts (共用常數與型別)"]
    GoEngine["goEngine.ts (規則/氣數/領地/虛連/失誤偵測)"]
    Sgf["sgf.ts (SGF FF[4] 匯出)"]
  end

  subgraph AI["AI 背景運算層 (Web Worker)"]
    AIClient["aiClient.ts (請求編號與降級回退)"]
    AIWorker["aiWorker.ts (ES Module Worker)"]
    AIEngine["aiEngine.ts (啟發式 + Mini-MCTS)"]
  end

  subgraph Platform["音訊與持久化層"]
    Sound["soundEngine.ts (Web Audio API)"]
    Storage["storage.ts (localStorage: mochi_go_v1)"]
  end

  App --> Board
  App --> Mentor
  App --> Tutorial
  App --> Modals
  App --> GoEngine
  App --> Sgf
  App --> AIClient
  App --> Sound
  App --> Storage
  App --> TipData

  Tutorial --> Board
  Tutorial --> Mentor
  Tutorial --> GoEngine
  Tutorial --> TutData
  Modals --> TipData

  Board --> GoEngine
  AIClient <-->|"postMessage / onmessage"| AIWorker
  AIWorker --> AIEngine
  AIClient -.->|"Worker 不可用時降級"| AIEngine
  AIEngine --> GoEngine

  GoEngine --> Types
  AIEngine --> Types
  Sgf --> Types
```

## 專案目錄結構與職責

| 路徑 | 職責說明 |
| --- | --- |
| `index.html` | HTML 入口，載入繁體中文介面標題與 Google Fonts（`Noto Sans TC`、`Zen Maru Gothic`） |
| `vite.config.ts` | Vite 建置設定，支援 `VITE_BASE_PATH` 動態子路徑與 `worker.format: 'es'` |
| `tsconfig.json` / `tsconfig.app.json` / `tsconfig.node.json` | TypeScript 專案參考設定（應用程式碼與 Vite 設定檔嚴格分開檢查） |
| `.github/workflows/deploy-pages.yml` | 推送至 `main` 或手動觸發時執行測試、建置與 GitHub Pages 佈署 |
| `src/main.tsx` | React 18 根節點掛載與全域樣式載入 |
| `src/App.tsx` | 主容器：管理自由對弈／教學切換、對局狀態、AI 回合排程、提示請求、失誤提醒、漫畫特效（`comicVfx`、`burstVfx`）、SGF 下載與自動存檔 |
| `src/engine/types.ts` | 核心常數（`EMPTY = 0`、`BLACK = 1`、`WHITE = 2`）、型別定義、`oppositeColor` 與 `coordToLabel` |
| `src/engine/goEngine.ts` | 無副作用的純函式圍棋規則引擎（連通區塊、提子、打劫／超劫、真眼、悔棋重放、中國數子、擴散勢力估算、失誤偵測、虛連偵測） |
| `src/engine/aiEngine.ts` | 啟發式落點評分與時間預算制 UCB1 Mini-MCTS 搜尋引擎 |
| `src/engine/aiWorker.ts` | 封裝 `chooseAIMove` 與 `getTopRecommendations` 的 ES Module Web Worker |
| `src/engine/aiClient.ts` | Main Thread 與 Worker 間的非同步客戶端，透過單調遞增 ID 避免過期回應覆蓋新盤面，並於 Worker 失敗時自動降級回主執行緒 `setTimeout` 執行 |
| `src/engine/sgf.ts` | SGF FF[4] 棋譜匯出器（支援讓子／自訂擺子與虛手） |
| `src/engine/__tests__/` | Vitest 單元測試（規則、AI、SGF、教學關卡驗證） |
| `src/audio/soundEngine.ts` | Web Audio API 程序音效與動態五聲音階背景配樂合成器 |
| `src/data/mentorTips.ts` | 7 張規則繪本卡與「麻糬貓棋仙」首次觸發小教室文案 |
| `src/data/tutorials.ts` | 5 個 `5×5` 互動入門教學關卡資料定義 |
| `src/components/GoBoard.tsx` | 互動式 SVG 棋盤（長條貓麻糬融合、潛在聯絡線、氣泡提示、領地雲霧、AI 標記、預覽膠囊與觸控二次確認） |
| `src/components/MochiMentor.tsx` | 原創 SVG 吉祥物「麻糬貓棋仙」，支援 6 種情緒表情與動畫 |
| `src/components/AudioControls.tsx` | 背景音樂／音效獨立音量滑桿與靜音開關 |
| `src/components/NewGameModal.tsx` | 新對局設定彈窗（模式、棋盤尺寸、AI 難度、執子顏色、讓子數） |
| `src/components/RulebookModal.tsx` | 規則繪本彈窗（瀏覽 7 張 `MENTOR_TIPS` 卡片） |
| `src/components/TutorialView.tsx` | 新手 5 關互動教學介面與完成徽章管理 |
| `src/styles/theme.css` | 粉彩漫畫風格 CSS 變數、響應式版面與 SVG 動畫 `@keyframes` |
| `src/utils/storage.ts` | `localStorage` 讀寫與預設偏好合併邏輯 |

## 核心互動時序

以下時序圖涵蓋三種關鍵互動：**玩家落子**、**人機對戰 AI 回合**，以及 **悔棋時的競態防護**。

```mermaid
sequenceDiagram
  autonumber
  actor Player as 玩家
  participant Board as GoBoard.tsx
  participant App as App.tsx
  participant Engine as goEngine.ts
  participant Sound as soundEngine.ts
  participant AI as aiClient.ts / Worker
  participant Store as storage.ts

  Player->>Board: 點擊合法空點 (row, col)
  Board->>Engine: previewMove(state, row, col)
  Engine-->>Board: valid = true
  Board->>App: onPlaceStone(row, col)
  App->>Engine: applyMove(prevState, row, col)
  Engine-->>App: { nextState, preview }
  App->>Sound: playStonePlace / playCapture / playAtari
  App->>Engine: detectBlunder(prevState, row, col, preview)
  App-->>Store: useEffect 自動保存 PersistedData (mochi_go_v1)

  alt PvE 且輪到 AI
    App->>AI: requestMove(nextState, difficulty)
    AI->>AI: Worker 執行 chooseAIMove()
    AI-->>App: AIMoveRecommendation (若 reqTag 未過期)
    Note over App: 最少等待 320ms 維持自然節奏
    App->>Engine: applyMove / applyPass
  end

  opt 玩家於 AI 思考中按「悔棋」
    Player->>App: 點擊「悔棋」
    App->>AI: cancelAll() (遞增 latestMoveReqId / latestHintReqId)
    App->>Engine: undoMove(gameState, steps)
    App->>Sound: playUndo()
    Note over AI: 舊 Worker 結果回來時因 reqTag 不符直接丟棄
  end
```

### 競態防護機制（`src/engine/aiClient.ts`）

- `aiClient` 內部維護兩個單調遞增序號：`latestMoveReqId` 與 `latestHintReqId`。
- 每次發起 `requestMove()` / `requestHints()` 都會先遞增序號並捕捉為區域變數 `reqTag`。
- 當玩家在 AI 計算期間執行「悔棋」、「虛手」或「開新對局」時，`App.tsx` 會呼叫 `aiClient.cancelAll()` 再次遞增兩個序號；舊任務稍後回傳時因 `reqTag !== latest*ReqId` 會回傳 `null` 並被忽略，避免過期落點寫回新盤面。
- 若瀏覽器環境不支援或 Worker 初始化／執行失敗，`aiClient` 會將 `workerFailed` 設為 `true`，自動降級至主執行緒以 `setTimeout(..., 0 | 16)` 呼叫 `chooseAIMove` / `getTopRecommendations`。

## 核心資料型別（`src/engine/types.ts`）

| 型別名稱 | 主要欄位 | 用途說明 |
| --- | --- | --- |
| `GameState` | `size`, `board`, `currentTurn`, `koPoint`, `previousHashes`, `captures`, `consecutivePasses`, `phase`, `deadStones`, `history`, `komi`, `handicap`, `lastMove`, `initialBoard?`, `initialTurn?` | 完整不可變對局狀態快照，支援重放式悔棋與 `localStorage` 直接序列化保存 |
| `GroupInfo` | `id`, `color`, `stones`, `liberties`, `libertyCount` | 同色直線相鄰棋塊與共用氣點資訊 |
| `MovePreview` | `valid`, `reason?`, `capturedStones`, `resultingLiberties`, `savesAtari`, `putsOpponentInAtari`, `selfAtari`, `fillsOwnEye` | 落子前預檢與懸停膠囊提示資料 |
| `PotentialLink` | `id`, `color`, `fromIdx`, `toIdx`, `groupA`, `groupB`, `type`, `strength`, `threatened`, `keyPoints` | 虛連（潛在聯絡線）資訊，包含威脅狀態與關鍵補斷／切斷點 |
| `TerritoryResult` | `owner`, `blackTerritory`, `whiteTerritory`, `blackStones`, `whiteStones`, `blackScore`, `whiteScore`, `komi`, `lead` | 中國數子或盤中擴散勢力估算結果（`lead > 0` 代表黑方領先） |
| `AIMoveRecommendation` | `row`, `col`, `pass?`, `score`, `winRate`, `tag`, `reason` | AI 落子決策與前 3 名提示推薦項目（含白話繁體中文標籤與原因） |
| `BlunderAlert` | `type`, `title`, `message`, `affectedPoints` | 新手溫柔失誤提醒（`ignored_atari` / `self_atari` / `filled_eye`） |

> 座標標籤函式 `coordToLabel(row, col, size)` 使用標準圍棋字母序列 `'ABCDEFGHJKLMNOPQRST'`（略過 `I`），列號自下而上計算為 `size - row`。

## 本機持久化規格（`src/utils/storage.ts`）

所有使用者設定、學習進度與未完成對局均儲存於瀏覽器 `localStorage`，鍵名為 `mochi_go_v1`。若讀取失敗或 JSON 欄位缺漏，會自動與 `DEFAULT_PREFERENCES` 淺／深合併以保持向下相容。

```ts
interface PersistedData {
  preferences: {
    audio: {
      bgmVolume: number;   // 預設 0.35
      sfxVolume: number;   // 預設 0.72
      bgmMuted: boolean;   // 預設 false
      sfxMuted: boolean;   // 預設 false
    };
    showAllLiberties: boolean;   // 預設 false
    showTerritory: boolean;      // 預設 false
    showPotentialLinks: boolean; // 預設 true
    autoHint: boolean;           // 預設 false
    pvpAssistEnabled: boolean;   // 預設 false
    confirmTapMode: boolean;     // 預設 false
  };
  completedTutorials: string[];  // 已完成的教學關卡 ID（例如 'tut_liberties'）
  seenTips: MentorTipId[];       // 已自動顯示過的小教室提示 ID
  savedSession: {
    gameState: GameState;
    mode: 'pve' | 'pvp';
    difficulty: 'beginner' | 'intermediate' | 'advanced';
    playerColor: 1 | 2;          // 1 = BLACK, 2 = WHITE
  } | null;
}
```
