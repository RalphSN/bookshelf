# 交接：Docker 與部署：讓程式在哪裡都跑得一樣

狀態：9 個模組 26 課完成（2026-12-10），在分支 `feat/learning-path-courses`（worktree `C:\Users\user01\vc-worktrees\learning-path`），未 commit。照 2026-11 規範：不出測驗、每課有「深入」段落、圖與動畫只用在有助於理解的地方。

## 結構

| 模組 | 課 | 主要互動或動畫 |
|---|---|---|
| 0 起點 | 0-1～0-3 | `m0drift` 環境差異、`m0stack` 虛擬機 vs 容器分層、`m0tool` 工具與授權 |
| 1 容器 | 1-1～1-3 | `m1life` 生命週期 × 重啟策略、`m1ports` 埠對應、`m1prune` 清理預覽 |
| 2 Dockerfile | 2-1～2-3 | anatomy、`m2layers` 改一行看哪些層重建、`m2size` image 大小對比 |
| 3 Compose | 3-1～3-3 | `m3volume`、`m3net`、`m3compose` 啟動順序 |
| 4 設定與自架 | 4-1～4-3 | `m4env` 環境變數來源、`m4health` 健康檢查 × 重啟、自架 n8n checklist |
| 5 部署 | 5-1～5-3 | 費用 knobs、`m5proxy` 反向代理與 TLS、PaaS knobs |
| 6 CI/CD | 6-1、6-2 | `m6ci` workflow、`m6deploy` 重建／滾動／藍綠 |
| 7 維運 | 7-1～7-3 | 日誌與備份 knobs、`m7harden` 安全檢查器 |
| 8 速查與地圖 | 8-1、8-2 | 速查表與一頁地圖（reference） |

## 驗證（2026-12-10）

- audit：深入段落 23 課（8-1、8-2 是 reference）、深入思考題 23 題、結構問題 0、每課全部通過、JS 錯誤 0；`svg-text.mjs` 全部通過。
- 本機沒有 Docker：所有 docker、compose、Caddy、fly 指令都依官方文件撰寫、未實跑，課文用 unverified 區塊標示。YAML／TOML 用解析器確認語法，3-3 的 compose.yaml 另用官方 compose-spec schema 驗證。
- Node 範例（config.mjs、server.js、HEALTHCHECK 的 node -e）實際執行過。
- 整合時修正：8-1 的 `docker compose up --wait` 出處改為 6-2；共用元件按鈕按下狀態的對比、方向鍵跳課問題。
- 未驗證：Safari、10 種寬度逐一檢查、實際 Docker 環境。

## 會過期的內容

- Docker Desktop 版本與授權門檻、Docker Hub 拉取限制（官方兩頁數字不一致，課文已寫明）。
- n8n 版本（3.5.6）、PostgreSQL 19、GitHub Actions 各 action 版本、Trivy 版本。
- Render、Railway、Fly.io、Hetzner、DigitalOcean 價格。下次重新查證：2027-03。
