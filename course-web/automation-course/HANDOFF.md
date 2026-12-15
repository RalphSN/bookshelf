# 交接：自動化：讓電腦替你做重複的事

狀態：9 個模組 28 課完成並上架（2026-11-26），在分支 `feat/automation-course`（worktree），未 commit。照 2026-11 規範：不出測驗、每課有「深入」段落、視覺化優先。

## 結構

| 模組 | 課 | 主要互動或動畫 |
|---|---|---|
| 0 起點 | 0-1～0-3 | `m0trigger` 觸發器示範、時間帳 knobs、`m0picker` 工具決策 |
| 1 腳本 | 1-1～1-4 | term、rosetta、`m1loop` 迴圈逐步、`m1bytes` 編碼解讀 |
| 2 觸發 | 2-1～2-3 | `m2cron` 拆解與下次執行、`m2watch` 檔案監看、`m2timeline` 睡眠補跑時間軸 |
| 3 資料 | 3-1～3-3 | `m3rename`、`m3sync` 複製與鏡像、`m3csv`、jq pipeflow、報表 knobs |
| 4 網路 | 4-1～4-3 | `m4http` 請求回應、`m4push` 輪詢 vs Webhook、`m4robots`、抓取 knobs |
| 5 平台 | 5-1～5-3 | `m5flow` 計費單位、平台方案 knobs、pipeflow、RPA knobs |
| 6 AI | 6-1～6-3 | 費用 knobs、`m6loop` agent 迴圈、`m6hookgate`、確認成本 knobs |
| 7 可靠性 | 7-1～7-3 | `m7idem`、`m7retry` 退避與抖動、`m7heartbeat` |
| 8 安全與地圖 | 8-1～8-3 | rosetta 秘密存取、`m8guard` 刪除護欄、上線前 checklist |

引擎來自 terminal-commands-course，另外移植 adhd-planning-course 的 `knobs` 與 `.jw` 樣式。新元件都在 `src/f-widgets.js` 最後，名稱以模組號開頭；用法見 `notes/mN.md`。

## 驗證（2026-11-26）

- audit：深入段落 28 課、深入思考題 25 題、結構問題 0、每課（圖 ≥ 2、互動 ≥ 1、無缺漏術語、360px 無溢出）全部通過、JS 錯誤 0。
- `svg-text.mjs`：全部通過。
- Playwright 截圖：首頁、0-2、2-3、4-1、5-1、7-2、8-3 的互動（1280 與 390 寬），頁面錯誤 0。
- 範例程式：bash（Git Bash）、PowerShell 5.1、Python 3.14 在暫存目錄實際跑過；macOS 實機、PowerShell 7、zsh、launchd、jq、n8n 實際執行沒測。
- 未驗證：Safari、10 種寬度逐一檢查。SVG 圖在 360px 寬時字級約 8–10px，低於規範的 12px（全站既有的課程也一樣，沒改）。

## 會過期的內容

- 5-1 的 Zapier、Make、n8n、Power Automate 方案與價格（Make Core 只有第三方來源）。
- 6-1、6-2 的 Claude API 價格、Claude Code 無頭模式與 hooks。
- 2-3 GitHub Actions 排程規則、8-1 `actions/checkout` 版本。
- 下次重新查證：2027-02。
