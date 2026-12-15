# 研究筆記：後端 API 實作（2026-12-12 查證）

各模組完整筆記與自寫元件用法在 `notes/`，這份是合併版。

---

# m0 筆記（0-1～0-3）

查證日期：2026-12-04。

## 查證過的事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| Node.js 26.x（Lithium）是 Active LTS：2026-10-28 起，2027-10-20 進 Maintenance，2029-04-30 EOL；24.x 已是 Maintenance LTS | https://github.com/nodejs/release | ✅ |
| 最新 LTS 是 v26.14.0（2026-11-30），附 npm 11.21.3 | https://nodejs.org/en/about/previous-releases、https://nodejs.org/dist/index.json | ✅ |
| 型別剝除：23.6／22.18 起預設啟用，24.3／22.18 起不再有實驗警告，25.2／24.12 起穩定；不讀 tsconfig；enum 等需轉換的語法會報錯；type-only import 要寫 `import type` | https://nodejs.org/api/typescript.html | ✅ |
| Hono 4.13.23、@hono/node-server 2.1.11（engines node >=20）、TypeScript 7.0.2、@types/node 26.6.11 | `npm view` 與安裝後的 package.json | ✅ |
| Hono 的 Node.js 寫法：`serve(app)` 或 `serve({ fetch: app.fetch, port })`，預設 port 3000 | https://hono.dev/docs/getting-started/nodejs | ✅ |
| `npm create hono@latest` 的 nodejs 範本用 `tsx watch src/index.ts` | https://github.com/honojs/starter/tree/main/templates/nodejs | ✅ |
| TypeScript 7.0（Go 版）2026-07-08 發布 | https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/ | ✅ |
| winget `OpenJS.NodeJS.LTS` 目前版本 26.14.0 | 本機 `winget show --id OpenJS.NodeJS.LTS` | ✅ |
| Homebrew `node` stable 26.14.0 | https://formulae.brew.sh/api/formula/node.json | ✅ |
| Windows 10/11 內建 curl.exe；PowerShell 的 `curl` 是 Invoke-WebRequest 別名，要打 `curl.exe` | https://curl.se/windows/microsoft.html | ✅ |
| 用戶端驗證可以被繞過，伺服器端要再驗證 | OWASP Input Validation Cheat Sheet | ✅ |
| `node:sqlite` 在 Node 26.14.0 是 Stability 1.2 Release candidate（給 m3 參考） | https://nodejs.org/api/sqlite.html | ✅ |

## 實際執行

- 環境：scratchpad/run-m0/api，Node **22.13.1** 加 `--experimental-strip-types`（下載 Node 26 執行檔被權限擋下）。Node 26 上「預設啟用、不需旗標」是依文件寫的，未在 26 實跑。
- 課文中所有 curl 輸出、npm install 輸出、EADDRINUSE、ERR_UNKNOWN_FILE_EXTENSION、ERR_INVALID_TYPESCRIPT_SYNTAX（enum）、`Cannot find name 'process'` 都是本機實際觸發後抄的。
- `tsc --noEmit`（TS 7.0.2）在課文的 tsconfig 下 0 錯誤；拿掉 `"types": ["node"]` 會出現 `Cannot find name 'process'`。
- 未實跑：`winget install`、`brew install`（只查版本）；npm 11.21.3 的 `npm init -y` 輸出（本機 npm 10.9.2）。

## 術語（m0 定義）

前端、後端、伺服器、API、JSON（0-1）；端點、HTTP 狀態碼（0-2）；Node.js、Hono（0-3）。

---

# m1 筆記（1-1～1-3）

查證日期：2026-12-04。Hono 4.13.23，本機 Node 22.13.1（`--experimental-strip-types`）實跑。

