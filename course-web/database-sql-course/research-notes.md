# 研究筆記：資料庫與 SQL（2026-12-04 查證）

各模組完整筆記與自寫元件用法在 `notes/m0.md`～`notes/m8.md`，這份是合併版。

---

# 模組 0 筆記：起點（0-1～0-3）

查證日期：2026-12-04。SQL 範例先用 Node.js 內建 `node:sqlite`（SQLite 3.47.2）跑過，結果和課文、note 一致；頁面的 sqlrun 用 sql.js 1.13.0。

## 查證過的事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| SQLite 最新版 3.54.1，2026-10-16 發布；3.54.0 是 2026-10-09 | https://www.sqlite.org/changes.html | ✅ |
| 3.52.0（2026-03-06）撤回未發布，功能移到 3.53.0（2026-04-09） | https://www.sqlite.org/changes.html | ✅ |
| 互動模式預設輸出改成 qbox，腳本模式維持 list | https://www.sqlite.org/climode.html | ✅（文件寫 3.52.0 起；課文寫 3.53.0 起的正式版） |
| Windows 工具包 `sqlite-tools-win-x64-3540100.zip`，含 sqlite3、sqldiff、sqlite3_analyzer、sqlite3_rsync | https://www.sqlite.org/download.html | ✅ |
| winget 套件 ID `SQLite.SQLite`，版本 3.54.1，類型 portable（zip） | 本機 `winget show --id SQLite.SQLite --exact`；https://github.com/microsoft/winget-pkgs | ✅ |
| winget portable 安裝後要重開終端機，指令才會出現在 PATH | winget 一般行為 | 🟡 未逐字核對官方文件 |
| Homebrew `sqlite` 3.54.1，keg-only（macOS 已內建） | https://formulae.brew.sh/formula/sqlite | ✅ |
| `$(brew --prefix sqlite)/bin` 是 keg-only 公式的路徑 | Homebrew 一般行為 | 🟡 |
| macOS 內建 `/usr/bin/sqlite3`，版本隨系統 | 第三方教學 | 🟡 版本號未查證 |
| 不給檔名時使用暫時的記憶體資料庫，離開即刪除；`.save` 會不經確認覆蓋同名檔 | https://www.sqlite.org/cli.html | ✅ |
| `.import --csv FILE TABLE`，表不存在時第一列當欄名 | https://www.sqlite.org/cli.html | 🟡 依記憶，未逐字核對 |
| SQLite 同一時間只允許一個寫入者；不和 client/server 競爭，而是取代 fopen() | https://www.sqlite.org/whentouse.html | ✅ |
| 資料庫最大約 281 TB | https://www.sqlite.org/limits.html | ✅ |
| Excel 工作表上限 1,048,576 列 × 16,384 欄 | https://support.microsoft.com/en-us/office/excel-specifications-and-limits-1672b34d-7043-467e-8e27-269d656771c3 | ✅ |
| 資料庫檔格式從 3.0.0（2004）起向後相容 | 一般知識 | 未查證 |
| Codd 1970 年論文提出關聯式模型 | https://dl.acm.org/doi/10.1145/362384.362685 | ✅ |

## 自寫元件

`Widgets.m0race`（f-widgets.js）：逐步看幾個值怎麼變，用 makeStepper（播放／暫停／上一步／下一步／重設，reduced-motion 不自動播放）。

```js
{ type: 'widget', name: 'm0race', props: {
  title: '…',
  cols: [{ key: 'a', label: '店員 A 讀到的' }, { key: 'file', label: '庫存檔裡的值' }],
  steps: [{ vals: { a: 10, file: 10 }, hot: ['a'], note: '說明，可用 md' }],
} }
```

## 術語

defineTerms：資料庫管理系統、關聯式資料庫。define：資料庫、表、列、欄、SQL、SQLite。

---

# 模組 1 筆記：查詢基本功（1-1～1-4）

查證日期：2026-12-04。所有查詢與 note 裡的預期結果用 Node.js `node:sqlite`（SQLite 3.47.2）跑過並核對。

