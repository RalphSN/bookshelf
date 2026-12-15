# 交接：資料庫與 SQL：讓資料可以查、可以信

狀態：9 個模組 29 課完成（2026-12-04），在分支 `feat/learning-path-courses`（worktree `C:\Users\user01\vc-worktrees\learning-path`），未 commit。照 2026-11 規範：不出測驗、每課有「深入」段落、視覺化優先。

## 結構

| 模組 | 課 | 主要互動或動畫 |
|---|---|---|
| 0 起點 | 0-1～0-3 | `m0race` 同時改檔被蓋掉、sqlrun、term |
| 1 查詢 | 1-1～1-4 | pipeflow 執行順序、`m1group` 分桶動畫、`m1tvl` 三值邏輯、sqlrun |
| 2 多表 | 2-1～2-4 | `m2join` 配對動畫、`m2window` 視窗滑動、sqlrun |
| 3 交易 | 3-1～3-3 | `m3tx` 轉帳 COMMIT／ROLLBACK、sqlrun |
| 4 設計 | 4-1～4-3 | sqlrun、`m4mig` migration 三欄動畫 |
| 5 效能 | 5-1～5-3 | `m5btree` B-tree 查找 vs 全表掃描、EXPLAIN QUERY PLAN |
| 6 程式 | 6-1～6-3 | `m6inject` SQL injection 對照、`m6resume` 狀態庫、knobs |
| 7 PostgreSQL | 7-1～7-3 | `m7pair` 寫法對照、`m7fts` 倒排索引、`m7pool` 連線池 |
| 8 速查與地圖 | 8-1、8-2 | 速查表（reference）、一頁地圖 checklist |

`sqlrun`：頁面內的 SQLite（sql.js 1.13.0，jsDelivr CDN），每個範例有獨立的資料庫；連不到 CDN 時顯示改用本機 sqlite3 的提示。

## 驗證（2026-12-04）

- audit：深入段落 26 課（8-1 是 reference）、深入思考題 20 題、結構問題 0、每課全部通過、JS 錯誤 0；`svg-text.mjs` 全部通過。
- 所有 sqlrun 的預期結果先用 Python sqlite3／node:sqlite 跑過；1-4、2-2 的 6 個 sqlrun 在頁面裡實際按執行確認。
- Python 範例（Python 3.14、SQLAlchemy 2.1.9）都實跑過；PostgreSQL 範例依官方文件撰寫，沒有實際執行。
- 整合時補上：1-4 的 CASE、2-2 的反連接（8-1 速查表引用這兩課）。
- 未驗證：Safari、10 種寬度逐一檢查。

## 會過期的內容

- SQLite 版本（3.54.1）、PostgreSQL 版本（19.0）與各平台安裝方式。
- Supabase、Neon 免費方案、AWS RDS 支援版本。
- sql.js 版本。下次重新查證：2027-03。
