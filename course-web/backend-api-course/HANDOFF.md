# 交接：後端 API 實作：從第一個端點到上線

狀態：9 個模組 24 課完成（2026-12-12），在分支 `feat/learning-path-courses`（worktree `C:\Users\user01\vc-worktrees\learning-path`），未 commit。照 2026-11 規範：不出測驗、每課有「深入」段落、圖與動畫只用在有助於理解的地方。

## 技術選擇

Node.js 26（Active LTS，直接執行 .ts）＋ TypeScript ＋ Hono ＋ zod v4 ＋ better-sqlite3 13（`node:sqlite` 在 Node 26 仍是 Release candidate）＋ Argon2id（`@node-rs/argon2`，OWASP 最低參數）＋ `node:test` ＋ OpenAPI 3.2。錯誤格式統一 `{ error: { code, message, details } }`。

## 結構

| 模組 | 課 | 主要互動或動畫 |
|---|---|---|
| 0 起點 | 0-1～0-3 | reqflow、term、rosetta |
| 1 路由 | 1-1～1-3 | `m1onion` middleware 洋蔥、`m1url` 網址拆解、reqflow |
| 2 設計 | 2-1～2-3 | reqflow、`m2page` offset vs cursor 分頁、`m2compat` 相容性 |
| 3 資料 | 3-1～3-3 | reqflow、`m3race` 超賣與兩種解法 |
| 4 授權 | 4-1～4-3 | `m4trip` 瀏覽器／伺服器／資料庫三方動畫、knobs、reqflow（401／403／IDOR） |
| 5 非同步 | 5-1～5-3 | reqflow（簽章與重送）、`m5frames` 佇列、`m5bucket` 權杖桶 |
| 6 測試 | 6-1、6-2 | term、`m6contract` 合約檢查 |
| 7 上線 | 7-1～7-3 | `m7envboot`、`m7logs`、reqflow（CORS 預檢） |
| 8 地圖 | 8-1 | reqflow（同一端點的五種下場）、checklist |

## 驗證（2026-12-12）

- audit：深入段落 24 課、深入思考題 23 題、結構問題 0、每課全部通過、JS 錯誤 0；`svg-text.mjs` 全部通過。
- 程式碼：m2～m6 在 Node 26.14 ＋ better-sqlite3 13.2.0 實跑（暫存目錄的 node@26）；m0、m1、m4、m7 在 Node 22.13 加 `--experimental-strip-types` 實跑，Node 26 直接執行 .ts 依官方文件。課文的 curl 輸出都是真實結果。
- 整合時核對：7-3、8-1 假設的 3-2 參數化查詢、4-1 SameSite、4-3 查詢帶擁有者、5-1 去重、5-3 Retry-After 都有在對應課出現；修正元件方向鍵跳課問題。
- 閱讀時間：2-1、2-2、3-1、4-1 等課 16–21 分鐘（完整程式碼算進字數），在核心規範 20–30 分鐘內。
- 未驗證：Safari、10 種寬度逐一檢查、`hono-rate-limiter` 與 Ajv（課文標本課未實測）。

## 會過期的內容

- Node.js LTS 版本與 `node:sqlite` 穩定度、Hono、zod、better-sqlite3、TypeScript 版本。
- OWASP 密碼雜湊建議、OWASP API Security Top 10（目前仍是 2023 版）。
- OpenAPI 版本（3.2.0）。下次重新查證：2027-03。