## 查證過的事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| 雙引號字串在找不到欄名時被當成字串（misfeature）；3.41.0 起 CLI 預設關閉 | https://www.sqlite.org/quirks.html | ✅ |
| SQLite 允許彙總查詢的裸欄；只有一個 min()／max() 時取自該列，並列時任意 | https://www.sqlite.org/quirks.html | ✅ |
| SQLite 允許在 WHERE 使用 SELECT 別名 | 本機實測（3.47.2） | ✅ 實測；標準 SQL／PostgreSQL 不允許為一般知識 |
| WHERE 使用彙總函式報 `misuse of aggregate: SUM()` | 本機實測 | ✅ |
| NULL 小於任何值，ASC 時排最前 | https://www.sqlite.org/datatype3.html | ✅ |
| NULLS FIRST／LAST 從 3.30.0（2019-10-04）起支援 | https://www.sqlite.org/releaselog/3_30_0.html | ✅ |
| `NOT IN` 清單含 NULL 時結果為空 | 本機實測 | ✅ |
| 五種儲存類別、親和性判斷規則、文字轉數字的條件 | https://www.sqlite.org/datatype3.html | ✅ |
| STRICT 表 3.37.0（2021-11-27）起；允許 INT、INTEGER、REAL、TEXT、BLOB、ANY | https://www.sqlite.org/stricttables.html | ✅ |
| `'now'` 是 UTC；`'localtime'` 轉本機時間；只認文件列出的格式（不含 YYYY/MM/DD） | https://www.sqlite.org/lang_datefunc.html | ✅ |
| `date('2026-01-31','+1 month')` = 2026-03-03；加 `'floor'` = 2026-02-28 | 本機實測；文件說明 ceiling／floor | ✅ |
| `length('珍珠奶茶')` = 4；LIKE 對 ASCII 不分大小寫 | 本機實測；https://www.sqlite.org/lang_corefunc.html | ✅ |

## 自寫元件

- `Widgets.m1group`：GROUP BY 分桶動畫（逐列放進桶 → 彙總 → HAVING 篩桶 → 結果），makeStepper 控制。
  `props: { title, keys: [桶名], rows: [{ id, key, value }], having: { min, text } }`（value 加總 ≤ min 的桶被拿掉）。
- `Widgets.m1tvl`：切換 WHERE 條件，看每列算出 TRUE／FALSE／UNKNOWN 與是否留下。
  `props: { title, col, rows: [{ name, v }], conds: [{ sql, test: (v) => true|false|null, note }] }`。

## 術語

define：SELECT、WHERE、ORDER BY、彙總函式、GROUP BY、HAVING、NULL、三值邏輯、型別親和性。defineTerms：儲存類別。

---

# 模組 2 筆記：多張表（2-1～2-4）

查證日期：2026-12-04。SQL 範例全部先用 Python sqlite3（SQLite 3.50.4）跑過，再在頁面的 sql.js 1.13.0（內建 SQLite 3.49.1）跑過，結果和課文、note 寫的一致。