## 查證過的事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| handler 與 middleware 照登記順序執行，handler 回應後停止；`*` 寫在前面會蓋掉後面的路由 | https://hono.dev/docs/api/routing ＋本機實測 | ✅ |
| middleware 的 next() 前照登記順序、next() 後反向；可 return Response 提早結束 | https://hono.dev/docs/guides/middleware | ✅ |
| middleware 寫在路由後面不會執行 | 本機實測 | ✅ |
| 沒 `await next()` 也沒 return → `Context is not finalized...`，客戶端 500 | 本機實測 | ✅ |
| `app.use('/api/v1/orders/*')` 也套用到 `/api/v1/orders` 本身 | 本機實測 | ✅ |
| 方法不符預設 404；`hono/method-not-allowed` 回 405 + `Allow: GET, HEAD, POST` | https://hono.dev/docs/middleware/builtin/method-not-allowed ＋本機實測 | ✅ |
| logger 輸出 `<-- GET /path` 與 `--> GET /path 200 1ms` | 本機實測、https://hono.dev/docs/middleware/builtin/logger | ✅ |
| 路徑分大小寫、結尾斜線視為不同路徑、空段不符合、`+` 讀成空格、`query()` 取第一個、`queries()` 取全部、路徑參數自動解碼 | 本機實測（app.request） | ✅ |
| `bodyLimit({ maxSize })` 超過回 413；`c.req.json()` 呼叫兩次結果相同 | 本機實測、https://hono.dev/docs/middleware/builtin/body-limit | ✅ |
| `HTTPException` 可用 `res` 帶自訂回應；`getResponse()` 不含 context 上設的標頭 | https://hono.dev/docs/api/exception | ✅ |
| Problem Details（application/problem+json） | RFC 9457 | ✅ |
| 500 不回內部細節 | OWASP Error Handling Cheat Sheet | ✅ |

## 自寫元件

### `Widgets.m1onion`（f-widgets.js 最後，CSS 在 b-widgets.css 最後）

middleware 洋蔥模型逐步動畫：三層巢狀方框＋處理函式，點沿虛線從左邊進、右邊出；右側同步標出正在執行的程式碼行與終端機日誌。播放／暫停、上一步、下一步、重設，左右方向鍵；reduced-motion 時點不滑動（transition: none）、播放間隔變長。只支援 3 層。

```js
{ type: 'widget', name: 'm1onion', props: {
  title, layers: ['外', '中', '內'], handler: '處理函式', code: ['第 0 行', …],
  scenarios: [{ label, req, status, skip: [2],
    steps: [{ at: 'in'|'out'|'h', layer: 0, line: 0, log: '<-- GET /', isBlocked: true, note: '…' }] }],
} }
```

### `Widgets.m1url`

輸入網址，依路由樣式拆出路徑參數與查詢字串，顯示 `c.req.param()`／`query()`／`queries()` 會拿到的值；規則照 Hono 預設（分大小寫、結尾斜線、空段不符合）。`numberKeys` 另外顯示 `Number()` 轉換結果（NaN 提示 JSON 變 null）。手機寬度下表格改成直排卡片。

```js
{ type: 'widget', name: 'm1url', props: { pattern: '/api/v1/users/:userId/orders', samples: ['…'], numberKeys: ['limit'] } }
```

截圖（390px）：scratchpad/run-m0/shots/onion-fig2.png、url-390b.png。

## 術語（m1 定義）

路由、HTTP 方法、middleware（1-1）；路徑參數、查詢字串、請求 body（1-2）。

---

# m2 筆記：設計 REST API（2-1～2-3）

查證日期：2026-12-04～2026-12-12。程式在 `scratchpad/run-api-m2m3` 用 Node 26.14.0（npm 套件 `node@26`）實跑，hono 4.13.23、@hono/node-server 2.1.11、better-sqlite3 13.2.0（內附 SQLite 3.54.1）。實跑時用 PORT=3727（3000 被占用），課文的輸出改寫成預設的 3000，內容相同。

