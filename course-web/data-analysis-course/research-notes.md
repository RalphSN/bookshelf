# 研究筆記：資料分析與視覺化（2026-12-10 查證）

各模組完整筆記與自寫元件用法在 `notes/m0.md`～`notes/m8.md`，這份是合併版。

---

# m0 研究筆記（0-1～0-3）

查證日期：2026-12-10（代理 A）。

## 查證過的事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| uv 最新版 0.13.14 | pypi.org/pypi/uv/json | ✅ |
| uv 安裝：`irm https://astral.sh/uv/install.ps1 \| iex`、`curl -LsSf https://astral.sh/uv/install.sh \| sh`、`winget install --id=astral-sh.uv -e`、`brew install uv` | docs.astral.sh/uv/getting-started/installation | ✅ |
| `uv init` 自 v0.12 起預設定義 build system（src/ 版型）；`--no-package` 產生 main.py | docs.astral.sh/uv/concepts/projects/init；本機 uv 0.13.13 實測 | ✅ |
| uv.lock 是跨平台 lockfile、應進版控；.venv 不進版控 | docs.astral.sh/uv/concepts/projects/layout | ✅ |
| `uv run --with jupyter jupyter lab`；VS Code 需 `uv add --dev ipykernel`；筆記本內用 `!uv add`，`!uv pip install` 會裝進 Jupyter 環境 | docs.astral.sh/uv/guides/integration/jupyter | ✅ |
| VS Code：Jupyter 擴充功能、`Create: New Jupyter Notebook`、右上角 kernel picker | code.visualstudio.com/docs/datascience/jupyter-notebooks | ✅ |
| Python 3.15.3、3.14.11（12-08）；3.15/3.14 bugfix；3.13–3.11 security；3.10 EOL | python.org/downloads | ✅ |
| pandas 3.1.2（2026-11-30），requires Python >= 3.11；3.0.0 於 2026-01-21 | pandas whatsnew index、PyPI | ✅ |
| JupyterLab 4.6.7 | PyPI | ✅ |
| 本機 `uv add pandas matplotlib` → pandas 3.1.2、matplotlib 3.11.2、numpy 2.5.5；ipykernel 7.4.0 | 本機實測（Windows、uv 0.13.13、CPython 3.14.6） | ✅ |
| Pyodide 314.0.8：Python 3.14.2、pandas 3.0.2、numpy 2.4.6、matplotlib 3.10.8；有 sqlalchemy、沒有 openpyxl | pyodide-lock.json | ✅ |
| 2026 夏月電價 6/1–9/30、費率與 2025 相同（凍漲）、住宅累進六段 | 聯合新聞網 2026-06-01、TVBS、經濟部說明（媒體轉述） | 🟡 僅第三方報導 |
| EDA 的定義（Tukey） | NIST e-Handbook 1.1.1 | ✅ |
| garden of forking paths | Gelman & Loken 2013 | ✅ |
| term 播放器裡 `uv add` 的輸出行（Resolved/Installed 秒數、套件數） | 依本機實測格式改寫，秒數與數量為示意 | 🟡 |
| macOS 的 term 輸出 | 未在 macOS 實測，依 Windows 實測與文件推得 | 未查證 |

## 程式輸出

0-1 電費、0-3 三段（形狀、describe、groupby＋圖）與客單價：本機 pandas 3.1.2 與瀏覽器 Pyodide（pandas 3.0.2）都跑過，note 裡的數字一致。唯一差異是 `info()` 的 memory usage（本機 900 bytes、Pyodide 648 bytes），課文沒有引用這個數字。

## 範例資料

- `bill.csv`：示意的兩個月一期電費帳單。
- `sales.csv`：四家門市 2026-05～10 月營業額（萬元）與來客數；高雄 9 月故意多打一個 0（1260），台南 7 月來客數缺值。

## 下次重新查證：2027-03

uv（版本更新很快）、pandas 3.x、Python 修補版、Pyodide 版本。

---

# m1 研究筆記（1-1～1-3）

