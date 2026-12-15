# 研究筆記：自動化（2026-11-26 查證）

各模組的完整筆記與元件用法在 `notes/m0.md`～`notes/m8.md`。這份是合併版。

---

# 模組 0 查證筆記（查證日 2026-11-26）

| 主張 | 出處 | 狀態 |
|---|---|---|
| xkcd #1205 標題〈Is It Worth the Time?〉，表格以 5 年計算「最多值得花多久優化」；滑鼠提示文字提醒查表的時間也算成本 | https://xkcd.com/1205/ | ✅ |
| 本課速查表是自己算的 2 年版本（每次省 × 次數 × 2 年），沒有轉貼原圖 | 本書計算 | ✅ |
| `Get-ChildItem -File`、`LastWriteTime` 篩選舊檔案 | https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.management/get-childitem | 🟡 官方文件，未逐字核對 |
| `find -maxdepth 1 -type f -mtime +30` 在 macOS（BSD find）可用 | https://man.freebsd.org/cgi/man.cgi?query=find&sektion=1 | 🟡 以 FreeBSD 手冊代替 macOS man page |
| 平台按執行次數或步驟計費（只寫概念，價格交給 5-1） | 5-1 | 🟡 概念敘述，不含數字 |

## 數字核對（node 計算）

- 0-2 knobs 預設（省 5 分、每週 5 次、2 年、建置 6、維護 3）：省 43.3 小時、成本 12、淨省 31.3、第 17 週回本；維護 ≥ 19 小時/年即虧本。
- 0-2 週報：20 分 × 52 = 17.3 小時/年；3 年淨省 52 − 14 = 38。半自動：15 分、建置 1.5、維護 0.5 → 3 年淨省 36；回本約第 7 週，全自動約第 28 週。
- 0-2 思考題：A 淨省約 22.5 小時、B 約 23.3 小時（2 年）。

## 新元件（加在 src/f-widgets.js 與 src/b-widgets.css 最後）

| 元件 | 用法 | 說明 |
|---|---|---|
| `m0trigger` | `{ type: 'widget', name: 'm0trigger', props: { events: [{ when, kind: 'time'\|'event'\|'manual', trigger, action, result, note }] } }` | 逐次播放觸發：資料點從觸發器移到動作再到結果，下方累積結果紀錄。用共用的 `makeStepper`（上一步、播放／暫停、下一步、重設、方向鍵）；reduced-motion 時不自動播放、不跑動畫 |
| `m0picker` | `{ type: 'widget', name: 'm0picker' }` | 選頻率、資料位置、是否要讀懂文字、是否寫程式，輸出建議路線與理由；規則在 `m0Route()`。沒有標準答案 |

---

# 模組 1 查證筆記（查證日 2026-11-26）