| 主張 | 出處 | 狀態 |
|---|---|---|
| Node 26（Lithium）是 LTS，最新 v26.14.0；型別剝除 v23.6／v22.18 起預設啟用，v25.2／v24.12 起 Stable | nodejs.org/en/about/previous-releases、nodejs.org/api/typescript.html | ✅ |
| GET 安全；PUT、DELETE 冪等；POST 201＋Location；405 要附 Allow | RFC 9110 | ✅ |
| Hono 對「網址存在但方法不支援」回 404（不是 405） | 實跑 `PUT /api/v1/orders/42` → 404 | ✅ |
| REST 出自 Fielding 2000 年博士論文第 5 章 | ics.uci.edu/~fielding/pubs/dissertation/rest_arch_style.htm | ✅ |
| SQLite 的 `LIMIT x OFFSET y` 等於算 x+y 列再丟掉 y 列；建議用 row value 記住最後一筆；row values 自 3.15.0 | sqlite.org/rowvalue.html | ✅ |
| 100 萬列 offset／cursor 實測：第 1、500、2.5 萬、5 萬頁 offset 0.013／0.078／4.262／9.163 ms，cursor 0.003～0.007 ms；`EXPLAIN QUERY PLAN` 為 `SEARCH orders USING INTEGER PRIMARY KEY (rowid<?)` | 本機 better-sqlite3 實測（l22/bench.ts） | ✅（數字依機器而定） |
| SQLite `LIMIT -1` 代表不限筆數（課文常見錯誤 1） | SQLite lang_select（LIMIT 負值＝無上限） | 🟡 依官方文件記憶，未在本次另外截取原文 |
| Stripe 清單：limit 預設 10、範圍 1～100，starting_after／ending_before，has_more | docs.stripe.com/api/pagination | ✅ |
| GitHub：link 標頭 rel=next/prev/first/last；多數端點 per_page 上限 100 | docs.github.com/en/rest/using-the-rest-api/using-pagination-in-the-rest-api | ✅ |
| GitHub API 版本：`X-GitHub-Api-Version`，支援 2026-03-10 與 2022-11-28（後者支援到 2028-03-10），沒帶標頭用 2022-11-28；舊版至少再支援 24 個月；破壞性／相容改動清單 | docs.github.com/en/rest/about-the-rest-api/api-versions | ✅ |
| Stripe：日期版本（目前 2026-11-18.endive），帳號預設版本，可用 `Stripe-Version` 標頭覆寫 | docs.stripe.com/api/versioning | ✅ |
| Deprecation 標頭 RFC 9745（2025-03，Standards Track），值為 `@` Unix 秒數；Sunset 不得早於 Deprecation；`Link rel="deprecation"` | rfc-editor.org/rfc/rfc9745 | ✅ |
| Sunset 標頭用 HTTP-date | RFC 8594 | ✅ |

## 自寫元件

- `Widgets.m2page`（f-widgets.js）：offset 與 cursor 分頁並排動畫。props `{ total: 10, limit: 4, change: 2 }`；按鈕切換「中途新增／中途刪除」；5 步：初始 → 取第 1 頁 → 資料變動 → 取第 2 頁 → 結果。共用 `makeStepper`；根元素 `tabindex="0"`，左右方向鍵切步驟（用指定的 guard 寫法）。樣式 `.m2p-*`。
- `Widgets.m2compat`：選一種改動，看改前／改後 JSON 與舊版客戶端程式碼的結果。props `{ client, changes: [{ label, kind: 'safe'|'break'|'risky', before, after, result }] }`。樣式 `.m2c-*`。

## 術語（m2 定義）

REST、資源、分頁、cursor 分頁、向後相容。

## 下次重新查證

2027-03：Node LTS 狀態、GitHub API 版本清單、Stripe 版本、hono／better-sqlite3 版本。

---

# m3 筆記：輸入驗證與資料庫（3-1～3-3）

查證日期：2026-12-04～2026-12-12。程式在 `scratchpad/run-api-m2m3` 用 Node 26.14.0 實跑：zod 4.6.7、@hono/zod-validator 0.9.1（peer：zod ^3.25 || ^4、hono >=4.11.2）、hono 4.13.23、better-sqlite3 13.2.0。

| 主張 | 出處 | 狀態 |
|---|---|---|
| zod 4：`z.object` 預設丟掉未知欄位；`z.strictObject` 報錯、`z.looseObject` 保留；頂層格式 `z.email()`；`z.coerce.number()` 用 `Number()` 轉換 | zod.dev/api | ✅ |
| zod 錯誤代碼：缺欄位與型別錯為 `invalid_type`、範圍 `too_small`／`too_big`、email `invalid_format`、enum `invalid_value`；空字串 coerce 成 0 被 `.min(1)` 擋 | 實跑 l31/server.ts、l31/coerce.ts | ✅ |
| `zValidator` 驗 json 時 JSON 壞掉回 `Malformed JSON in request body`（HTTPException 400）；沒帶 Content-Type 時 body 當成空物件 | 實跑 | ✅ |
| Hono `bodyLimit`（`hono/body-limit`，`maxSize`、`onError`），範例回 413 | hono.dev/docs/middleware/builtin/body-limit | ✅ |
| OWASP：允許清單、伺服器端驗證 | cheatsheetseries.owasp.org Input Validation | ✅ |
| `node:sqlite` 在 v26.14.0 是 Stability 1.2 Release candidate（v25.7 起）；v26.11 起 `DatabaseSync` 改名 `Database`（DEP0210，documentation-only） | nodejs.org/api/sqlite.html、deprecations.html | ✅ |
| better-sqlite3：`timeout` 預設 5000 ms；`.transaction()` 有 deferred／immediate／exclusive；交易函式不能是 async；`run()` 回 `changes`、`lastInsertRowid` | github.com/WiseLibs/better-sqlite3/blob/master/docs/api.md；實跑錯誤訊息 `Transaction function cannot return a promise` | ✅ |
| SQLite WAL：讀寫可並行，同時只有一個寫入者 | sqlite.org/wal.html | ✅ |
| SQLite 不建議多台機器經網路檔案系統共用資料庫檔，建議改用 PostgreSQL 等 | sqlite.org/useovernet.html | ✅ |
| PostgreSQL 預設隔離等級 Read Committed（文件為 PostgreSQL 19） | postgresql.org/docs/current/transaction-iso.html | ✅ |
| 超賣重現與修正：先讀再寫 → 2 筆訂單；條件式更新＋交易 → 1 筆、另一筆 409 | 實跑 l33/race.ts | ✅ |

