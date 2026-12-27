# 麻糬圍棋繪本（Mochi Go）系統文件

歡迎查閱 **麻糬圍棋繪本（Mochi Go）** 的系統技術文件。本專案是一款採用 Q 版粉彩漫畫風格、長條貓麻糬融合棋子視覺與純前端零後端依賴架構的圍棋網頁遊戲。

- **線上遊玩**：https://pcop.github.io/mochi-go/
- **原始碼倉庫**：https://github.com/pcop/mochi-go
- **主要技術棧**：React 18、TypeScript、Vite 5、Vitest、Web Worker、Web Audio API、GitHub Pages

## 文件導覽

| 文件 | 說明 | 適合對象 |
| --- | --- | --- |
| [architecture.md](./architecture.md) | 系統分層架構、目錄職責、核心互動時序圖、資料型別與 `localStorage` 持久化規格 | 新加入的開發者、架構審查 |
| [game-engine-and-ai.md](./game-engine-and-ai.md) | 圍棋規則引擎、打劫／超劫與真眼判定、中國數子與領地估算、潛在聯絡線、Mini-MCTS AI、SGF 匯出、新手關卡與規則卡 | 規則／AI 演算法維護者 |
| [visual-and-audio-design.md](./visual-and-audio-design.md) | SVG 棋盤座標與圖層堆疊、長條貓麻糬四層融合演算法、貓頭定位規則、表情分級、虛連細帶、吉祥物與 Web Audio API 程序音效／動態配樂 | 前端 UI、美術與音效調整 |
| [development-and-deployment.md](./development-and-deployment.md) | 開發環境、常用指令、18 項單元測試清單、`VITE_BASE_PATH` 子路徑設定、GitHub Actions 自動佈署與擴充維護指南 | 開發、測試與維運 |

## 常用指令速查

```bash
# 安裝相依套件（建議使用 npm ci 以完全對應 package-lock.json）
npm install

# 啟動本機開發伺服器
npm run dev

# 執行單元測試（4 個測試檔、18 個測試案例）
npm run test

# 型別檢查並建置正式版本（預設 base: '/'）
npm run build

# 模擬 GitHub Pages 子路徑建置
VITE_BASE_PATH=/mochi-go/ npm run build

# 本機預覽 dist/ 建置產物
npm run preview
```