| 主張 | 出處 | 狀態 |
|---|---|---|
| 所有範圍都 Undefined 時，Windows 用戶端實際是 Restricted、Windows Server 是 RemoteSigned；非 Windows 固定 Unrestricted 不能改 | about_Execution_Policies（7.6，ms.date 2026-08-31） | ✅ |
| 執行原則不是安全邊界；RemoteSigned 擋網路下載且未簽章的腳本，可用 `Unblock-File` 解除 | 同上 | ✅ |
| `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` 不需系統管理員；LocalMachine 才需要 | 同上 | ✅ |
| PowerShell 不從目前資料夾執行腳本（安全設計），要寫 `.\` | about_Scripts | ✅ |
| `Set-ExecutionPolicy` 會先問一次是否確定 | — | 🟡 依經驗，未在文件逐字核對 |
| 繁中錯誤訊息「因為這個系統上已停用指令碼執行，所以無法載入…」 | 《終端機指令》課程同一句 | 🟡 |
| macOS 自 10.15 Catalina 預設 zsh，`/bin/bash` 仍可用 | Apple 支援 102360 | ✅ |
| Google Shell Style Guide：超過 100 行就改用結構化語言 | google.github.io/styleguide/shellguide.html | ✅ |
| Windows 官方推薦 Python install manager；winget ID 9NQ7512CXL7T；`py install --configure -y`；.exe 安裝程式 3.14 起淘汰、3.16 起不再提供 | docs.python.org/3/using/windows.html | ✅ |
| Python 3.15.0 於 2026-10-09 發佈，之後有 3.15.2 | python.org/downloads/release/python-3150/ | ✅ |
| PEP 686：3.15 起 UTF-8 模式為預設，影響 `open()` 預設編碼 | peps.python.org/pep-0686 與 3.15.0 發佈頁 | ✅ |
| macOS `/usr/bin/python3` 屬於 Apple 開發者工具，版本通常較舊 | docs.python.org/3/using/mac.html | ✅ |
| `brew install python` 可用（Homebrew 的 python 別名） | — | 🟡 未查證官方頁面 |
| `subprocess.run` 是建議用法；`check=True` 丟 `CalledProcessError`；`shell=True` 有注入風險 | docs.python.org/3/library/subprocess.html | ✅ |
| Windows PowerShell 5.1：`>`、`Out-File` 寫 UTF-16LE；`Set-Content` 寫 ANSI；沒有 BOM 的腳本以 ANSI 讀；PowerShell 7 預設 utf8NoBOM | about_Character_Encoding | ✅ |
| `Join-Path` 的 AdditionalChildPath 自 PowerShell 6.0 起 | Join-Path 文件 | ✅ |
| `.gitattributes` 的 `text=auto`、`eol=lf/crlf` 優先於 `core.autocrlf`；`git add --renormalize .` | git-scm.com/docs/gitattributes | ✅ |
| 「中」UTF-8 = E4 B8 AD、Big5 = A4 A4 | 編碼常識 | 🟡 未附來源 |
| bash 未符合的 glob 保留字面；zsh 預設報 `no matches found` | Bash 手冊／zsh 預設 NOMATCH | 🟡 未逐字核對 |
| `date -r 檔案` 在 macOS 與 GNU 都能取修改時間；`mv -n` 不覆蓋 | — | 🟡 未查證，未實機執行 |

## 實際執行（暫存目錄，2026-11-26）

- `rename-photos.sh`：Windows 的 Git Bash（GNU date／mv）預演、--apply、重跑皆正確，空白檔名正確；**未在 macOS（BSD date）實機跑**。
- `rename-photos.ps1`（UTF-8 with BOM）：Windows PowerShell 5.1 預演與 -Apply 正確，含 `[1]` 的檔名正確；這台沒有 PowerShell 7，未測。
- `organize.py`、`hello.sh`：Python 3.14 與 Git Bash 執行正確；未用 Python 3.15 實測。
- term 元件裡的輸出（`--help` 排版、繁中錯誤訊息）是示意，未逐字比對。

## 新元件（加在 src/f-widgets.js 與 src/b-widgets.css 最後）

| 元件 | 用法 | 說明 |
|---|---|---|
| `m1loop` | `{ type: 'widget', name: 'm1loop', props: { files: [{ name, date }] } }` | 迴圈一圈處理一個檔案：清單高亮目前檔案、顯示變數與條件結果、輸出區；可切換預演／真的改名。用 `makeStepper`，可鍵盤操作，reduced-motion 時不自動播放 |
| `m1bytes` | `{ type: 'widget', name: 'm1bytes', props: { sample } }` | 可編輯文字，切換 LF／CRLF 與 BOM，顯示 UTF-8 位元組，並列出 bash、PowerShell 5.1／7、Python 3.15 的讀取結果；「用 Big5 讀」用瀏覽器的 `TextDecoder('big5')` 真的解碼 |

---

# 模組 2 查證筆記（查證日期 2026-11-26）

## 事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| cron 5 欄：分 0–59、時 0–23、日 1–31、月 1–12、星期 0–7（0 與 7 都是週日） | https://man7.org/linux/man-pages/man5/crontab.5.html | ✅ |
| 日與星期兩欄都有限制時，任一欄符合就執行 | 同上 | ✅ |
| `/n` 間隔只在該欄內計算 | 同上 | ✅ |
| `New-ScheduledTaskTrigger` 有 Once、Daily、Weekly（`-DaysOfWeek`）、`-AtStartup`、`-AtLogOn -User` | https://learn.microsoft.com/en-us/powershell/module/scheduledtasks/new-scheduledtasktrigger | ✅ |
| 一個任務可以有多個觸發器，任一個發生就啟動 | 同上 | ✅ |
| `New-ScheduledTaskSettingsSet` 有 `-StartWhenAvailable`、`-WakeToRun`、`-ExecutionTimeLimit`、`-MultipleInstances IgnoreNew/Queue/Parallel` | https://learn.microsoft.com/en-us/powershell/module/scheduledtasks/new-scheduledtasksettingsset | ✅ |
| 不設 ExecutionTimeLimit 時預設 3 天 | 同上（Example 6 說明） | ✅ |
| `ExecutionTimeLimit ([TimeSpan]::Zero)` 代表不限時間 | 本機 Windows PowerShell 5.1 實測物件值為 `PT0S`；「PT0S = 不限」依工作排程器慣例 | 🟡 |
| 用目前帳號註冊的任務預設只在登入時執行 | 未在本課寫出 | — |
| cron 在睡眠或關機時不執行，不補跑 | https://developer.apple.com/library/archive/documentation/MacOSX/Conceptual/BPSystemStartup/Chapters/ScheduledJobs.html | ✅ |
| launchd `StartCalendarInterval`：睡眠時錯過，醒來後執行；多次錯過合併成一次；關機時錯過不補 | 同上＋ https://keith.github.io/xcode-man-pages/launchd.plist.5.html | ✅ |
| Apple：cron 仍支援但不推薦，建議用 launchd | Apple Scheduling Timed Jobs | ✅ |
| 工作排程器預設設定在睡眠時錯過不補跑 | 依 StartWhenAvailable 的說明反推（不勾就不補） | 🟡 |
| `launchctl bootstrap`／`bootout`／`kickstart`／`print`，`gui/<uid>` 網域；`load`／`unload` 列為 legacy | https://keith.github.io/xcode-man-pages/launchctl.1.html | ✅ |
| `WatchPaths`「highly discouraged」「highly race-prone」；`StartInterval` 每 N 秒；`RunAtLoad` | launchd.plist(5) | ✅ |
| launchd 的 PATH 不含 Homebrew 路徑、不讀 `~/.zshrc` | 常見知識，未找到官方原文 | 🟡 |
| macOS 隱私權限可能擋下排程腳本讀寫文件資料夾 | 未查證，課文用 unverified 區塊 | 未查證 |
| FileSystemWatcher：緩衝區溢位會遺失事件；一次搬移會產生多個事件；Error 事件；網路路徑緩衝區上限 64 KB | https://learn.microsoft.com/en-us/dotnet/api/system.io.filesystemwatcher | ✅ |
| macOS 26 捷徑自動化觸發器含 Folder、File、External Drive、Wi-Fi 等 | https://support.apple.com/en-us/125148 | ✅ |
| 工作排程器 GUI「發生事件時」觸發器的中文名稱 | 未查證 | 🟡 |
| GitHub Actions schedule：預設 UTC；可加 `timezone`（IANA）；最短 5 分鐘；高負載延遲、整點是高峰；只跑預設分支最新 commit；公開 repo 60 天無活動自動停用 | https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule 、workflow-syntax | ✅ |
| timezone 支援於 2026-03-19 changelog 公告 | https://github.blog/changelog/2026-03-19-github-actions-late-march-2026-updates/ | ✅ |
| 有 DST 時區：春天跳過的時間延到下一個有效時間（02:30 → 03:00）；秋天重複時段文件未說明 | workflow-syntax | ✅ |
| 公開 repo 標準 runner 免費；GitHub Free 每月含 12 美元運算用量 | https://docs.github.com/en/billing/concepts/product-billing/github-actions | ✅（2027-02 再查） |
| `actions/checkout@v6` 為目前主版本 | GitHub 搜尋結果（v6.0.1，2025-12） | 🟡 |

## 程式碼驗證

- `register-daily-report.ps1`、`register-watch-inbox.ps1`：Windows PowerShell 5.1 建立 Action／Trigger／Settings 物件成功（未實際 `Register-ScheduledTask`，避免改動系統）。
- `watch-inbox.ps1`：改成暫存目錄、跑 8 秒，建立 a.pdf＋note.txt＋再寫一次 a.pdf → 只對 a.pdf 顯示一次 `WhatIf` 搬移，txt 被略過。
- plist、`sort-inbox.sh`、`launchctl` 指令：沒有 macOS 環境，未實測。
- GitHub Actions YAML：未實際推上 GitHub 執行。
- `m2cron` 的下次執行時間：用 node 對 5 個運算式驗算（2026-11-26 是週四）。

## 互動元件（加在 src/f-widgets.js 最後、樣式在 src/b-widgets.css 最後）

| 元件 | props | 用在 |
|---|---|---|
| `m2cron` | `{ presets: [{ expr, label }], start: 'YYYY-MM-DDTHH:MM', count, tz?: 'utc' }`；`tz: 'utc'` 時多一欄台北時間 | 2-1、2-3 |
| `m2timeline` | `{ hourStep, interval, bands: [{ from, to, kind: 'sleep'/'off', text }], lanes: [{ name, sub, events: [{ h, kind: 'run'/'late'/'skip', text }] }], notes: [{ h, text }] }`，72 小時時間軸，用共用的 makeStepper（可暫停、方向鍵、reduced-motion 不自動播） | 2-1 |
| `m2watch` | `{ quietMs, burstLimit, scenarios: [{ label, events: [{ t, type, name, to? }] }] }`；勾選去抖動、小緩衝區、補掃；有暫停／重播；reduced-motion 一次全部顯示 | 2-2 |

---

# 模組 3 查證筆記（查證日期 2026-11-26）

## 事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| robocopy `/E` 含空資料夾、`/PURGE` 刪除目的地多出的、`/MIR` = `/E` + `/PURGE`、`/L` 只列出不複製不刪除、`/R` 預設 100 萬次、`/W` 預設 30 秒、`/LOG+` 附加、`/FFT` FAT 時間精度 | https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/robocopy | ✅ |
| robocopy 結束代碼 0–7 非失敗、8 以上有失敗 | 同上 | ✅ |
| rsync 預設「快速檢查」：大小或修改時間不同才傳；`-c` 用檢查碼 | https://download.samba.org/pub/rsync/rsync.1 | ✅（常見文件內容，未重新抓取全文） |
| macOS 15 Sequoia 起內建 rsync 改為 openrsync；`-n` 支援；15.4 早期 `--log-file` 等長選項不支援 | openrsync(1) man page、heise、Apple Developer Forums | 🟡（官方只有 man page，相容性細節為第三方） |
| `Export-Csv`（PS 7.6）預設 `utf8NoBOM`，可用 `utf8BOM`；PS 6.0 起預設不加 `#TYPE` | https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.utility/export-csv | ✅ |
| Windows PowerShell 5.1 的 `-Encoding UTF8` 會加 BOM | 本機 5.1 實測 summary.csv 開頭 EF BB BF | ✅ |
| `ConvertTo-Json` 預設 Depth 2、上限 100、7.1 起超過會警告 | https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.utility/convertto-json | ✅ |
| Windows PowerShell 5.1 `ConvertFrom-Json` 把陣列當成單一物件送進管線 | 常見行為；本機測試加 `ForEach-Object { $_ }` 後結果正確 | 🟡 |
| RFC 4180 類別為 Informational | https://www.rfc-editor.org/rfc/rfc4180 | ✅ |
| Excel 雙擊 CSV：有 BOM 當 UTF-8，沒有就用系統編碼 | 常見行為，未找到 Microsoft 原文 | 🟡 |
| jq 最新版 1.8.x（1.8.0：2025-06、1.8.1：2025-07，首頁列有 1.8.2） | jqlang.org、GitHub releases（搜尋結果） | 🟡（課文未寫版本號） |
| ImportExcel 不需要安裝 Excel、最新 7.8.10（2024-10-21） | https://www.powershellgallery.com/packages/ImportExcel | ✅ |
| `Export-Excel` 的 `-TableName`、`-AutoSize`、`-FreezeTopRow`、`-ClearSheet` 參數 | 依模組說明記憶，未逐一查證 | 🟡 |
| openpyxl 目前文件版本 3.1.3；寫入公式不計算、`data_only=True` 讀未經 Excel 存檔的公式格為空 | https://openpyxl.readthedocs.io/en/stable/ | 🟡（版本 ✅；公式行為為常見知識） |
| Chrome `--headless`；舊 headless 自 132 起獨立為 chrome-headless-shell | https://developer.chrome.com/docs/chromium/headless | ✅ |
| `--print-to-pdf`、`--no-pdf-header-footer` | 本機 Chrome 實測產生 18 KB PDF | ✅（實測） |
| `Send-MailMessage` 已過時、不保證安全連線、無內建替代；Exchange Online 建議 `Send-MgUserMail` | https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.utility/send-mailmessage | ✅ |
| Google 應用程式密碼：16 位數、需兩步驟驗證、不建議使用 | https://support.google.com/accounts/answer/185833 | ✅ |
| Gmail SMTP：`smtp.gmail.com` 465 SSL | 常見設定，未查官方頁 | 🟡 |