## 自寫元件

- `Widgets.m3race`（f-widgets.js）：兩個請求同時扣庫存的時間軸動畫。props `{ stock, title, modes: [{ label, steps: [{ a, db, b, stock, orders, lock?, bad?, note }] }] }`，每種 mode 的 steps 長度必須相同（目前 3 種 × 7 步，資料在 m3.html 的 `M3_RACE_MODES`）。上方顯示庫存、訂單數、寫入鎖；訂單數超過 stock 時變紅。共用 `makeStepper`；根元素 `tabindex="0"`，方向鍵切步驟。樣式 `.m3r-*`。
- 3-1、3-2 用既有的 `reqflow`。

## 術語（m3 定義）

輸入驗證、zod、schema 驗證、資料存取層、競爭條件、交易（新增，附錄沒分配；全書 grep 無人定義）。

## 下次重新查證

2027-03：node:sqlite 是否轉 Stable（轉了可把 3-2 的表格與範例改成內建）、zod 與 @hono/zod-validator 版本、better-sqlite3 版本。

---

# m4 筆記：認證與授權（4-1～4-3）

查證日期：2026-12-04

## 查證過的事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| Argon2id 最低設定 m=19456（19 MiB）、t=2、p=1；另有 46/12/9/7 MiB 的等效組合 | OWASP Password Storage Cheat Sheet | ✅ |
| OWASP 順序 Argon2id → scrypt → bcrypt（work factor ≥ 10、72 位元組上限、不建議 pre-hash）→ PBKDF2（SHA-256 60 萬次） | 同上 | ✅ |
| 密碼最短：沒有 MFA 時 15 字元、有 MFA 8 字元；最長至少允許 64 | OWASP Authentication Cheat Sheet | ✅ |
| 登入錯誤訊息要統一、處理流程要一致以免帳號列舉 | 同上 | ✅ |
| session ID 至少 64 位元熵；權限改變後換 ID；cookie 設 Secure、HttpOnly、SameSite；不放 localStorage | OWASP Session Management Cheat Sheet | ✅ |
| `@node-rs/argon2` 2.2.2：預設 memoryCost 19456、timeCost 2、parallelism 1、16 位元組鹽、32 位元組輸出；有 `parseOptions` | npm 套件的 index.d.ts | ✅ |
| `argon2`（node-argon2）0.45.2 在 Windows＋Node 22 暫存環境 npm install 時 node-gyp 編譯失敗，改用 `@node-rs/argon2` | 實測 | ✅（只在這台機器） |
| Node `crypto.argon2()` v24.7.0 加入；v24.8 文件標 Stability 1；v26.14.0 文件該節沒有實驗性標記；memory 以 1 KiB 為單位；回傳原始 Buffer | nodejs.org/api/crypto.json（v26.14.0） | 🟡 沒有明文寫「已穩定」 |
| Node 26 是 LTS（Lithium），最新 v26.14.0（2026-11-30） | nodejs.org/dist/index.json | ✅ |
| 型別剝除 v22.18／v23.6 起預設開啟，v25.2／v24.12 起 Stable | nodejs.org/api/typescript.json | ✅ |
| `node:sqlite` 在 v25.7 起為 Release candidate（1.2） | nodejs.org/api/sqlite.json | ✅ |
| UV_THREADPOOL_SIZE 預設 4；NAPI 非同步工作在這個執行緒池跑 | Node CLI 文件；NAPI-RS 行為 | 🟡 後半句未逐字查證，課文標為「粗估模型」 |
| hono 4.13.23、@hono/node-server 2.1.11、zod 4.6.7、tsx 4.23.15 | npm view（2026-12-04） | ✅ |
| Hono `jwt()` 的 `alg` 必填；`verify()` 第三個參數必填；401 會帶 `WWW-Authenticate: Bearer …` | hono.dev 文件、套件型別、實測輸出 | ✅ |
| Hono `csrf()` 只檢查非安全方法＋表單類型 Content-Type（urlencoded、multipart、text/plain），Origin 或 Sec-Fetch-Site 任一通過即放行；JSON 不檢查 | hono.dev 文件＋實測（JSON 跨站 201） | ✅ |
| Chromium 對沒設 SameSite 的 cookie 當 Lax，Firefox、Safari 沒有；SameSite 是縱深防禦；XSS 會讓 CSRF 防護失效 | OWASP CSRF Prevention Cheat Sheet | ✅ |
| RFC 9110：401 必須帶 WWW-Authenticate；想隱藏存在可用 404 代替 403 | RFC 9110 15.5.2、15.5.4（原文） | ✅ |
| RFC 8725：函式庫必須讓呼叫端指定演算法；alg none 與 RS256→HS256 混淆攻擊 | RFC 8725 2.1、3.1 | ✅ |
| OWASP JWT：撤銷清單以 jti 為鍵、短效期、不接受 alg none | OWASP JSON Web Token Cheat Sheet | ✅ |
| BOLA 是 OWASP API Security Top 10 2023 第 1 名；隨機 GUID 是加分但不取代授權檢查 | OWASP API Security 2023 API1 | ✅ |
| `__Host-` 前綴強制 Secure、Path=/、不設 Domain | MDN Set-Cookie | 🟡 未逐字讀 MDN，行為以實測 Set-Cookie 輸出輔助 |

