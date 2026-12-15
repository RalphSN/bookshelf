# 交接：資料分析與視覺化：用 Python 從資料看出答案

狀態：9 個模組 26 課完成（2026-12-11），在分支 `feat/learning-path-courses`（worktree `C:\Users\user01\vc-worktrees\learning-path`），未 commit。照 2026-11 規範：不出測驗、每課有「深入」段落、圖與動畫只用在有助於理解的地方。

## 結構

| 模組 | 課 | 主要互動或動畫 |
|---|---|---|
| 0 起點 | 0-1～0-3 | pyrun（電費五步驟、第一份分析）、term、checklist |
| 1 pandas | 1-1～1-3 | `m1frame` DataFrame 部位、`m1select` loc／iloc／遮罩選到哪些格 |
| 2 清理 | 2-1～2-3 | pyrun、`m2fence` IQR 圍欄 |
| 3 轉換 | 3-1～3-3 | `m3split` 拆分—套用—合併、`m3merge` 配對（對照 SQL JOIN）、`m3melt` 長寬轉換 |
| 4 統計 | 4-1～4-3 | `m4meanmed`、`m4corr`、`m4sampdist`、`m4ciwalk` |
| 5 圖表 | 5-1～5-3 | `m5chart` 同資料換圖表、pyrun |
| 6 時間序列 | 6-1、6-2 | `m6resample` 裝進時間桶、`m6rolling` 視窗滑動 |
| 7 溝通與規模 | 7-1～7-3 | `m7declutter` 改圖前後、`m7lazy` 惰性求值、knobs |
| 8 速查與地圖 | 8-1、8-2 | 速查表與一頁地圖（reference） |

`pyrun`：頁面內的 Python（Pyodide 314.0.8：Python 3.14.2、pandas 3.0.2、numpy 2.4.6、matplotlib 3.10.8，jsDelivr CDN），首次載入約 10 秒。沒有中文字型，頁面內的圖表標籤用英文；本機中文字型設定在 5-2。seaborn、plotly 不在 Pyodide，這兩段是本機程式碼。

## 驗證（2026-12-11）

- audit：深入段落 23 課（8-1、8-2 與 reference 版面除外）、深入思考題 24 題、結構問題 0、每課全部通過、JS 錯誤 0；`svg-text.mjs` 全部通過。
- 程式碼在本機 pandas 3.0.2 與 3.1.2 各跑過；pyrun 在 Playwright 裡實際執行（整合時補測 4-1～4-3、5-1、7-3，全部成功）。
- 整合時修正：5-1 的箱形圖出處改為 2-3；程式碼字型關掉連字（`==`、`>=` 照原樣顯示）。
- 未驗證：Safari、macOS 實機（蘋方字型在 matplotlib、終端機輸出）、10 種寬度逐一檢查。

## 會過期的內容

- pandas（3.1.2）、matplotlib、seaborn、plotly、Polars（2.2.0）、DuckDB（2.0.1）、uv 的版本與破壞性變更。
- Pyodide 版本與內含套件版本。
- 主計總處薪資統計（114 年）、台電電價。下次重新查證：2027-03。