## 查證過的事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| SQLite 外鍵檢查預設關閉，每條連線要 `PRAGMA foreign_keys = ON`，交易中不能切換 | https://sqlite.org/foreignkeys.html | ✅ |
| 外鍵支援從 3.6.19 開始 | https://sqlite.org/foreignkeys.html | 🟡 依文件開頭描述，未逐字核對 |
| ON DELETE 有 NO ACTION（預設）、RESTRICT、SET NULL、SET DEFAULT、CASCADE | https://sqlite.org/foreignkeys.html | ✅ |
| 子鍵欄位不強制要索引，但幾乎都有好處 | https://sqlite.org/foreignkeys.html | ✅ |
| `INTEGER PRIMARY KEY`（必須寫 INTEGER）是 rowid 的別名 | https://sqlite.org/lang_createtable.html | ✅ |
| 早期 bug 讓非整數主鍵允許 NULL；NOT NULL、STRICT、WITHOUT ROWID 例外 | https://sqlite.org/lang_createtable.html | ✅ |
| RIGHT JOIN、FULL OUTER JOIN 從 3.39.0（2022-06-25）起支援 | https://sqlite.org/releaselog/3_39_0.html | ✅ |
| SQLite 用巢狀迴圈實作 join；自動索引只在單一查詢期間存在 | https://sqlite.org/optoverview.html | ✅ |
| WHERE 讓右表欄位必須非 NULL 時，LEFT JOIN 會被降級成一般 JOIN | https://sqlite.org/optoverview.html | ✅ |
| 子查詢的值取結果的第一列；沒有列時是 NULL | https://sqlite.org/lang_expr.html | ✅ |
| 右邊清單含 NULL 且找不到左值時，NOT IN 的結果是 NULL | https://sqlite.org/lang_expr.html | ✅ |
| PostgreSQL 的純量子查詢回傳多列會報錯 | 一般知識，未另查官方文件 | 未查證 |
| MATERIALIZED／NOT MATERIALIZED 從 3.35.0 起支援；遞迴 CTE 建議加 LIMIT | https://sqlite.org/lang_with.html | ✅ |
| 視窗函式從 3.25.0（2018-09-15）起支援；內建 11 個；只能寫在 SELECT 欄位與 ORDER BY | https://sqlite.org/windowfunctions.html | ✅ |
| 預設 frame 是 RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW（含同值列） | https://sqlite.org/windowfunctions.html | ✅ |
| 單一 MIN／MAX 的彙總查詢裡，裸欄位取自 MIN／MAX 那一列（2-3 深入思考題） | https://sqlite.org/lang_select.html | 🟡 憑文件印象，未逐字核對 |

## 自寫元件

### `Widgets.m2join`（2-2）

JOIN 逐列配對動畫：外層走左表、內層比右表，逐步標出 `＝`／`≠`，配到就把列加進結果；可切換 INNER JOIN／LEFT JOIN（LEFT 會多一步補 NULL）。切換模式時步數可能不同，所以會換一組新的控制按鈕重新呼叫 `makeStepper`。

```js
{ type: 'widget', name: 'm2join', props: {
  left:  { name: 'customers', alias: 'c', cols: ['id', 'name'], key: 0, rows: [[1, '阿明'], …] },
  right: { name: 'orders', alias: 'o', cols: ['id', 'customer_id', 'amount'], key: 1, rows: [[101, 1, 320], …] },
  pick:  [['l', 1, 'name'], ['r', 0, 'order_id'], ['r', 2, 'amount']],  // [哪一邊, 欄位索引, 結果欄名]
  mode: 'inner',  // 選填
} }
```

限制：步驟說明用左表第 2 欄（索引 1）當名字。

### `Widgets.m2window`（2-4）

視窗函式滑動動畫：目前這列標黃色，視窗內的列標藍色並畫粗上下框，右欄逐列算出結果。可切換「累計 SUM」與「3 日移動平均 AVG」，以及勾選／取消 `PARTITION BY store`；SQL 文字跟著更新。

```js
{ type: 'widget', name: 'm2window', props: {
  rows: [['台中店', '2026-11-01', 90], …],  // 已按 store, day 排好
  mode: 'running',     // 選填：'running' | 'avg3'
  partition: true,     // 選填
} }
```

兩個元件都用 `stepperControls`／`makeStepper`（上一步、播放／暫停、下一步、重設、方向鍵），reduced-motion 時不自動播放、不跑進場動畫。樣式在 `b-widgets.css` 最後的 `.m2j`、`.m2w`。390px 截圖已看過。

---

# m3 筆記：改資料與交易（3-1～3-3）

查證日期：2026-12-04

