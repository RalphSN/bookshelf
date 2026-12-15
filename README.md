# bookshelf

個人學習書櫃網站：3D 擬真書櫃首頁、互動課程網站與文字書籍閱讀器。
公司 Windows 與家裡 macOS 兩台共用，以 GitHub `main` 為準。

線上網站：`https://ralphsn.github.io/bookshelf/`（GitHub Pages 發布 repo 根目錄，首頁是 `index.html`）。

## 資料夾地圖

```text
bookshelf/
├─ index.html                3D 書櫃首頁（three.js）
├─ index-2d.html             2D 書櫃備用版
├─ course-web/               課程網站，一門課一個資料夾
│  └─ <課程>/
│     ├─ index.html          成品（GitHub Pages 讀這個）
│     └─ src/                原始分段檔（有的課才有）→ 改這裡再重建
├─ books/                    文字書籍（中文維基文庫、英文 Standard Ebooks）與 reader/
├─ assets/                   網站圖片與 logo 素材
├─ tools/
│  ├─ serve.mjs              本機預覽伺服器（Windows、macOS 只需要 Node）
│  ├─ fetch-wikisource-book.mjs
│  ├─ fetch-standard-ebook.mjs
│  └─ course-web/            課程建置與檢查腳本（build.sh、audit.mjs 等）
├─ AGENTS.md                 給 AI agent 的工作說明（CLAUDE.md、GEMINI.md 指向它）
├─ .claude/
│  ├─ launch.json            本機預覽伺服器設定
│  └─ skills/impeccable/     前端設計 skill（第三方，Apache-2.0）
└─ _inbox/                   素材收件匣（不進 Git）
```

## 本機預覽

```sh
node tools/serve.mjs                    # 整站，http://127.0.0.1:8770/
node tools/serve.mjs course-web/<課程> 8765
```

## 相關 Repo

- 共用 AI 開發規範與 skills 已獨立維護於 `RalphSN/ai-dev-rules`。
- `.claude/skills/impeccable` 是第三方 skill；更新時從 [RalphSN/impeccable](https://github.com/RalphSN/impeccable) 複製，保留 `LICENSE` 與 `NOTICE.md`。