## 程式碼驗證（Windows PowerShell 5.1、Python 3.14，全部在暫存目錄）

- `rename-photos.ps1`：預覽顯示 2 筆改名、`Report Final.PDF` 與 `report-final.pdf` 撞名被擋下 1 筆；`-Apply` 實際改名；重跑 0 筆（冪等）。第一版沒有 `$planned`，預覽抓不到撞名，已修正。
- `sort-by-extension.ps1`：預覽 3 筆，無副檔名進 `other`。
- `backup-documents.ps1`：`/L` 預覽後實際複製 2 個檔案含子資料夾，日誌 23 行。
- `summarize-sales.ps1`：分組加總正確（業務 1500.5、研發 800），輸出帶 BOM。
- JSON 範例（PowerShell）：輸出 A01、A03 兩筆。
- `summarize_sales.py`、`send_report.py`（`DRY_RUN` 預設 1 只預覽）：通過。
- 未實測：zsh 腳本（沒有 macOS／zsh）、`jq`（本機沒安裝）、`make_report.py`（未安裝 openpyxl）、`make-report.ps1`（未安裝 ImportExcel）、實際寄信。

## 互動元件（加在 src/f-widgets.js 最後、樣式在 src/b-widgets.css 最後）

| 元件 | props | 用在 |
|---|---|---|
| `m3rename` | `{ files: [{ name, date }] }`；勾選規則看預覽與撞名（不分大小寫比對） | 3-1 |
| `m3sync` | `{ src: [{ name, ver }], dst: [{ name, ver }] }`；只複製／鏡像、預覽開關，4 步 stepper | 3-1 |
| `m3csv` | `{ samples: [{ label, text }] }`；可編輯 textarea、分隔符號、標題列；照規則解析 vs `split` 對照與 JSON 輸出 | 3-2 |