## 查證過的事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| sql.js 1.13.0 內含 SQLite 3.49.1，外鍵預設關閉 | 本機用 sql.js 1.13.0 執行 `sqlite_version()`、`PRAGMA foreign_keys` | ✅ |
| RETURNING 從 SQLite 3.35.0（2021-03）支援 | https://www.sqlite.org/lang_returning.html 、3.35 release log | ✅ |
| UPSERT 從 3.24.0（2018-06）支援；3.35.0 起可多個 ON CONFLICT、最後一個可省略衝突目標 | https://www.sqlite.org/lang_upsert.html | ✅ |
| INSERT … SELECT 搭配 UPSERT 要加 WHERE（可用 `WHERE true`）避免解析歧義 | https://www.sqlite.org/lang_upsert.html | ✅ |
| REPLACE 先刪掉衝突列再新增（沒寫到的欄位回預設值、id 可能改變） | https://www.sqlite.org/lang_conflict.html ；sql.js 實測 id 1→3、points 120→0 | ✅ |
| SQLite 交易是 serializable；WAL 提供快照隔離；只有 shared cache＋read_uncommitted 才讀得到未提交資料 | https://www.sqlite.org/isolation.html | ✅ |
| BEGIN IMMEDIATE 先拿寫入鎖，之後不會遇到 SQLITE_BUSY | https://www.sqlite.org/isolation.html 、lang_transaction.html | ✅ |
| PostgreSQL 預設 read committed；read uncommitted 行為同 read committed | https://www.postgresql.org/docs/current/transaction-iso.html （目前文件為 19 版） | ✅ |
| PostgreSQL 15 起有 MERGE | https://www.postgresql.org/docs/current/sql-merge.html | 🟡 依記憶，頁面已列為出處，未逐字核對版本號 |
| UPDATE/DELETE … LIMIT 需編譯選項 SQLITE_ENABLE_UPDATE_DELETE_LIMIT | https://www.sqlite.org/lang_delete.html | 🟡 依記憶，未逐字核對 |
| 沒有 WHERE 與 RETURNING、沒有觸發器的 DELETE 走 truncate optimization | https://www.sqlite.org/lang_delete.html | 🟡 依記憶 |
| DELETE 不縮小檔案，要 VACUUM | https://www.sqlite.org/lang_vacuum.html | 🟡 依記憶 |
| Python `with conn:` 正常結束 commit、例外時 rollback | https://docs.python.org/3/library/sqlite3.html ；本機 Python 3.14 實測 transfer.py | ✅ |

所有 sqlrun 的預期結果都用 sql.js 1.13.0 跑過（run-m34/check.cjs）；transfer.py、import_prices.py 用 Python 3.14 跑過，輸出與課文一致。

## 自寫元件

`Widgets.m3tx`（f-widgets.js 尾端，樣式在 b-widgets.css 尾端）：轉帳交易逐步動畫。

```js
{ type: 'widget', name: 'm3tx', props: { amount: 500, title: '選填' } }
```

- 三個情境：成功 COMMIT、中途失敗 ROLLBACK、沒有交易（錢不見），各 5 步。
- 左欄「資料庫檔案」、右欄「交易暫存」，SQL 逐行標示目前、完成、失敗。
- 用共用的 `makeStepper`：上一步、播放／暫停、下一步、重設、方向鍵；reduced-motion 時不自動播放、數值不閃動。

## 術語

defineTerms：交易、ACID、回滾、隔離等級、UPSERT，另加 軟刪除、RETURNING。
引用別人的：NULL（m1）、主鍵（m2）。

---

# m4 筆記：設計資料表（4-1～4-3）

查證日期：2026-12-04