查證日期：2026-12-10（代理 A）。

## 查證過的事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| pandas 3 文字欄預設 `str`（StringDtype），`df.columns` 顯示 `dtype='str'` | 本機 pandas 3.1.2 實測；What's new 3.0.0 | ✅ |
| Copy-on-Write 永遠開啟；連鎖指定觸發 `ChainedAssignmentError`，訊息含「never works」；`mode.copy_on_write` 選項已棄用（Pandas4Warning） | 本機實測；pandas CoW 文件 | ✅ |
| 取一列 → object dtype Series；`df.loc['Ximen','riders']` → `np.int64(158)` | 本機實測 | ✅ |
| 兩個 Series 相加依標籤對齊，缺的變 NaN；`add(fill_value=0)` | 本機實測 | ✅ |
| `(a & b)` 沒括號 → TypeError；`and` → ValueError ambiguous；`df.iloc['S01']` → TypeError；`df.loc[2]` → KeyError | 本機實測 | ✅ |
| 布林遮罩索引不一致：UserWarning「Boolean Series key will be reindexed」；缺標籤時 IndexingError | 本機實測 | ✅ |
| `parse_dates` 解析出 `datetime64[us]` | 本機 3.1.2 與 Pyodide 3.0.2 實測 | ✅ |
| `to_csv(encoding='utf-8-sig')` 寫入 BOM EF BB BF；Big5 檔用 utf-8 讀 → UnicodeDecodeError byte 0xa4；`cp950` 可讀 | 本機實測 | ✅ |
| 「台」UTF-8 = E5 8F B0、cp950 = A5 78 | 本機實測 | ✅ |
| read_sql：DBAPI 只支援 sqlite3，其他用 SQLAlchemy 或 ADBC；params 語法依驅動（PEP 249 paramstyle） | pandas read_sql 文件 | ✅ |
| read_excel：.xlsx 預設 openpyxl；3.1.0 起文件標示未來預設改 calamine；`sheet_name=None` 回傳 dict | pandas read_excel 文件 | ✅（本機 3.1.2 實測未出現警告 🟡） |
| Pyodide 有 sqlite3（頁面 pyrun 實測可用），沒有 openpyxl | 頁面實測、pyodide-lock.json | ✅ |
| 繁中 Windows Excel「CSV（逗號分隔）」存成 cp950 | 一般認知，未找官方文件 | 未查證 |
| 捷運站進站人次 | 示意數字，課文已標明非官方統計 | — |

## 自寫元件

### `Widgets.m1frame`（1-1）

點部位按鈕，表格標出對應的格子，下方顯示程式碼與輸出。

```js
{ type: 'widget', name: 'm1frame', props: {
  columns: ['line', 'riders'], index: ['A', 'B'], rows: [['BL', 1], ['R', 2]], indexName: '',
  parts: [{ label: '一欄 → Series', cells: { cols: [1] } /* 或 'all'、{ rows: [0] } */, header: false, index: false, code: "df['riders']", out: '…', note: '…' }],
} }
```

### `Widgets.m1select`（1-2）

上排是預設的選取寫法（點了標出選到的格子，可帶 `mask` 顯示 True／False 欄）；下排是 loc／iloc 切片產生器，比較含結尾與不含結尾。

```js
{ type: 'widget', name: 'm1select', props: {
  columns, index, rows, indexName: 'id',
  presets: [{ code: "df[df['amount'] > 150]", rows: [0, 1], cols: [0, 1, 2, 3], mask: [true, true, false], shape: '2 列 × 4 欄', note: '…' }],
} }
```

兩個元件共用 `m1TableHtml`、`m1Mark`，樣式在 `b-widgets.css` 的「m1frame、m1select」段落；表格關閉等寬字型連字（`==` 不會變成 ═）。

## 下次重新查證：2027-03

pandas 3.x（read_excel 預設引擎是否已換成 calamine）、Pyodide 版本。

---

# m2 筆記：清理資料（2-1～2-3）