另外使用既有的 `pipeflow`（3-2 jq 管線）與 `knobs`（3-3 回本試算；預設值算出：每月淨省 100 分鐘、3.6 個月回本、第一年淨省 14 小時，已用 node 驗算）。

---

# 模組 4 查證筆記（網路：API、Webhook、網頁）

查證日：2026-11-26。狀態：✅ 官方確認／🟡 摘要、間接或第三方／未查證。

## 事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| GitHub REST API 不帶金鑰每 IP 每小時 60 次；個人金鑰每小時 5,000 次 | https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api | ✅ |
| 額度用完回 403 或 429；標頭 `x-ratelimit-remaining`、`x-ratelimit-reset`（UTC epoch 秒）；有 `retry-after` 就照等；繼續送可能被封鎖 | 同上 | ✅ |
| `Invoke-RestMethod` 的 `-SkipHttpErrorCheck` 從 PowerShell 7 起；`-StatusCodeVariable` 在 7.x 參數表中 | https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.utility/invoke-restmethod | ✅（`-StatusCodeVariable` 起始版本 🟡） |
| Windows PowerShell 5.1 的 `curl` 是 `Invoke-WebRequest` 別名；Windows 10 起內建 `curl.exe` | 一般知識，未另抓官方頁 | 🟡 |
| 狀態碼分類定義於 RFC 9110；429 與 Retry-After 見 RFC 6585 | https://www.rfc-editor.org/rfc/rfc9110、https://www.rfc-editor.org/rfc/rfc6585 | ✅ |
| GitHub Webhook 簽章：`X-Hub-Signature-256`，HMAC-SHA256、hex、前綴 `sha256=`；要用固定時間比較，不可用 `==` | https://docs.github.com/en/webhooks/using-webhooks/validating-webhook-deliveries | ✅ |
| 接收端需在 10 秒內回 2xx，否則視為失敗；`X-GitHub-Delivery` 重送時不變；文件沒說會自動重送失敗投遞 | https://docs.github.com/en/webhooks/using-webhooks/best-practices-for-using-webhooks | ✅ |
| RFC 9309：robots.txt 規則不是存取授權；群組以 product token 不分大小寫比對，沒有就用 `*`；最長相符優先、同長 Allow 優先；`/robots.txt` 永遠可讀 | https://www.rfc-editor.org/rfc/rfc9309 | ✅（「不是存取授權」✅；比對細節依 RFC 內文，未逐句再抓 🟡） |
| `Crawl-delay` 不在 RFC 9309 定義的規則內 | 同上 | 🟡 |
| 台灣個資法 114 年 11 月 11 日修正公布；第 1-1 條主管機關為個人資料保護委員會；部分條文施行日由行政院定，頁面顯示未定 | https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=I0050021 | ✅ |
| Playwright：`npm i -D playwright`、`npx playwright install chromium`；預設無頭 | https://playwright.dev/docs/library | ✅ |
| books.toscrape.com 為練習抓取用的示範站 | 網站本身 | 🟡 |