## 程式碼實測

暫存目錄 `scratchpad/run-m4/`（Node 22.13.1 `--experimental-strip-types`；`tsc --strict --erasableSyntaxOnly` 0 錯誤）：

- `l1/server.ts`：註冊 201、登入 204＋Set-Cookie、/me 200、登出後舊 cookie 401、帳號不存在與密碼錯回應相同、壞 JSON 回 400。Windows PowerShell 5.1 用 `login.json`＋`curl.exe -d "@login.json"` 實測可用；`Invoke-RestMethod -SessionVariable` 不會送 Secure cookie 到 http://localhost，所以課文不用它。
- `l2/jwt-server.ts`：簽發、驗證 200、竄改 payload 401、alg none 401、撤銷後 401；token 長 223 字元。
- `l2/csrf-check.ts`：自己的網站 201、別人的網站（表單）403、別人的網站（JSON）201。
- `l3/authz-server.ts`：401／200／IDOR 200／修好 404／會員打管理 403／店長 200。

Node 26 沒有在本機實際跑過（下載官方 zip 的動作被權限擋下），型別剝除與 node:sqlite 行為依官方文件。

## 自寫元件：`Widgets.m4trip`

位置：`src/f-widgets.js` 最後；樣式在 `src/b-widgets.css` 最後（`.m4t-*`）。三條生命線的循序圖逐步播放，用共用的 `stepperControls`／`makeStepper`（上一步、播放／暫停、下一步、重設、方向鍵、reduced-motion 不自動播放）。

```js
{ type: 'widget', name: 'm4trip', props: {
  title: '…',
  lanes: ['瀏覽器', '伺服器', '資料庫'],        // 剛好三條
  stateLabels: ['左邊狀態欄', '右邊狀態欄'],
  modes: [{ label: '情境名稱', steps: [
    { from: 0, to: 1, label: 'POST 登入', msg: '原始請求或回應', note: '說明', state: ['左', '右'], bad: false },
    { from: 1, to: 1, label: '內部處理' },     // from === to 畫成方框
  ] }],                                         // 多個 mode 的步數要相同
} }
```

箭頭標籤在 0↔1、1↔2 之間最多約 8 個中文字或 13 個英數字。

## 術語

defineTerms：認證、授權、密碼雜湊、鹽、session、cookie、XSS、JWT、CSRF、IDOR。
引用別人的：zod、資料存取層（m3，尚未寫）、middleware、環境變數、CORS。

## 下次重新查證（2027-03）

OWASP 密碼參數、Hono 與 zod 版本、Node crypto.argon2 穩定度。

---

# m5 筆記：Webhook、背景工作與限流（5-1～5-3）

查證日期 2026-12-04。程式在暫存目錄用 Node 26.14.0（npm 套件 `node@26` 的 win-x64 執行檔）實跑；本機系統 Node 是 22.13.1，better-sqlite3 13.2.0 在 22.13 會 segfault，所以改用 26 跑。