## 查證過的事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| SQLite 外鍵預設關閉、每個連線要 `PRAGMA foreign_keys = ON`、交易中改無效 | https://www.sqlite.org/foreignkeys.html ；sql.js 實測 | ✅ |
| STRICT 表 3.37.0（2021-11）起；`'一百'` 進 INTEGER 欄被拒、`'100'` 轉成整數 | https://www.sqlite.org/stricttables.html ；node:sqlite 3.47 與 sql.js 實測錯誤訊息 | ✅ |
| 約束錯誤訊息（NOT NULL、UNIQUE、CHECK、具名 CHECK） | sql.js／node:sqlite 實測 | ✅ |
| ALTER TABLE 只支援改表名、改欄名、加欄、刪欄，3.53.0（2026-04-09）起 SET/DROP NOT NULL；其他變更用 12 步驟重建 | https://www.sqlite.org/lang_altertable.html | ✅ |
| RENAME COLUMN 3.25.0、DROP COLUMN 3.35.0 | SQLite release log | ✅（課文未寫版本號） |
| `PRAGMA user_version` 可在交易裡設定並隨回滾還原 | migrate.py 實測：004 失敗後版本仍為 3、欄位 x 未加入 | ✅ |
| `DEFAULT CURRENT_TIMESTAMP` 存 UTC，格式 `YYYY-MM-DD HH:MM:SS` | sql.js 實測 | ✅ |
| PostgreSQL 外鍵永遠開啟、可 `ALTER TABLE … ADD CONSTRAINT` | https://www.postgresql.org/docs/current/ddl-constraints.html | 🟡 依記憶 |
| Codd 1970 關聯式模型論文 | https://dl.acm.org/doi/10.1145/362384.362685 | 🟡 依記憶 |
| Alembic、Django migrations、Prisma Migrate 為常見 migration 工具 | 只提名稱，未寫版本與指令 | 🟡 |

所有 sqlrun 的預期結果都用 sql.js 1.13.0 跑過；migrate.py（新資料庫、重跑、壞的 004）與 signup.py 用 Python 3.14 跑過，輸出與課文一致。

## 自寫元件

`Widgets.m4mig`（f-widgets.js 尾端，樣式在 b-widgets.css 尾端）：migration 從開發機到正式機的逐步動畫。

```js
{ type: 'widget', name: 'm4mig', props: { title: '選填' } }
```

- 7 步：寫 002 → commit → 寫 003 → 部署前備份 → 正式機套用 002 → 套用 003。
- 三欄：Git 儲存庫（已／未 commit）、dev.db、prod.db（user_version 與每個檔案已套用／待套用）。
- 用 `makeStepper`，控制與 reduced-motion 處理同 m3tx。

## 術語

defineTerms：正規化、反正規化、schema、約束、唯一約束、CHECK 約束、migration。
引用別人的：主鍵、外鍵（m2）。
4-3 提到之後的《Git 與 GitHub》一書，只有一句，沒寫細節。

---

# m5 筆記：效能：索引與查詢計畫（5-1～5-3）

查證日期：2026-12-04。

## 查證過的事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| SQLite 每張表、每個索引各是一棵 b-tree；table b-tree 資料只在葉頁，index b-tree 存鍵 | https://www.sqlite.org/fileformat2.html | ✅ |
| 預設頁大小 4096 位元組，3.12.0（2016-03-29）起 | https://www.sqlite.org/pragma.html#pragma_page_size | ✅ |
| EXPLAIN QUERY PLAN 輸出：SCAN、SEARCH、USING (COVERING) INDEX、USE TEMP B-TREE；格式 3.24.0 大改、3.36.0 小改，不保證穩定 | https://www.sqlite.org/eqp.html | ✅ |
| LIKE 最佳化需要 NOCASE 索引（case_sensitive_like 關閉時）、開頭不能是萬用字元 | https://www.sqlite.org/optoverview.html | ✅（另用 sql.js 3.49.1 實跑） |
| 多欄索引從最左欄開始、中間不能跳、等號在前範圍在後 | https://www.sqlite.org/optoverview.html | ✅（實跑） |
| OR 兩邊各有索引時用 MULTI-INDEX OR；一邊沒索引就 SCAN | optoverview 4.2 ＋ 實跑 | ✅ |
| ANALYZE 寫入 sqlite_stat1、不會自動更新；建議 PRAGMA optimize | optoverview、https://www.sqlite.org/lang_analyze.html | ✅ |
| 運算式索引 `ON t(lower(email))` 讓 `lower(email)=?` 變 SEARCH | https://www.sqlite.org/expridx.html ＋ 實跑 | ✅ |
| PostgreSQL 計畫節點名稱（Seq Scan、Index Scan、Index Only Scan、Bitmap Index/Heap Scan）、cost 欄位意義、EXPLAIN ANALYZE 會真的執行 | https://www.postgresql.org/docs/current/using-explain.html（目前為 19 版文件） | ✅ |
| 100 萬列實測：無索引 44.6 ms、有索引 0.10 ms；表 3,639 頁，建索引後 6,536 頁；表與索引實際都是 3 層（解析檔案頁頭） | 本機實測：Windows 11、Python 3.14.6、SQLite 3.50.4 | ✅ 實測 |
| 本頁 sql.js 1.13.0 內含 SQLite 3.49.1 | `select sqlite_version()` 實跑 | ✅ 實測 |
| 所有 sqlrun 範例的預期結果（寫在 note 裡） | node ＋ sql.js 1.13.0 實跑 | ✅ |