查證日期：2026-12-11。程式碼在 pandas 3.0.2（與 Pyodide 相同）和 3.1.2（最新）各跑一次，輸出相同、無警告。

## 查證過的事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| pandas 最新版 3.1.2，2026-11-30 發布；3.0.0 發布於 2026-01-21 | pandas whatsnew 索引、PyPI | ✅ |
| 3.0 起文字欄預設 `str` 型別，PyArrow 有裝就用它，否則退回 object；缺值記號固定是 NaN；塞非字串會 TypeError | whatsnew 3.0.0；本機實跑 | ✅ |
| 3.0 起 Copy-on-Write：chained assignment 不生效並出現 ChainedAssignmentError；`df[col].fillna(..., inplace=True)` 也無效 | whatsnew 3.0.0、CoW 使用者指南；本機實跑 | ✅ |
| 3.0 起解析文字日期預設微秒 `datetime64[us]`；轉 int64 會比 2.x 小 1000 倍 | whatsnew 3.0.0；本機實跑 | ✅ |
| 3.1 棄用 `.dt.dayofweek`（改 `day_of_week`）與 `drop_duplicates` 等方法的 `inplace` | whatsnew 3.1.0；本機實跑出現 Pandas4Warning | ✅ |
| read_csv 預設缺值清單含空白、NA；「-」不在清單；`thousands=','` 讀千分位 | read_csv API；本機實跑 | ✅ |
| `to_datetime` 不給 format 時依第一個值推格式，不符合就報錯 | 本機實跑（ValueError: unconverted data remains） | ✅ |
| `str.replace` 預設不是正規表示式 | 本機實跑（'a.b' → 'ab'） | ✅ |
| 有時區與沒時區混在一欄，ISO8601 解析會報錯 | 本機實跑（Mixed timezones detected） | ✅ |
| 內圍欄 1.5×IQR、外圍欄 3×IQR；mild／extreme outlier | NIST/SEMATECH e-Handbook 7.1.6 | ✅ |
| 1.5 倍是箱形圖沿用的慣例（課文未寫 Tukey 出處） | 一般統計知識 | 🟡 |
| z 分數遮蔽效應數字：1 個 61.5 → 平均 34.0、標準差 7.2；再加 60.8 → 標準差 9.4、最大 z 2.77 | 本機實跑 | ✅ |

## 範例資料

- 2-1 `power.csv`（12 戶電費）、2-2 `orders.csv`（10 筆訂單）、2-3 `temps.csv`（20 筆氣溫）、2-3 拉桿用 31 天捷運人次（虛構）。

## 自寫元件

### `m2fence`（2-3）

IQR 圍欄拉桿：數線上畫每個值的刻度、Q1～Q3 箱子、中位數與兩條虛線圍欄；圍欄外的值改成叉號，下方列出被標出的值與標籤。

```js
{ type: 'widget', name: 'm2fence', props: { title, values: [數字], labels: [每個值的說明], unit: ' 千人', max: 100, k: 1.5 } }
```

- k 拉桿 0.5～3，間隔 0.5；分位數用和 pandas 相同的線性內插（`m2Quantile`）。
- 捷運資料預設 k = 1.5：範圍 26.5～76.7，標出 10/8（12.4）、10/23（81.6）；k = 2 只剩 10/8；k = 3 無。已用 pandas 核對。

## 給其他模組

- 新術語：缺值、NaN、型別轉換、str 存取器、dt 存取器、去重、異常值。
- 引用了 m1 的 [[DataFrame]]、[[loc]]、[[布林遮罩]]，m4 的 [[標準差]]。
- 2-3 深入段落提到「3-1 的 groupby 加 transform 做分組圍欄」，3-1 有對應程式碼。

---

# m3 筆記：轉換（3-1～3-3）

查證日期：2026-12-11。程式碼在 pandas 3.0.2 與 3.1.2 各跑一次，輸出相同、無警告。