## 實際執行過的範例（2026-11-26，Windows 11）

| 範例 | 結果 |
|---|---|
| `stars.ps1`（Windows PowerShell 5.1，存成 UTF-8 with BOM） | 第一段印出 `n8n-io/n8n：212200 顆星`；未設 `GITHUB_TOKEN` 時第二段 401（已寫進課文） |
| `check-status.sh`（Git Bash） | 印出「網址或名稱打錯：404」，exit 1 |
| `webhook-server.mjs` ＋ PowerShell 5.1 送件 ＋ bash 送件 | 正確簽章 202、同編號重送 202 但不重複處理、錯誤密語 401 |
| `polite-fetch.sh` | 3 頁皆 200（修正了最後一行沒換行讀不到的問題） |
| `titles.mjs`（用系統 Chrome 代替下載的 Chromium） | 印出前 5 本書名、存出截圖 |
| 未執行 | `stars.sh`、`check-status.ps1`、`polite-fetch.ps1`（本機沒有 jq 與 PowerShell 7） |

## 互動元件（加在 `src/f-widgets.js` 最後、樣式在 `src/b-widgets.css` 最後）

| 元件 | 用途 | props |
|---|---|---|
| `m4http` | 一次 HTTP 請求與回應的來回動畫（5 步，可暫停、上一步、下一步、重設；reduced-motion 時不自動播放、不移動） | `{ scenarios: [{ label, method, status, req, res, server, handle }] }` |
| `m4push` | 輪詢 vs Webhook 的 60 分鐘時間軸；拉桿改輪詢間隔，播放時間往前走（reduced-motion 時直接顯示結果） | `{ events: [分鐘], duration, interval }` |
| `m4robots` | robots.txt 規則比對器（可編輯內容、爬蟲名稱、路徑） | `{ robots, ua, paths: [] }` |

## 下次重新查證

2027-02-26：GitHub 額度數字、個資法施行日。

---

# 模組 5 查證筆記（無程式碼平台）

查證日：2026-11-26。狀態：✅ 官方確認／🟡 摘要、間接或第三方／未查證。價格寫在 `src/m5.html` 的資料常數（`M5_ZAPIER_PRO`、`M5_MAKE_*`、`M5_N8N`、`M5_PA_*`）。

## 平台方案與計費

| 主張 | 出處 | 狀態 |
|---|---|---|
| Zapier 免費 100 task／月、輪詢 15 分鐘；Pro 2 分、Team 1 分 | https://zapier.com/pricing | ✅ |
| Zapier Pro 級距（年繳／月繳每月美元）：750＝19.99／29.99、1,500＝39／58.50、2,000＝49／73.50、5,000＝89、10,000＝129、20,000＝189、50,000＝289、100,000＝489 …… 2,000,000＝3,389 | 同上 | ✅ |
| Zapier task：成功完成的動作才算；觸發、輪詢、Formatter、Paths、Filter 等內建工具不算；AI 步驟依模型計 | 同上 | ✅ |
| Zapier 超量計費：年繳 1.25 倍、月繳 2.5 倍基本單價；用到訂閱量 3 倍時暫停；Agents 另以「活動」計 | 同上 | ✅ |
| Make 免費 1,000 credits／月；大多數模組動作 1 credit，含從 App 或 Webhook 讀資料；Router 與錯誤處理模組不算 | https://www.make.com/en/help/general/pricing-parameters | ✅ |
| Make Core 10,000 credits：年繳約 $9、月繳約 $10.59；Pro $16、Teams $29（年繳） | https://www.jetadmin.io/blog/make-pricing/（2026-09-26） | 🟡 第三方；官網價格由程式載入，抓不到文字 |
| Make 免費 15 分鐘、付費 1 分鐘的最短排程間隔 | 第三方與搜尋摘要 | 🟡 |
| Make 單位以前叫 operations，現在叫 credits | 官方說明頁使用 credits；舊名為一般知識 | 🟡 |
| n8n 雲端 Starter €20（2.5k 執行）、Pro €50（10k）、Business €667（40k、僅自架），皆年繳；年繳省 17% | https://n8n.io/pricing/ | ✅ |
| n8n 月繳 Starter 約 €24、Pro 約 €60 | 第三方 | 🟡（課文已標註） |
| n8n execution＝整條工作流跑一次，不論步驟數 | https://n8n.io/pricing/ | ✅ |
| Sustainable Use License：只限內部業務、非商業或個人用途；散布只能免費且非商業 | https://github.com/n8n-io/n8n/blob/master/LICENSE.md | ✅ |
| Power Automate Premium $15／人／月、Process $150／bot／月、Hosted Process $215（皆年繳） | https://www.microsoft.com/en-us/power-platform/products/power-automate/pricing | ✅ |
| Power Platform 請求：Premium 每人 24 小時 40k；Process 250k；Free 與 Office 365 每人 6k；過渡期以每條流程計，2027 年 4 月起分階段改為每人；條件、變數等內建動作也計；桌面流程不消耗 | https://learn.microsoft.com/en-us/power-platform/admin/api-request-limits-allocations（2026-11-10 更新） | ✅ |
| 部分 Microsoft 365 方案內含雲端流程（只限標準連接器） | 上一列的 Office 365 額度 ＋ 一般知識 | 🟡 |

## n8n（5-2）

