# 開發、測試與佈署指南

本文件說明 **麻糬圍棋繪本（Mochi Go）** 的本機開發環境、自動化測試範圍、子路徑建置設定、GitHub Actions 自動佈署流程與維護建議。

## 開發環境需求與指令

- **Node.js**：建議 **v22+**（與 CI 環境一致）
- **套件管理**：`npm`（倉庫已納入 `package-lock.json`）

| 指令 | 說明 |
| --- | --- |
| `npm install` / `npm ci` | 安裝相依套件（CI 使用 `npm ci`） |
| `npm run dev` | 啟動 Vite 本機開發伺服器（預設支援熱重載） |
| `npm run test` | 執行 `vitest run`（一次性跑完所有單元測試） |
| `npm run build` | 執行 `tsc -b && vite build`（嚴格型別檢查並建置至 `dist/`） |
| `VITE_BASE_PATH=/mochi-go/ npm run build` | 模擬 GitHub Pages 子路徑 `/mochi-go/` 進行建置 |
| `npm run preview` | 本機啟動靜態預覽伺服器檢視 `dist/` |

## 自動化單元測試清單

目前位於 `src/engine/__tests__/`，共 **4 個測試檔、18 個測試案例**：

| 測試檔 | 案例數 | 涵蓋範圍 |
| --- | --- | --- |
| `goEngine.test.ts` | 11 | 同色連通與共用氣、`19×19` 氣數追蹤、單子／多子提子、自殺手禁著與提子例外、打劫與劫解、角／邊／中真眼判定、新手失誤偵測（`filled_eye` / `self_atari` / `ignored_atari`）、悔棋狀態與劫點精確還原、中國數子與死子切換、讓子擺放與貼目調整、虛連偵測／威脅與棋塊對去重 |
| `aiEngine.test.ts` | 4 | `9×9`/`13×13`/`19×19` 合法落子與耗時上限（`< 2000ms`）、自動捕捉 1 氣敵子、自動救回 2 子叫吃棋塊、前 3 名推薦不重複且含繁體中文標籤／原因／合法勝率 |
| `sgf.test.ts` | 2 | 標準 SGF FF[4] 檔頭／座標／虛手格式、讓子局 `AB[...]` 輸出 |
| `tutorials.test.ts` | 1 | 驗證 5 個教學關卡每一步皆可合法通關、第 4 關打劫與自殺手禁著正確、第 5 關形成兩隻獨立真眼 |

## 建置與子路徑設定

### `vite.config.ts`

```ts
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_');
  return {
    base: env.VITE_BASE_PATH || '/',
    plugins: [react()],
    worker: {
      format: 'es',
    },
  };
});
```

- **為何使用 `loadEnv` 而非 `process.env`**：`tsconfig.node.json` 以 `"strict": true` 檢查 `vite.config.ts`，且專案未安裝 `@types/node`；使用 Vite 內建的 `loadEnv(mode, '.', 'VITE_')` 可在不引入額外型別套件下安全讀取環境變數 `VITE_BASE_PATH`。
- **預設與子路徑**：本機開發／一般部署未指定時預設為 `'/'`；GitHub Pages 部署時由 `actions/configure-pages@v5` 動態帶入 `VITE_BASE_PATH: '${{ steps.pages.outputs.base_path }}/'`（對本專案即 `/mochi-go/`）。
- **Web Worker 打包**：`worker.format: 'es'` 搭配 `new URL('./aiWorker.ts', import.meta.url)`，讓 Vite 將 AI Worker 打包為獨立模組 `dist/assets/aiWorker-*.js`。

## GitHub Actions 自動佈署流程

Workflow 定義於 [`.github/workflows/deploy-pages.yml`](../.github/workflows/deploy-pages.yml)，倉庫的 GitHub Pages 來源已設為 **`GitHub Actions`（`build_type: workflow`）**。

```mermaid
flowchart LR
  Trigger["push to main / workflow_dispatch"] --> Build["job: build"]
  subgraph BuildSteps["build (ubuntu-latest, Node 22)"]
    B1["actions/checkout@v4"] --> B2["actions/setup-node@v4 (cache: npm)"]
    B2 --> B3["actions/configure-pages@v5"]
    B3 --> B4["npm ci"]
    B4 --> B5["npm run test"]
    B5 --> B6["npm run build (VITE_BASE_PATH)"]
    B6 --> B7["actions/upload-pages-artifact@v3 (./dist)"]
  end
  Build --> Deploy["job: deploy"]
  Deploy --> Live["https://pcop.github.io/mochi-go/"]
```

### 權限與併發設定

- `permissions`：
  - `contents: read`（讀取程式碼）
  - `pages: write`（發佈至 GitHub Pages）
  - `id-token: write`（Pages OIDC 部署驗證）
- `concurrency`：`group: 'pages'`、`cancel-in-progress: false`，確保部署不會中途互相取消造成狀態不一致。

## 擴充與維護指南

- **新增教學關卡**：編輯 `src/data/tutorials.ts` 新增 `TutorialStage`（建議先維持 `5×5`），再執行 `npm run test` 由 `tutorials.test.ts` 自動驗證每一步合法性；完成狀態會自動以 `stage.id` 儲存於 `localStorage`。
- **新增規則繪本／小教室提示**：於 `src/data/mentorTips.ts` 的 `MentorTipId` 型別與 `MENTOR_TIPS` 陣列加入新項目，並在 `src/App.tsx` 適當時機呼叫 `maybeShowFirstTip('<tipId>')`。
- **調整 AI 強度或思考時間**：修改 `src/engine/aiEngine.ts` 中 `chooseAIMove` 的 `budgetMs`、`maxK` 與 `maxPlies`（記得保持 `aiEngine.test.ts` 的 `< 2000ms` 限制）。
- **升級 GitHub Actions**：若日後希望消除 GitHub Runner 的 Node.js 20 棄用提示，可將 `.github/workflows/deploy-pages.yml` 中的 `actions/checkout`、`actions/setup-node`、`actions/configure-pages`、`actions/upload-pages-artifact`、`actions/deploy-pages` 升級至對應的 Node 24 相容 major 版本。
