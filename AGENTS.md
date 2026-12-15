# AGENTS.md：給 AI agent 的工作說明

這份是 Claude Code、Codex、Antigravity 進到 `bookshelf` repo 時要先讀的說明。給人看的版本在 `README.md`。
三個 AI 工具的共用開發規範與 skills 獨立維護在 `RalphSN/ai-dev-rules`。

## 使用者

- 個人開發，公司 Windows 與家裡 macOS 兩台共用，以 GitHub `main` 為準。
- 預設繁體中文（台灣用語）。使用者有 ADHD：先給結論，用表格、圖、條列，不寫長段落。
- 要使用者自己執行指令時，先說明腳本用途，再給一步一步的指令，Windows 與 macOS 分開寫。
- 新規則確立後，回頭檢查已做好的內容，不符合的主動修正並列出改了什麼。

## 資料夾與「來源」的對應

改東西之前先確認改的是**來源**，產生出來的副本一律不手改。

| 要改的東西 | 來源（改這裡） | 產生出來的（不要手改） | 重新產生的方法 |
|---|---|---|---|
| 有 `src/` 的課程 | `course-web/<課>/src/` | `course-web/<課>/index.html` | `sh tools/course-web/build.sh <src> <index.html>` |
| 沒有 `src/` 的課程 | `course-web/<課>/index.html` 本身 | — | — |
| 文字書籍：中文（小說全文） | 閱讀器 `books/reader/`；內文來源是維基文庫 | `books/<書>/text/*.js`、`toc.js` | `cd tools && npm install`，再 `node tools/fetch-wikisource-book.mjs --title 紅樓夢 --chapters 120 --out books/hongloumeng` |
| 文字書籍：英文原文 | 閱讀器 `books/reader/`（`lang: 'en'`）；來源是 Standard Ebooks（CC0） | `books/<書>/text/*.js`、`toc.js` | `node tools/fetch-standard-ebook.mjs --ebook f-scott-fitzgerald/the-great-gatsby --out books/the-great-gatsby` |
| 書櫃首頁 | `index.html`（3D）與 `index-2d.html`（2D），兩個要同步 | — | — |
| impeccable skill | 第三方，上游 `RalphSN/impeccable` | `.claude/skills/impeccable/` | 從上游複製，保留 `LICENSE`、`NOTICE.md` |

## 名詞：「知識卷軸」與「著作」

使用者用這兩個詞指定產出，不要互相混用：

| 使用者說 | 產出 | 用的 skill | 入口 |
|---|---|---|---|
| 「X 的知識卷軸」 | Notion 課程（`學習與知識` 底下） | `knowledge-scroll` | Notion「學習與知識」首頁；**不上書櫃** |
| 「X 的著作」 | 本地網站 `course-web/<課>/index.html` | `course-web-neo-brutalism` | 書櫃 `index.html` 與 `index-2d.html` 都要加（`bookshelf-portal`） |
| 兩個詞都沒說，只說「做課程」「做教材」 | 先問要哪一種，不要自己選 | — | — |

## 學習類內容的配套（必做）

和學習、精進自己有關的內容，都要放上書櫃並做好配套：

| 類型 | 書櫃入口 | 回書櫃按鈕 | 手機版設定收進側欄或選單 | 互動與視覺化 |
|---|---|---|---|---|
| 課程網站（`course-web/`） | ✓ | ✓ | ✓ | ✓ 每課至少一個互動；動畫只給真實機制 |
| 知識連結（外部影片、文章） | ✓（`external: true`，跳轉後重置） | — | — | — |
| 文字書籍（`books/`） | ✓ | ✓ | ✓ | ✓ 至少有目錄、圖表或重點摘要；動畫只給真實機制 |

細節：
- 書櫃入口：`index.html`（3D）與 `index-2d.html`（2D）的 `SITES` 都要加；照 `bookshelf-portal` skill。
- 回書櫃按鈕：頂部列左側，基本房屋線條圖示，連到書櫃首頁（相對路徑），桌面與手機都看得到。
- 手機版（< 768px）：頂部列只留選單、回書櫃與標題；字級、深色模式等設定收進側欄或選單。
- 驗證課程：`node tools/course-web/audit.mjs course-web/<課>/index.html`。

## Git

- 在功能分支開發，`git merge --no-ff` 合併進 `main`。
- 只新增、不改現有內容時，使用者授權過就可以直接合併；有改到現有內容時，先回報差異再問。
- 不 force push、不 commit `.env` 或金鑰、不提交 `_inbox/` 的東西（已在 `.gitignore`）。
- 換行一律 LF，`.ps1`、`.bat`、`.cmd` 是 CRLF（`.gitattributes` 會處理）。