| 主張 | 出處 | 狀態 |
|---|---|---|
| Docker 指令（`n8n_data` 磁碟區、5678、`GENERIC_TIMEZONE`、`TZ`、`N8N_ENFORCE_SETTINGS_FILE_PERMISSIONS`、映像 `n8nio/n8n`）；文件標為較舊寫法、建議 Compose | https://docs.n8n.io/hosting/installation/docker/ | ✅ |
| Node.js 20.19 到 24.x；`npx n8n` | https://docs.n8n.io/hosting/installation/npm/ | ✅ |
| Test URL 在 Listen for Test Event 時有效；Production URL 在發布（publish）後註冊、看 Executions；Respond 選項含 When Last Node Finishes；請求放在 `{ body, headers, params, query }` | https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.webhook/ | ✅ |
| Test URL 的路徑長得像 `/webhook-test/<path>` | 一般知識，文件頁未寫出 | 🟡（課文寫「通常」） |
| Split Out 的參數 Field to Split Out | https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.splitout/ | ✅ |
| Filter 的 String 比較有 matches regex | https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.filter/ | ✅ |
| Code 節點兩種模式：Run Once for All Items（預設）、Run Once for Each Item；`$input.all()` 回傳輸入項目陣列；項目結構 `{ json }`，Code 節點會自動補 json | Code node、Current node input、Data structure 三頁 | ✅ |

## 捷徑與 RPA（5-3）

| 主張 | 出處 | 狀態 |
|---|---|---|
| macOS 26 的捷徑支援個人自動化：時間、鬧鐘、特定寄件者郵件與訊息、資料夾與檔案變動、外接磁碟、Wi-Fi、藍牙、顯示器、App、電量、充電、專注模式等 | https://support.apple.com/125148 | ✅ |
| Use Model 動作可用 Apple Intelligence 模型或 ChatGPT；說明頁列出的語言含簡體中文、未列繁體中文 | 同上 | ✅（以查證日頁面為準） |
| iPhone 個人自動化觸發清單；部分可設定不詢問就執行、鎖定時也允許 | https://support.apple.com/guide/shortcuts/create-a-new-personal-automation-apdfbdbd7123/ios | ✅ |
| `shortcuts run <名稱> --input-path`；成功 0、失敗 1；捷徑要求輸入時命令列會停住 | https://support.apple.com/guide/shortcuts-mac/apd455c82f02/mac | ✅ |
| Power Automate for desktop：Windows 10／11 Home 可建立、本機執行、看紀錄，不能從雲端觸發；ARM 不支援；可從 Microsoft Store 安裝；Microsoft 帳戶版沒有雲端連接、分享、集中管理；無人值守需付費附加 | https://learn.microsoft.com/en-us/power-automate/desktop-flows/requirements | ✅ |
| Windows 11 內建 Power Automate | Windows IT Pro Blog（搜尋摘要） | 🟡 |
| Mac 資料夾自動化的操作步驟文字（「新增」事件、資料夾變更摘要） | 第三方教學 | 🟡（課文已註明介面可能不同） |

## 實際執行過的範例

| 範例 | 結果 |
|---|---|
| Code 節點程式（用假的 `$input` 在 Node.js 執行）＋ Filter 規則 | Code 輸出 Amy、Ben、Cara；Filter 留下 amy@a.tw、cara@b.tw，和 pipeflow 的內容一致 |
| 未執行 | Docker 啟動 n8n、curl 送到 n8n、`shortcuts` 指令（本機是 Windows）、PowerShell 查版本的兩行 |

## 互動元件

| 元件 | 用途 | props |
|---|---|---|
| `m5flow` | 資料一筆筆流過節點的逐步動畫，下方計數器照四家簡化規則累加計費單位（可暫停、上一步、下一步、重設；reduced-motion 時不自動播放、無進場動畫） | `{ items: [標籤], nodes: [{ name, kind: 'trigger'\|'filter'\|'action', pass: [通過的索引], note }] }` |
| 簡化計費規則 | Zapier：每筆觸發各跑一次，動作每筆 1 task；Make：觸發 1、之後每模組每筆 1；n8n：一次執行 1；Power Automate：觸發每筆 1、條件與動作每筆 1 | 寫在 `f-widgets.js` 的 `m5FlowCount` 註解 |

## 下次重新查證

2027-02-26：四家價格與級距（Make 價格務必改用官網）、Power Automate 過渡期、Apple Intelligence 語言。

---

# 模組 6 查證筆記（查證日期 2026-11-26）