## 查證過的事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| Node.js 26（Lithium）是 LTS，最新 v26.14.0；24、22 為 Maintenance | https://nodejs.org/en/about/previous-releases | ✅ |
| `node:sqlite` 在 v26.14.0 為 Stability 1.2 Release candidate（v25.7.0 起），不是 Stable → 照附錄改用 better-sqlite3 | https://nodejs.org/api/sqlite.html | ✅ |
| npm 版本：hono 4.13.23、@hono/node-server 2.1.11、zod 4.6.7、better-sqlite3 13.2.0、bullmq 6.7.12、pg-boss 12.41.0、hono-rate-limiter 0.5.4 | `npm view <pkg> version`（2026-12-04） | ✅ |
| Hono 4.13.23 內建 middleware 沒有限流（只有 body-limit） | node_modules/hono/dist/middleware 目錄清單 | ✅ |
| Standard Webhooks：`webhook-id`／`webhook-timestamp`／`webhook-signature`，簽 `id.timestamp.payload`，`v1,` + base64，密語 `whsec_` + base64；webhook-id 重送時不變，當冪等鍵 | https://github.com/standard-webhooks/standard-webhooks/blob/main/spec/standard-webhooks.md | ✅ |
| Stripe：原始 body 驗簽、官方函式庫預設容許 5 分鐘、正式環境重送最多 3 天（沙箱幾小時內 3 次）、每次重送換新時間戳與簽章、順序不保證、Dashboard 15 天內可手動重送 | https://docs.stripe.com/webhooks | ✅ |
| GitHub 不會自動重送失敗的 Webhook | https://docs.github.com/en/webhooks/using-webhooks/handling-failed-webhook-deliveries | ✅ |
| GitHub 要求 10 秒內回 2XX | https://docs.github.com/en/webhooks/using-webhooks/best-practices-for-using-webhooks | ✅ |
| SQLite RETURNING 從 3.35.0 起；better-sqlite3 13.2.0 內附 SQLite 3.54.1 | https://sqlite.org/lang_returning.html；實跑 `select sqlite_version()` | ✅ |
| IETF RateLimit 標頭草案 draft-ietf-httpapi-ratelimit-headers-12，2026-11-20，仍是 Internet-Draft | https://datatracker.ietf.org/doc/draft-ietf-httpapi-ratelimit-headers/ | ✅ |
| 429 與 Retry-After：RFC 6585 | https://www.rfc-editor.org/rfc/rfc6585 | ✅ |
| hono-rate-limiter 的實作與用法 | — | 未查證（課文寫「本課沒有實測」） |

## 實跑紀錄（暫存目錄 run-api-m5m6）

- `scripts/send-webhook.ts`：正常 200／重送 200 duplicate／竄改 401／舊時間戳 401（輸出原樣放進 5-1）。
- `scripts/demo-queue.ts`：log 7 行原樣放進 5-2（console.table 為了閱讀時間省略）。
- `scripts/burst.ts`：5 個 202、3 個 429 Retry-After 1。
- `curl -i POST /api/v1/orders/42/receipts` → 202 + Location；`GET /api/v1/jobs/1` → 200。
- 課文的程式碼標「節錄」的部分，是原檔的連續行（`snip/*.ts` 由 sed 擷取）。

## 自寫元件

| 名稱 | 用法 | 說明 |
|---|---|---|
| `m5frames` | `{ type: 'widget', name: 'm5frames', props: { title, chip: '--m6', frames: [{ svg, note }], interval? } }` | 逐格播放的狀態圖，重用 `makeStepper`（上一步／播放／下一步／重設、方向鍵、reduced-motion 不自動播）。5-2 用 `m5QueueFrame()` 產生 10 格。 |
| `m5bucket` | `{ type: 'widget', name: 'm5bucket', props: { capacity: 5, refill: 1, traffic: 2 } }` | 權杖桶模擬：三個拉桿、送 1 個／連發 6 個、播放（requestAnimationFrame；reduced-motion 改成每秒跳 0.5 秒）、上一步（快照）、下一步（＋0.5 秒）、重設；容器 focus 時左右鍵可用。 |

## 術語

m5 定義：Webhook、Webhook 簽章、HMAC、冪等、重放攻擊、背景工作、佇列、重試、死信、速率限制、權杖桶。
「Webhook」「重試」「死信」「重放攻擊」不在附錄分配表裡，因為 m5 用到而補上；其他模組若要用直接寫 `[[Webhook]]`、`[[重試]]`。
引用別人的術語：API（m0）、環境變數（m7）、zod、競爭條件（m3，尚未寫，audit 目前顯示缺漏）。

## 下次重新查證