## 自寫元件

`Widgets.m5btree`（f-widgets.js、樣式在 b-widgets.css 的「m5btree」段）

- 用法：`{ type: 'widget', name: 'm5btree', props: { targets: [7, 45, 88], pages?: { 7: 6 } } }`
- 固定一棵三層 B-tree（鍵 1–90）與 9 個表資料頁；`pages` 指定每個會員的訂單在表的第幾頁（預設 7→6、45→2、88→8）。
- 兩種模式：索引查找（4 步：根→中間→葉→回表）、全表掃描（9 步，找到後仍繼續讀完）。
- 用 `makeStepper`：上一步／播放／下一步／重設、方向鍵；reduced-motion 時不自動播放。切換模式或目標會重新掛載舞台。

## 其他

- 5-3 用了 `[[型別親和性]]`（m1 負責定義）；m1 還沒寫時 audit 會報缺漏。
- 5-3 設 `minutes: 12`：內文的 `<` 比較符號會被引擎的字數估算當成 HTML 標籤刪掉，估出 6 分鐘，與實際不符。
- 下次重新查證：2027-03（SQLite 版本、EQP 格式）。

---

# m6 筆記：在程式裡用資料庫（6-1～6-3）

查證日期：2026-12-04。

## 查證過的事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| sqlite3 官方建議一律用佔位符，不用字串格式化（SQL injection） | https://docs.python.org/3/library/sqlite3.html | ✅ |
| 佔位符：qmark `?`（序列，數量要相符，否則 ProgrammingError）與 named `:name`（dict） | 同上 | ✅ |
| 連線當 context manager 時只 commit／rollback，不關閉連線 | 同上 | ✅ |
| `connect()` 的 timeout 預設 5.0 秒 | 同上 | ✅ |
| `execute()` 一次只能一句：`You can only execute one statement at a time.` | Python 3.14.6 實跑 | ✅ 實測 |
| `('12')` 當參數的錯誤訊息 `Incorrect number of bindings supplied…uses 1, and there are 2 supplied.` | 實跑 | ✅ 實測 |
| `SELECT * FROM ?` → `near "?": syntax error` | 實跑 | ✅ 實測 |
| OWASP Top 10:2025 Injection 為 A05（2021 為第 3 名） | https://owasp.org/Top10/2025/A05_2025-Injection/ | ✅ |
| SQLAlchemy 2.1.0 正式版 2026-09 發布；pip 於 2026-12-04 安裝到 2.1.9 | sqlalchemy.org 部落格（搜尋摘要）＋ pip 實裝 | 🟡 發布日期為搜尋摘要；2.1.9 ✅ 實裝 |
| ORM 延遲載入 6 句、selectinload 2 句（`IN (?, ?, ?, ?, ?)`）、GROUP BY 1 句 | SQLAlchemy 2.1.9 實跑 | ✅ 實測 |
| WAL：讀寫不互相阻擋、同時只有一個寫入者、不能用在網路檔案系統 | https://www.sqlite.org/wal.html | ✅ |
| `INSERT … ON CONFLICT DO NOTHING` 被略過時 `rowcount` 為 0 | 實跑 | ✅ 實測 |
| sync_orders.py 當機→重跑→再重跑的輸出 | Python 3.14.6 實跑 | ✅ 實測 |
| 雲端硬碟同步資料夾可能在寫入途中複製 SQLite 檔 | 無官方來源 | 未查證（課文已標明） |
| 其他語言的 ORM／查詢產生器名稱（Knex、Kysely、Drizzle、Prisma、TypeORM、Sequelize、EF Core） | 只列名稱，未查版本 | 🟡 課文註明「未逐一比較」 |