| 主張 | 出處 | 狀態 |
|---|---|---|
| Haiku 5.5 $0.10／$0.50 每百萬 token（提示 ≤ 10 萬）；超過 10 萬改 $0.50／$2.50 | https://platform.claude.com/docs/en/about-claude/pricing | ✅ |
| Sonnet 5.5 $2／$10；Opus 5.5 $4／$20 | 同上 | ✅ |
| Batch API 輸入輸出都五折 | 同上 | ✅ |
| 結構化輸出：`output_config.format` `{type: json_schema, schema}`，受限解碼保證合法 JSON 與必填欄位 | https://platform.claude.com/docs/en/build-with-claude/structured-outputs | ✅ |
| 不支援 minimum／maxLength／oneOf／遞迴；送出回 400 | 同上 | ✅ |
| Sonnet 5.5、Haiku 5.5 支援結構化輸出 | 同上 | ✅ |
| `stop_reason` 為 refusal 或 max_tokens 時格式不保證 | structured-outputs 頁後段未讀完；依 claude-api skill 與一般 API 行為 | 🟡 |
| Haiku 5.5 預設 effort medium；`output_config.effort` 可設 low | claude-api skill（2026-11-03 快取） | 🟡 |
| `claude -p`、`--output-format text/json/stream-json`、`--json-schema` 結果在 `structured_output` | https://code.claude.com/docs/en/headless | ✅ |
| json 輸出含 `total_cost_usd`（用戶端估計） | 同上 | ✅ |
| `--permission-mode dontAsk/acceptEdits/auto`；`--allowedTools` 規則語法 | 同上 | ✅ |
| `--bare` 略過 hooks、skills、MCP、CLAUDE.md；用 `--settings` 傳的 hook 也不跑 | 同上 | ✅ |
| 沒加 `--bare` 時 `-p` 會跑專案 hooks 且無信任對話框 | 同上 | ✅ |
| v2.1.302 起 `-p` 預設 Manual 模式 | 同上 | ✅ |
| `--max-turns`、`--max-budget-usd` 存在 | headless 頁、github-actions 頁 | ✅ |
| hook 事件名稱、exit 2 可擋的事件、`permissionDecision` allow/deny/ask、stdin 有 `tool_name`、`tool_input` | https://code.claude.com/docs/en/hooks | ✅ |
| stream-json 事件格式（m6loop 元件內容） | headless 頁只描述類型；元件內是簡化示意，已在畫面註明 | 🟡 |
| PowerShell 5.1 傳給外部程式的字串會吃掉雙引號 | 一般知識（about_Parsing、PSNativeCommandArgumentPassing）；未逐字查證 | 🟡 |
| `anthropics/claude-code-action@v1`、`anthropic_api_key`、`prompt`、`claude_args`、排程範例需要 `id-token: write` | https://code.claude.com/docs/en/github-actions | ✅ |
| GitHub 只從預設分支跑排程；公開 repo 60 天沒活動停用 | 同上 | ✅ |
| Action 步驟的 `env: GH_TOKEN` 會傳到 Claude 執行的 Bash | 未查證（GitHub Actions 一般行為推測） | 未查證 |
| GitHub Actions 排程最短 5 分鐘 | 未在本次查證，引用 2-3 | 🟡 |
| 雲端排程最短 1 小時、桌面 1 分鐘（Claude 設定）／1 小時（表單）、/loop 1 分鐘 | https://code.claude.com/docs/en/scheduled-tasks | ✅ |
| /loop 週期任務 30 天到期；v2.1.330 前為 7 天 | 同上 | ✅ |

## 新元件（加在 src/f-widgets.js 最後、樣式在 src/b-widgets.css 最後）

| 元件 | 用法 | 用在 |
|---|---|---|
| `m6loop` | `props: { nodes: [4 個節點名稱], steps: [{ node: 0–3, line: '事件 JSON', note }] }`；逐步播放代理迴圈，可暫停、鍵盤左右鍵、reduced-motion 時不自動播放 | 6-2 |
| `m6hookgate` | `props: { calls: [{ label, call, gates: [{ name, result, verdict: 'pass'｜'stop'｜'ask'｜'skip' }], outcome }] }`；點選工具呼叫，看經過哪些關卡（靜態） | 6-2 |

## 術語

defineTerms：LLM、token（模組 6 新增，其他模組沒有定義）、結構化輸出、無頭模式、hook、人工確認點。

---

# 模組 7 查證筆記（查證日期 2026-11-26）

| 主張 | 出處 | 狀態 |
|---|---|---|
| Stripe `Idempotency-Key`；鍵 24 小時後可被清除；參數不同會報錯；建議用 V4 UUID | https://docs.stripe.com/api/idempotent_requests | ✅ |
| `os.replace` 在同一檔案系統內是原子替換 | https://docs.python.org/3/library/os.html#os.replace（依既有知識，本次未重新開啟） | 🟡 |
| GNU coreutils 新版 `cp -n` 回傳值行為改變 | 一般知識（coreutils 9.2 NEWS），未重新查證 | 🟡 |
| Claude API：429 rate_limit_error、529 overloaded_error、500 依 `x-should-retry`；花費上限 429 沒有 retry-after | https://platform.claude.com/docs/en/api/errors | ✅ |
| SDK 預設重試：連線錯誤、逾時、408、409、429、≥500；照 retry-after，否則 0.5–8 秒指數退避；預設 2 次 | 同上＋claude-api skill | ✅ |
| PowerShell `-MaximumRetryCount`：400–599 與 304 都重試；`-RetryIntervalSec` 固定間隔；429 有 Retry-After 時照它 | https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.utility/invoke-restmethod | ✅ |
| 上述兩個參數 PowerShell 5.1 沒有 | 只查了 7.6 文件 | 🟡 |
| 全抖動公式 `random(0, min(cap, base×2^n))` 與 AWS 模擬結論 | AWS Architecture Blog（本次抓取失敗，依既有知識） | 🟡 |
| 三層各重試 3 次 → 64 倍請求 | 算術 | ✅ |
| Healthchecks.io：period、grace、狀態 new/up/late/down/paused | https://healthchecks.io/docs/ | ✅ |
| `/start`、`/fail`、`/<exit-status>`（0 成功、其他失敗）、`/log` | https://healthchecks.io/docs/http_api/ | ✅ |
| Hobbyist 免費方案 20 個 checks、每個 100 筆紀錄 | https://healthchecks.io/pricing/ | ✅ |
| Healthchecks.io 開放原始碼、可自架 | 既有知識，未重新查證 | 🟡 |

## 新元件（加在 src/f-widgets.js 最後、樣式在 src/b-widgets.css 最後）