2027-03：Node LTS 狀態、node:sqlite 是否轉 Stable、RateLimit 標頭草案、Stripe 重送規則、各套件版本。

---

# m6 筆記：測試與文件（6-1、6-2）

查證日期 2026-12-04。程式在暫存目錄 run-api-m5m6 用 Node 26.14.0 實跑。

## 測試工具的選擇：node:test

理由：伺服器已用 Node 26 直接跑 `.ts`，node:test 內建、Stable、預設也會找 `*.test.ts`，不必多一個相依套件。Vitest 列為替代（Hono 官方指南用 Vitest），寫法幾乎相同。

## 查證過的事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| node:test 自 v20.0.0 為 Stable；v26.14.0 文件中 watch mode 標為 Stable；覆蓋率仍 Experimental | https://nodejs.org/api/test.html | ✅ |
| node:test 預設檔名樣式含 `.ts` 變體（除非 `--no-strip-types`） | 同上 | ✅ |
| 型別剝除 v23.6.0／v22.18.0 起預設開啟，v25.2.0／v24.12.0 起 Stable；不支援 enum、參數屬性、執行期 namespace；忽略 tsconfig；型別 import 要 `import type` | https://nodejs.org/api/typescript.html | ✅ |
| Hono 測試用 `app.request()`；官方示範用 Vitest | https://hono.dev/docs/guides/testing | ✅ |
| Vitest npm 最新 5.1.2 | `npm view vitest version` | ✅ |
| OpenAPI 版本歷史：3.0.0 2017-07-26、3.1.0 2021-02-15、3.1.2 與 3.2.0 皆 2025-09-19 | https://spec.openapis.org/oas/v3.2.0.html（附錄 A Revision History） | ✅ |
| 3.2.0 新增 QUERY、additionalOperations、tag parent／kind、itemSchema、$self；和 3.1 相容 | https://learn.openapis.org/upgrading/v3.1-to-v3.2.html | ✅ |
| 3.2.0 Response Object 的 `description` 不再是 REQUIRED，新增 `summary` | 規格 4.17.1 Fixed Fields（下載 HTML 比對） | ✅ |
| zod `toJSONSchema` 預設 draft-2020-12（另有 draft-07、draft-04、openapi-3.0）；`fromJSONSchema` 標為實驗功能 | https://zod.dev/json-schema | ✅ |
| @scalar/openapi-parser 0.29.32 驗證本課文件：`valid: true`、版本 3.2；缺 description 時 3.1.1 報錯、3.2.0 通過 | 實跑 `scripts/validate-openapi.ts` | ✅ |
| @hono/zod-openapi npm 1.6.4（peer：zod ^4、hono >=4.10） | `npm view` | ✅ |
| Ajv 可作為正式專案的 JSON Schema 驗證器 | — | 未查證（課文寫「本課未實測」） |

## 實跑紀錄

- `node --test`：10 個測試全過（5 組）；6-1 終端機第 1 步用的是加合約測試前的 9 個測試實際輸出。
- 拿掉 `TokenBucket` 的 `Math.min` → 1 個失敗（輸出原樣，截掉 stack）。
- 欄位改名 `lastError` → `last_error` → 合約測試失敗（輸出中間以「…」省略）。
- `npx tsc -p .`（TypeScript 7.0.2，strict、erasableSyntaxOnly）0 錯誤。
- 6-1 的 `test/api.test.ts` 與 6-2 的 `src/openapi.ts` 在課文中為節錄（省略一個測試、省略 Webhook 路徑），其餘為原檔連續行。

## 自寫元件

| 名稱 | 用法 | 說明 |
|---|---|---|
| `m6contract` | `{ type: 'widget', name: 'm6contract', props: { title, documented: { '200': 'JobView', … }, schemas: { JobView: { required, props } }, variants: [{ label, status, body }] } }` | 合約檢查器：選範例或直接改 body、改狀態碼，即時列出 ✓／✗（文件有沒有寫這個狀態碼、JSON 合法、必要欄位、型別、列舉、多餘欄位）。欄位型別：`'integer'`、`'string'`、`'string|null'`、`'array'`、列舉陣列、巢狀物件規格。 |

## 術語

m6 定義：單元測試、整合測試、OpenAPI、合約測試。引用：向後相容（m2，尚未寫）。

## 下次重新查證

2027-03：Node 測試執行器功能狀態、Vitest 版本、OpenAPI 是否有新版、zod fromJSONSchema 是否轉穩定。

---

# m7、m8 筆記（7-1～7-3、8-1）