## 查證過的事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| groupby 預設 `sort=True`、`dropna=True`；缺值鍵的列被丟掉 | groupby API；本機實跑（加總 10 → 分組 7） | ✅ |
| 3.0 起 groupby 與 pivot_table 的 `observed` 預設 True | whatsnew 3.0.0；本機 `inspect.signature` | ✅ |
| merge 的 how：inner 跟左表順序、left 保留左鍵順序、outer 依鍵字典序排序 | merge API（3.1.2 文件） | ✅ |
| `left_anti`、`right_anti` 在 3.0 新增；how 會被驗證 | whatsnew 3.0.0；本機錯誤訊息列出可用值 | ✅ |
| 兩邊鍵都是缺值時會互相配對，和 SQL 不同 | merge API 原文 | ✅ |
| `validate="many_to_one"` 在右表鍵重複時拋 MergeError | merge API；本機實跑 | ✅ |
| int64 與 str 鍵合併拋 ValueError | 本機實跑 | ✅ |
| outer 後整數欄有 NaN 變 float64 | 本機實跑 | ✅ |
| pivot_table 的 aggfunc 預設 mean；pivot 遇重複拋「Index contains duplicate entries, cannot reshape」 | pivot_table API；本機實跑 | ✅ |
| melt 輸出順序：依欄逐一往下 | 本機實跑 | ✅ |
| `pd.cut` 預設左開右閉 | 本機實跑（≤100 有 5 筆） | ✅ |
| 拆分—套用—合併出自 Wickham 2011；整齊資料三規則出自 Wickham 2014 | JSS 論文頁 | ✅ |

## 自寫元件（都在 `f-widgets.js` 最後，樣式在 `b-widgets.css` 最後）

共用：`m3ArrowKeys(el)`（焦點在 `tabindex="0"` 的舞台時，左右方向鍵切換步驟）、`m3Place(node, x, y, opacity)`、`m3NoteHtml(note)`。動畫都用 `makeStepper`（播放／暫停、上一步、下一步、重設），reduced-motion 時不自動播放、不做位移動畫。

### `m3split`（3-1）

```js
{ type: 'widget', name: 'm3split', props: { keyName: 'store', valName: 'amount', rows: [{ key: '台北', val: 120 }, …] } }
```

5 步：原表 → 上色 → 同組聚在一起 → 每組算出結果 → 合併成結果表。可切換 sum／mean／size／max，切換時停在第 3 步之後。組依鍵排序（和 pandas 相同）。

### `m3merge`（3-2）

```js
{ type: 'widget', name: 'm3merge', props: { on: 'store_id', left: { name, cols, rows }, right: { name, cols, rows } } }
```

切換 how（inner／left／outer）會重建步驟：每步掃一列左表並標出配到的右表列；outer 另有「補右表」與「依鍵排序、數字變 float」兩步。結果表含 `_merge` 欄，並顯示對應的 SQL JOIN。

### `m3melt`（3-3）

```js
{ type: 'widget', name: 'm3melt', props: { id: 'month', ids: [...], cols: [...], values: [[...]], varName: 'store', valueName: 'amount' } }
```

步驟：寬表 → 標出 id_vars → 一次搬一欄（值往下、欄名與 id 複製）。

## 給其他模組

- 新術語：groupby、拆分—套用—合併、merge、pivot table、長格式、寬格式。
- 引用：《資料庫與 SQL》1-2（GROUP BY）、2-2（JOIN）；本書 1-3（openpyxl）、5-1、5-2、5-3、6-1、7-2。
- 3-1 的 transform 程式碼示範了 2-3 提到的分組 IQR 圍欄。

---

# m4 筆記：統計思考（4-1～4-3）

查證日期：2026-12-11。