## 自寫元件

`Widgets.m6inject`（f-widgets.js、樣式在 b-widgets.css 的「m6inject」段）

- 用法：`{ type: 'widget', name: 'm6inject', props: { setup: '建 members 表的 SQL', presets: [{ label, value }] } }`
- 查詢固定為 `SELECT id, name, phone FROM members WHERE name = `。左邊把輸入拼進字串、右邊用 `?` 綁定，兩邊都在 sql.js 實際執行。
- 拼出多句時，說明 Python `execute()` 會拒絕，並示範允許多句的工具會刪掉表。連不到 CDN 時顯示提示。

`Widgets.m6resume`

- 用法：`{ type: 'widget', name: 'm6resume', props: { orders: ['A1001', …5 筆], crashAt: 2 } }`
- 兩種做法（有狀態庫／沒有）各 9 步，同一個 stepper；表格顯示每筆寄出次數與 processed 紀錄。

## 和其他模組的關係

- 引用：3-2 交易、3-3 UPSERT、4-3 migration、5-1／5-2、7-3 備份、《自動化》7-1 冪等。
- 6-1、6-2 設 `minutes`（15、14）：程式碼以字數計會高估閱讀時間。
- 下次重新查證：2027-03（SQLAlchemy 版本、OWASP Top 10）。

---

# m7 筆記：走向 PostgreSQL（7-1～7-3）

查證日：2026-12-04。下次查證：2027-03-04（版本、免費方案、託管服務支援的主版本）。

## 查證過的事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| PostgreSQL 19.0 於 2026-11-19 發布；18.7、17.12、16.16、15.20 仍支援；19 支援到 2031-11-19 | https://www.postgresql.org/support/versioning/ | ✅ |
| 19 的重點：REPACK (CONCURRENTLY)、COPY 輸出 JSON、SQL/JSON 路徑字串方法、JIT 預設關閉、md5 登入預設警告 | https://www.postgresql.org/about/news/postgresql-19-released-3449/ | ✅ |
| 18（2025-09-25）新增 uuidv7()、非同步 I/O；md5 密碼驗證棄用 | https://www.postgresql.org/about/news/postgresql-18-released-3142/ | ✅ |
| Windows：官方列 EDB 互動式安裝程式（含 pgAdmin、StackBuilder）與 zip | https://www.postgresql.org/download/windows/ | ✅ |
| EDB 下載頁已有 19.0（Windows x86-64、macOS） | https://www.enterprisedb.com/downloads/postgres-postgresql-downloads | ✅ |
| macOS：EDB、Postgres.app、Homebrew `postgresql@NN`、MacPorts、Fink | https://www.postgresql.org/download/macosx/ | ✅ |
| Homebrew `postgresql@19` 為 19.0、keg-only、`brew services start postgresql@19` | https://formulae.brew.sh/formula/postgresql@19 | ✅ |
| Docker 官方映像 `latest`＝19.0；`POSTGRES_PASSWORD` 必填；18 起 PGDATA 路徑依版本 | https://hub.docker.com/_/postgres | ✅ |
| Supabase 免費：500 MB／專案、2 個啟用中專案、閒置 1 週暫停、Pro 25 美元起 | https://supabase.com/pricing | ✅ |
| Neon 免費：1 GB／專案、100 CU-hours／專案／月、最多 100 專案、閒置 5 分鐘縮到零 | https://neon.com/pricing | ✅ |
| RDS 的 PostgreSQL 19 截至查證日只見預覽環境公告，未見 GA | https://aws.amazon.com/about-aws/whats-new/2026/08/postgresql-19-beta-3-amazon-rds-database-preview-environment/ | 🟡（沒找到 GA 公告，不代表沒有） |
| max_connections 預設通常 100；superuser_reserved_connections 預設 3；埠 5432 | https://www.postgresql.org/docs/current/runtime-config-connection.html | ✅ |
| pg_dump 使用中也能一致匯出、不擋讀寫；-Fc 壓縮；角色要用 pg_dumpall | https://www.postgresql.org/docs/current/app-pgdump.html | ✅ |
| Neon 連線池＝PgBouncer transaction 模式、主機名加 -pooler、max_client_conn 10,000 | https://neon.com/docs/connect/connection-pooling | ✅ |
| Supabase：直連 5432、Supavisor session 5432／transaction 6543；serverless 建議 transaction 模式並關 prepared statement | https://supabase.com/docs/guides/database/connecting-to-postgres | ✅ |
| PostgreSQL 15 起 public schema 不再允許所有人建立物件；pg_read_all_data 內建角色（14 起） | 官方文件 ddl-schemas、predefined-roles | 🟡（依既有知識，未逐字核對頁面） |
| SQLite `->`/`->>` 自 3.38.0；RETURNING 自 3.35；STRICT 自 3.37；VACUUM INTO 自 3.27 | sqlite.org json1、changes | 🟡（依既有知識，未逐字核對頁面） |
| n8n 預設 SQLite、也支援 PostgreSQL（「多 worker 時換它」是作者推論） | https://docs.n8n.io/hosting/configuration/supported-databases-settings/ | ✅／推論部分 🟡 |
| 中文斷詞擴充套件 zhparser、pg_trgm 做模糊比對 | 官方文件 pgtrgm；zhparser 為第三方 | 🟡 |