查證日期：2026-12-04。程式碼在暫存目錄以 Node.js 22.13.1（`--experimental-strip-types`）、hono 4.13.23、@hono/node-server 2.1.11、zod 4.6.7 實際跑過；課文寫的是 Node.js 26 直接執行 `.ts`（本機未裝 26，這一點只依官方文件）。

## 查證過的事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| Node.js 26 為 Active LTS（2026-10-28 起），22、24 為 Maintenance LTS | https://github.com/nodejs/release#release-schedule | ✅ |
| 型別剝除自 v22.18.0、v23.6.0 起預設開啟；import 要寫 `.ts` 副檔名 | https://nodejs.org/api/typescript.html | ✅ |
| `--env-file` 自 v20.6.0；環境中已有的變數優先於檔案；22.21／24.10 起不再實驗性；`--env-file-if-exists` 自 v22.9.0 | https://nodejs.org/api/cli.html#--env-filefile | ✅（優先順序另經實測） |
| `z.coerce.boolean().parse('false')` 為 true；`z.stringbool()` 把 "false"、"0" 轉 false | zod 4.6.7 實測 | ✅ |
| zod 錯誤訊息原文（expected string, received undefined 等） | 實測輸出 | ✅ |
| Hono `requestId()`：沿用 `X-Request-Id`、預設 `crypto.randomUUID()`、limitLength 預設 255 | https://hono.dev/docs/middleware/builtin/request-id | ✅ |
| OWASP Logging Cheat Sheet 列出不該記錄的資料；JSON 格式有助於防日誌注入 | https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html | ✅ |
| W3C Trace Context 的 `traceparent` | https://www.w3.org/TR/trace-context/ | 🟡（只引用名稱，未讀全文） |
| OWASP API Security Top 10 最新版為 2023（2023-06 發布），十項名稱 | https://owasp.org/API-Security/editions/2023/en/0x11-t10/ | ✅（搜尋未見 2025／2026 新版） |
| `*` 不能搭配 credentials；Firefox 訊息原文 | https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS/Errors/CORSNotSupportingCredentials | ✅ |
| 簡單請求不預檢的條件；CORS 不約束 curl | https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS | ✅ |
| Hono `cors({ origin: '*', credentials: true })` 會照回 `*` 與 `true` | 實測 | ✅ |
| Hono `secureHeaders()` 預設值（HSTS 15552000、nosniff、SAMEORIGIN、no-referrer、移除 X-Powered-By、不設 CSP） | https://hono.dev/docs/middleware/builtin/secure-headers | ✅（另經 curl 實測） |
| OWASP REST Security：API 回應建議 `Cache-Control: no-store`、`frame-ancestors 'none'`、`X-Frame-Options: DENY` | https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html | ✅ |
| bodyLimit 超過時回 413 與自訂錯誤 | https://hono.dev/docs/middleware/builtin/body-limit ＋實測 | ✅ |

## 自寫元件（f-widgets.js、b-widgets.css 最後）

- `Widgets.m7envboot`（7-1）：每個環境變數一個下拉選單（設好了／沒設定／值錯了），兩個模式按鈕（啟動時一次檢查／用到才讀），下方顯示啟動輸出與說明。
  props：`{ title?, command, vars: [{ name, ok, def?, bad?, badMsg?, missingMsg?, usedAt }] }`；`def` 有值代表沒設定時用預設值、不算錯。
- `Widgets.m7logs`（7-2）：三個請求的日誌逐行寫出（用共用的 `stepperControls`／`makeStepper`，reduced-motion 時停用自動播放），可切純文字／JSON，JSON 模式下可依 requestId 篩選。
  props：`{ title?, ids: [{ rid, label, color }], lines: [{ t, rid, level, msg, fields }] }`。

## 給其他模組的提醒

- m7 定義的術語：環境變數、結構化日誌、request id、CORS、安全標頭。
- 8-1 的 `define` 用了 `middleware`（m1 若用 defineTerms 定義，以 m1 為準）。
- m7 引用其他模組的術語：Hono（m0）、zod（m3）、middleware（m1）、cookie、CSRF（m4）。
- 課文引用的課號內容假設：3-2 有參數化查詢、4-1 有 cookie 的 SameSite 與 CSRF、4-3 有「查詢帶上擁有者」、5-1 有事件編號去重、5-3 有權杖桶與 `Retry-After`。若實際內容不同，需調整 7-3 與 8-1 的文字。
- 下次重新查證：2027-03（Hono、zod 版本）；2027-10（Node.js 新 LTS）。