## 查證過的事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| 114 年本國籍全時受僱員工全年總薪資中位數 60.2 萬、平均數 80.6 萬，68.11% 低於平均；P10 37.0、Q1 45.0、Q3 93.6、P90 143.9 萬 | 主計總處新聞稿，2026-11-30 發布（PDF） | ✅ |
| 全體受僱員工中位數 56.6 萬、平均數 76.1 萬 | 同上 | ✅ |
| 電力及燃氣供應業 112.6／114.2 萬；電子零組件製造業 107.7／143.8 萬（中位數／平均數） | 同上，表 2 | ✅ |
| pandas `Series.std` 預設 `ddof=1`；NumPy `np.std` 預設 `ddof=0`；`[1,2,3]` 得 1.0 與 0.816 | pandas 文件（目前文件版本 3.1.2） | ✅ |
| `Series.corr(method="spearman")` 需要 SciPy；`DataFrame.corr` 的 spearman 不需要 | pandas 3.0.2 原始碼 `nanops.get_corr_func`、`frame.py` | ✅ |
| 腎結石：A 開刀 小 81/87、大 192/263、合計 273/350；B 經皮 小 234/270、大 55/80、合計 289/350 | Charig 1986（合計，PubMed 摘要）；分組數字見 Julious & Mullee 1994 | 🟡 合計 ✅；分組數字由二手來源（Simple Wikipedia、JCM 2023 社論）一致轉述，未直接讀到 1994 原文表格 |
| Anscombe 四組資料 r 約 0.816 | Anscombe 1973 | 🟡 憑公認內容，未讀原文 |
| 「這個 95% 區間有 95% 機率包含真值」是誤讀 | Greenland 等 2016，第 19 條 | ✅ |
| t 臨界值：自由度 24 為 2.0639、99 為 1.9842 | 本機 scipy.stats.t.ppf | ✅ |

## 程式碼本機驗證（Python 3.14.6、pandas 3.0.2、numpy 2.5.5）

| 範例 | 輸出 |
|---|---|
| 4-1 年薪 | mean 67.4、median 56.8、std 38.4、66% 低於平均；加一位 3000 → mean 82.0、median 56.8 |
| 4-2 混淆 | r 0.91 → 扣掉氣溫後 −0.08；改成 power 受 drinks 影響 → 0.97／0.36 |
| 4-2 腎結石 | overall 0.780／0.826；large 0.730／0.688；small 0.931／0.867 |
| 4-3 信賴區間 | μ 1376；n=25：一次區間 1035～1601，1000 次中 919 次蓋到；n=100、t 1.984：1374（1258～1489），950 次 |

Pyodide 的 numpy 是 2.4.6，`default_rng` 的 PCG64 輸出跨版本相同；頁面內實際執行結果未在 Pyodide 驗證（未驗證）。

## 自寫元件（f-widgets.js 最後，樣式在 b-widgets.css 最後）

| 名稱 | 用途 | props |
|---|---|---|
| `m4meanmed` | 拉桿調老闆月薪，點狀圖顯示平均數、中位數、標準差、低於平均人數 | `base`、`owner: {min,max,value}`、`unit`、`axisMax`、`note?` |
| `m4corr` | 散布圖：拉桿設定 ρ，按鈕加極端點、U 形、重抽；即時算 r | `n`、`rho` |
| `m4sampdist` | 逐步動畫（共用 `makeStepper`）：母體直方圖＋樣本平均數直方圖，n 可切 | `sizes`、`perStep`、`steps` |
| `m4ciwalk` | 每按一次抽 20 個 95% 區間，標出沒蓋到 μ 的，累計覆蓋率 | `n`、`t`、`rows` |

共用工具：`m4Rng(seed)`（mulberry32＋Box-Muller）、`m4Mean`、`m4Median`、`m4Sd`、`m4Corr`、`m4Population()`（虛構 5,000 戶電費，μ≈1,390、σ≈708）。

## 術語

defineTerms：平均數、中位數、標準差、分布、相關係數、因果、混淆變數、抽樣、信賴區間，另加 **辛普森悖論**、**標準誤**（附錄未分配，其他模組要用請直接 `[[ ]]`）。
引用其他模組的概念（groupby、異常值）只寫課號，沒有用 `[[ ]]`。

---

# m5 筆記：視覺化（5-1～5-3）