## 實際執行過的範例

- 7-1、7-2、8-1 的 sqlrun 查詢都用 sql.js 1.13.0（SQLite 3.49.1）在 node 跑過，預期結果已寫進 note。sql.js 有 FTS4、沒有 FTS5。
- PostgreSQL 的程式碼（psql、JSONB、tsvector、GRANT、pg_dump、psycopg_pool）依官方文件撰寫，**本機沒有 PostgreSQL，未實際執行**。

## 自寫元件（加在 src/f-widgets.js 與 src/b-widgets.css 最後）

| 名稱 | 用途 | props |
|---|---|---|
| `m7pair` | 兩欄寫法對照，按鈕切主題 | `{ title?, leftLabel?='SQLite', rightLabel?='PostgreSQL', items: [{ label, left, right, note? }] }` |
| `m7fts` | 倒排索引逐篇建立（stepper）＋查詢框；可切「只用空白與標點切」與「加上中文斷詞」 | `{ docs: [{ text, words }], presets: [字串] }`；words 是斷詞後的切法 |
| `m7pool` | 每個請求自己開連線 vs 連線池，逐時間刻模擬；顯示被拒、排隊、建立次數 | `{ maxConn, poolSize, requests: [{ at, dur }] }`；建立連線花 1 個時間刻 |

m7fts、m7pool 用共用的 `stepperControls`／`makeStepper`（上一步、播放／暫停、下一步、重設；reduced-motion 不自動播放）。390px 截圖看過。

---

# m8 筆記：速查與一頁地圖（8-1、8-2）

- 8-1、8-2 都是 `layout: 'reference'`，各 2 張 SVG ＋ 至少 1 個互動（8-1：m7pair、sqlrun；8-2：checklist）。
- 8-1 練習場查詢用 sql.js 跑過：小華 465、美玲 290、阿明 285；志豪 240 被 HAVING 250 篩掉。
- 8-2「會過時的內容」表沿用 m7 筆記的查證結果，下次查證 2027-03-04。
- 8-1 的出處課號依 c-data.html 的大綱填寫；各課實際內容若和表格寫法不一致（例如 1-4 是否教 CASE、2-2 是否教反 JOIN），請各模組作者回頭對一次。
- 8-1、8-2 只引用課號，沒有用 `[[術語]]`。