| 元件 | 用法 | 用在 |
|---|---|---|
| `m7idem` | `props: { orders: [{ id, amount }] }`；切換「直接附加／依編號覆寫」，按「跑一次」「跑到第 2 筆就當掉」，看帳本是否重複 | 7-1 |
| `m7retry` | `props: { clients }`；拉桿調 base、cap、次數，切換抖動，逐步播放每個排程的重試時間點（用固定種子的亂數，結果可重現） | 7-2 |
| `m7heartbeat` | `props: { hours, grace, stops: [null 或停掉的小時] }`；逐小時播放心跳與監控狀態（正常、遲到、當機＋警報） | 7-3 |

動畫元件都用 `makeStepper`：可暫停、重設、鍵盤左右鍵，reduced-motion 時不自動播放。

## 術語

defineTerms：冪等、重試、指數退避、抖動（模組 7 新增）、日誌、心跳監控。

---

# 模組 8 筆記（查證日 2026-11-26）

## 查證過的事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| SecretManagement／SecretStore 已「功能完成」、不再開發、repo 封存，只修安全與重大錯誤；最新 1.1.2／1.0.6 | https://learn.microsoft.com/en-us/powershell/utility-modules/secretmanagement/get-started/using-secretstore | ✅ |
| 安裝、`Register-SecretVault ... -DefaultVault`、`Get-Secret -AsPlainText` 指令寫法 | 同上 | ✅ |
| `Set-Secret` 不給值會提示 SecureStringSecret 且不顯示輸入 | https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.secretmanagement/set-secret | ✅ |
| 無人值守：`Interaction None`＋密碼以 DPAPI 存檔（`Export-Clixml`）＋`Unlock-SecretStore`；僅 Windows | https://learn.microsoft.com/en-us/powershell/utility-modules/secretmanagement/how-to/using-secrets-in-automation | ✅ |
| `cmdkey /generic`、`/user`、不給 `/pass` 會提示；存後不顯示密碼 | https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/cmdkey | ✅ |
| 讀 Windows 認證管理員要靠社群擴充 SecretManagement.JustinGrote.CredMan（非微軟官方） | https://www.powershellgallery.com/packages/SecretManagement.JustinGrote.CredMan | 🟡 僅 Gallery 頁與搜尋摘要 |
| `security add-generic-password ... -w`（-w 放最後會提示）、`find-generic-password -s ... -w` 只印密碼 | https://opensource.apple.com/source/Security/Security-57336.1.9/SecurityTool/security.1.auto.html | 🟡 Apple 手冊頁為舊版快照＋第三方文章 |
| macOS 鑰匙圈在未登入／鎖住時，排程讀不到 | — | 未查證（課文已標 ⚠️） |
| Node `--env-file` v20.6.0 加入，v22.21.0／v24.10.0 起非實驗；環境中已有的值優先 | https://nodejs.org/api/cli.html | ✅ |
| GitHub Actions：`${{ secrets.X }}`、`gh secret set`、未設定時為空字串、fork 觸發不傳 secrets、避免在指令列傳秘密 | https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets | ✅ |
| secrets 上限：repo 100、environment 100、org 1,000；每個 48 KB；命名規則 | https://docs.github.com/en/actions/reference/security/secrets | ✅ |
| `permissions:` 一寫上，未列出的權限變成 none（metadata 讀取除外） | https://docs.github.com/en/actions/automating-your-workflow-with-github-actions/authenticating-with-the-github_token | 🟡 搜尋摘要 |
| `actions/checkout@v6` 為目前主版本 | https://github.com/actions/checkout/releases | 🟡 只確認到 v6.0.1（2025-12） |
| push protection for users：公開 repo 預設開啟、只認已知格式 | https://docs.github.com/en/code-security/how-tos/secure-your-secrets/prevent-future-leaks/push-protection-for-users | ✅ |
| `SupportsShouldProcess`、`-WhatIf`、`ConfirmImpact='High'`、`-Confirm:$false`；腳本模組之間不繼承 `$WhatIfPreference` | https://learn.microsoft.com/en-us/powershell/scripting/learn/deep-dives/everything-about-shouldprocess | ✅ |
| robocopy `/L` 只列出；`/MIR` = `/E` + `/PURGE` | https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/robocopy | ✅ |
| robocopy 來源路徑不存在時報錯停下、來源是空資料夾時 `/MIR` 會清空目的地 | 由 `/PURGE` 定義推論 | 🟡 未實測 |
| `git clean -n`；`clean.requireForce` 預設 true | https://git-scm.com/docs/git-clean | ✅ |
| `rsync -n`／`--dry-run` | rsync 手冊 | 🟡 未重新開文件 |

## 程式碼實測（Windows 11，2026-11-26）

- `clean-downloads.sh`（Git Bash）：dry-run 列出 3 個、空天數 exit 1、非數字 exit 2、`--apply` 後備份 3 個並刪除。
- `clean-downloads.ps1`（Windows PowerShell 5.1，存成 UTF-8 BOM）：`-WhatIf` 印 What if、`-MaxFiles 1` 擲出例外、`-Days 0` 被 ValidateRange 擋下、`-Confirm:$false` 完成備份與刪除。

## 新增元件

- `Widgets.m8guard`（`src/f-widgets.js` 末尾）、樣式 `.m8g*`（`src/b-widgets.css` 末尾）。
- 用法：`{ type: 'widget', name: 'm8guard', props: { title, files: [{ name, days }], keepDays, limit, defaults: { bug, dry, limit, backup } } }`
- 行為：四個開關（bug、dry-run、數量上限、備份）組出 3–4 步；沿用 `stepperControls`／`makeStepper`（上一步、播放／暫停、下一步、重設、方向鍵）；reduced-motion 時停用自動播放並取消位移動畫。

## 下次重新查證

- 2027-02：SecretManagement 支援狀態、actions/checkout 主版本、GitHub secrets 上限。