查證日期：2026-12-10（本機 uv 環境：Python 3.14.6、pandas 3.1.2、matplotlib 3.11.2、seaborn 0.13.2、plotly 7.2.0；另建 pandas 3.0.2＋numpy 2.4.6＋matplotlib 3.10.8 與瀏覽器版 Pyodide 相同的環境，兩邊輸出一致）

## 查證過的事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| Pyodide 314.0.8 內建 pandas 3.0.2、matplotlib 3.10.8、statsmodels 0.14.6；沒有 seaborn、plotly | cdn.jsdelivr.net/pyodide/v314.0.8/full/pyodide-lock.json | ✅ |
| PyPI 最新：seaborn 0.13.2、plotly 7.2.0、matplotlib 3.11.2 | uv 安裝結果；pypi.org | ✅ |
| plotly 7.2.0 內含 plotly.js 4.1.1（write_html cdn 版引用 cdn.plot.ly/plotly-4.1.1.min.js） | 本機實測 | ✅ |
| write_html 預設 4,828,627 bytes；include_plotlyjs='cdn' 9,344 bytes；同圖 matplotlib PNG dpi=100 31,486 bytes | 本機實測 | ✅ |
| Plotly 7：移除 engine 參數、Orca、Kaleido < 1.0；Mapbox 改 MapLibre；plotly.js 3 → 4 | plotly.com/python/v7-migration/ | ✅ |
| Kaleido 1.0 起需要已安裝的 Chrome；可用 plotly.io.get_chrome() | plotly.com/python/static-image-export/ | ✅ |
| `px.scatter_map` 為 MapLibre 版名稱 | 記憶，未開文件 | 🟡 |
| Windows：matplotlib 找到 Microsoft JhengHei（C:\Windows\Fonts\msjh.ttc），中文標題無警告 | 本機實測（font.png） | ✅ |
| macOS：PingFang TC 可用；找不到時用 Heiti TC、Arial Unicode MS | 第三方文章、未在 Mac 實測 | 未查證 |
| Cleveland & McGill 1984 判讀準確度排序（位置 > 長度 > 角度 > 面積 > 顏色） | JSTOR 2288400 | ✅（文獻） |
| 5-1、5-2 pyrun 輸出（合計 1654/1062/1012、corr 0.93、Figure Axes）與 seaborn 分組平均 | 本機實測 | ✅ |

## 自寫元件

`Widgets.m5chart`（f-widgets.js 最後；樣式 b-widgets.css「m5chart」段）

```js
{ type: 'widget', name: 'm5chart', props: {
  title, labels: ['1', …], xName: '月', unit: '萬元',
  series: [{ name, color: 'm1', values: [...] }],
  types: ['line', 'bar', 'stack'],   // 只給一種就不顯示切換按鈕
  notes: { line, bar, stack },       // 每種圖的說明（markdown）
  legendToggle: true,                // 圖例變按鈕，可隱藏系列、y 軸自動重算
} }
```

滑鼠移到圖上或聚焦後按 ← → 逐點看數值（unified hover）。bar 模式畫的是各系列的全年合計。

---

# m6 筆記：時間序列（6-1、6-2）

查證日期：2026-12-10（本機 pandas 3.1.2 與 3.0.2 兩個環境都跑過，輸出一致）

## 查證過的事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| pandas 3：`resample('M')`、`'H'` 報錯 Invalid frequency；`ME`、`MS`、`W`、`h` 正常 | 本機實測（3.0.2、3.1.2） | ✅ |
| `ME`、`QE`、`YE` 自 pandas 2.2 起取代 M、Q、Y | pandas whatsnew 2.2 / offset aliases | ✅ |
| `date_range` 建立的索引 dtype 為 `datetime64[us]` | 本機實測 | ✅ |
| `DatetimeIndex.dayofweek` 在 3.1.2 出現 Pandas4Warning，建議 `day_of_week`；3.0.2 無警告 | 本機實測 | ✅ |
| W、ME 等期末頻率預設 closed/label='right'，其他（MS、D、h）預設 left | pandas DataFrame.resample 文件 | ✅ |
| 對非日期索引 resample：TypeError「Only valid with DatetimeIndex, TimedeltaIndex or PeriodIndex…」 | 本機實測 | ✅ |
| `rolling('7D')` 預設 min_periods=1 | pandas window 文件；本機實測 | ✅ |
| `ewm(span=7).mean()` 開頭不是 NaN | pandas 文件（min_periods 預設 0） | ✅ |
| 15 分鐘電表：`resample('D', closed='right', label='left')` 每天 96 筆 | 本機實測 | ✅ |
| seasonal_decompose 用置中移動平均估趨勢；STL 處理會變化的季節性 | statsmodels 文件；FPP3 第 3 章 | ✅ |
| 6-1 週桶 sum 150/1319/1318/1287/1301/206、月合計 5581；6-2 rolling(7) 前 6 天 NaN、177.6、177.7；週日 145.6、週六 147.8 | 本機實測 | ✅ |

## 自寫元件

`Widgets.m6resample`：每天的點一個一個飛進週桶（resample('W')），可切 sum／mean／count，下方即時顯示 pandas 風格的輸出。

```js
{ type: 'widget', name: 'm6resample', props: { title, startISO: '2026-11-01', values: [...] } }
```

`Widgets.m6rolling`：視窗沿每日資料滑動，可切視窗大小與 center=True，說明列顯示算式或 NaN 原因。

```js
{ type: 'widget', name: 'm6rolling', props: { title, startISO, values: [...], windows: [3, 7], yMin: 120, yMax: 210, unit: '萬' } }
```

兩者共用 `m6Player`（上一步／播放暫停／下一步／重設、← → 鍵、reduced-motion 時不做飛行動畫、間隔放慢）。

---

# m7 筆記：溝通與規模（7-1～7-3）

查證日期：2026-12-10。下次查證：2027-03-10（Polars、DuckDB 版本變動快）。

## 查證過的事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| 資料墨水比由 Tufte 1983 年《The Visual Display of Quantitative Information》提出 | edwardtufte.com 書頁（自動抓取被 403 擋，書名與年份為常識） | 🟡 |
| Bateman et al. CHI 2010：裝飾圖理解正確率不輸、2–3 週後記憶較好；後續研究指出無關裝飾反而降低記憶 | MIT 6.859 讀物 PDF、Few (2011) 評論（WebSearch 摘要） | 🟡 |
| 紅綠色覺差異：歐洲血統男性約 8%，華人、日本男性約 4%～6.5% | Birch 2012, JOSA A（PubMed 22472762）；NEI | 🟡 |
| `ax.spines[["top","right"]].set_visible(False)` 可用 | matplotlib 3.11.2 本機實測 | ✅ |
| `jupyter nbconvert --to html --execute --no-input` 可產出不含程式碼的 HTML，圖以 base64 內嵌 | nbconvert 7.18.0 本機實測 | ✅ |
| papermill 2.7.0：`-p month 2026-10` 注入參數，產生 `injected-parameters` 格；notebook 缺 kernelspec 時會報錯 | 本機實測 | ✅ |
| make_report.py 輸出 `2026-11 營業額 1,279,248 元，比上月 -3.1%`、50,498 字元 | 本機實測（pandas 3.1.2） | ✅ |
| pandas 3.1.2（2026-11-30）、polars 2.2.0（2026-11-24）、polars 2.0.0（2026-10-06）、duckdb 2.0.1（2026-11-20）、duckdb 2.0.0（2026-10-21） | PyPI JSON API | ✅ |
| Polars 2：`collect()` 預設串流引擎、不保證 group_by／join 列順序、`melt`→`unpivot`、`how="outer"`→`"full"` | docs.pola.rs/releases/upgrade/2/ | ✅ |
| DuckDB 2.0 LTS 支援到至少 2027-10；2.0 寫的資料庫檔舊版讀不了 | duckdb.org 2026-10-21 公告 | ✅ |
| Pyodide 314.0.8 內有 polars 1.33.1、duckdb 1.5.1、pyarrow 22.0.0 | pyodide-lock.json | ✅ |
| 1,000 萬列實測（i5-12400、32 GB、Win11；三次中位數，不含 import）：查詢秒數 pandas 0.68／0.70、Polars 0.17／0.02、DuckDB 0.37／0.07；峰值 MB pandas 917／1016、Polars 555／132、DuckDB 322／101（CSV／Parquet） | 本機實測（run-da-m7m8/bench.py，psutil peak_wset） | ✅ |
| knobs 用「每格約 25 bytes」：由上面 pandas 峰值 917～1016 MB ÷ 4,000 萬格換算 | 本機實測換算 | ✅（粗估） |
| polars `explain()` 顯示 `PROJECT 3/4 COLUMNS`、`SELECTION` 在 `Csv SCAN` 內 | polars 2.2.0 本機實測 | ✅ |
| 瀏覽器內三種工具結果相同（Taichung 57,320,490） | Playwright 實測 | ✅ |

## 自寫元件（f-widgets.js 最後、b-widgets.css 最後）

- `m7declutter`：同一張折線圖，五個切換（格線外框、圓點、圖例→直接標註、其他線改灰＋事件標記、標題寫結論）、全部套用／還原；說明區列出剩下的非資料元素。props：`months`、`series [{name, values}]`、`focus`、`unit`、`yMin`、`yMax`、`yStep`、`titles {before, after}`、`event {at, label, y}`。
- `m7lazy`：逐步比較 pandas 立刻執行與 Polars lazy 計畫（用共用的 `makeStepper`，方向鍵、reduced-motion 由它處理）。props：`steps [{ code, pandas {plan, rows}, polars {plan, rows}, note }]`，plan 節點 `kind`：`done`、`plan`、`opt`、`run`。

## 其他

- 新術語：資料墨水比、Polars、DuckDB、惰性求值（m7 定義）。
- 瀏覽器測試時 duckdb wheel 曾有一次 CORS 錯誤，重跑正常，判斷是 CDN 暫時性問題。

---

# m8 筆記：速查與一頁地圖（8-1、8-2）

查證日期：2026-12-10。下次查證：2027-03-10。

## 查證過的事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| pandas 3：連鎖賦值不改原表並出現 `ChainedAssignmentError`；文字欄預設 `str` | pandas 3.1.2 本機實測、v3.0.0 版本說明 | ✅ |
| `resample` 用 `ME`、`MS`、`W`、`h`；`M`、`H` 在 pandas 3.1.2 直接報錯 | 本機實測 | ✅ |
| `dt.day_of_week` 取代 `dayofweek` | m5、m6 代理轉告；`day_of_week` 本機可用 | 🟡（棄用警告未親測） |
| Python 最新 3.15.3（2026-12-08） | endoflife.date API | ✅ |
| matplotlib 3.11.2、plotly 7.2.0、jupyterlab 4.6.7、uv 0.13.14（2026-12-10） | PyPI JSON API | ✅ |
| Pyodide 314.0.8：pandas 3.0.2、matplotlib 3.10.8、polars 1.33.1、duckdb 1.5.1 | pyodide-lock.json | ✅ |
| 遊樂場與骨架程式的輸出（shape (40, 4)、缺值 0、重複 0、台北每天多約 308 元） | 本機與 Playwright 實測 | ✅ |

## 出處欄的依據

8-1 每列的課號：已寫好的 m2、m4、m5 用 grep 確認（例如 `value_counts`、`nunique` 在 2-2，Copy-on-Write 在 2-1，`describe`、`quantile` 在 4-1，`melt` 在 5-x 與 3-3 標題）；m0、m1、m3、m6 依大綱標題對應（讀寫 1-3、選取 1-2、groupby 3-1、merge 3-2、樞紐與長寬 3-3、resample 6-1、rolling 6-2）。這幾個模組寫完後要回頭確認。

## 自寫元件

無（用 pyrun、checklist）。
