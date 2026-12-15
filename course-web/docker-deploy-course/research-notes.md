# 研究筆記：Docker 與部署（2026-12-10 查證）

本機沒有 Docker，所有 docker／compose 指令依官方文件撰寫、未實跑（課文以 unverified 區塊標示）。各模組完整筆記在 `notes/m0.md`～`notes/m8.md`，這份是合併版。

---

# m0 筆記（0-1～0-3）

查證日：2026-12-05。本機沒有 Docker、沒有 WSL：所有 docker 指令依官方文件撰寫，課文以 `unverified` 區塊標明「未實跑」。

## 查證過的事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| Docker Desktop 最新版 4.101.0（2026-11-30），內含 Engine 29.10.1 | https://docs.docker.com/desktop/release-notes/ | ✅ |
| moby（Docker Engine）最新 docker-v29.10.1（2026-11-24），Apache-2.0 | GitHub API repos/moby/moby | ✅ |
| Windows：Win11 Pro/Enterprise/Education 23H2（22631）+、Win10 22H2；WSL 2.1.5+；8 GB RAM；SLAT＋BIOS 虛擬化 | https://docs.docker.com/desktop/setup/install/windows-install/ | ✅ |
| Windows Home 是否正式支援：需求清單未列 Home，另一處說 Home 只能跑 Linux 容器 | 同上 | 🟡 官方頁面本身不一致，課文已註明 |
| 安裝精靈選 Use WSL 2 instead of Hyper-V；預設 per-user 安裝不需管理員 | 同上 | ✅ |
| `wsl --install`（系統管理員、需重開機）、`wsl --update`、`wsl --version` | https://learn.microsoft.com/en-us/windows/wsl/install | ✅（`--update`、`--version` 依 WSL 指令參考，未在該頁逐字出現 🟡） |
| macOS：目前版本與前兩個主要版本、4 GB RAM、Rosetta 2 建議但非必要 | https://docs.docker.com/desktop/setup/install/mac-install/ | ✅ |
| Mac 的 VMM：Docker VMM（Apple Silicon）、Apple Virtualization framework；HyperKit 已淘汰 | https://docs.docker.com/desktop/features/vmm/ | ✅ |
| 授權：小公司 = 少於 250 人「且」營收少於 1,000 萬美元免費；政府機關要付費 | https://docs.docker.com/subscription/desktop-license/ | ✅ |
| 價格（每人每月）：Pro 9（年）/11（月）、Team 15（年）/16（月）、Business 24（年） | https://www.docker.com/pricing/ | ✅ |
| winget ID `Docker.DockerDesktop`（4.101.0 已收錄） | winget-pkgs manifests/d/Docker/DockerDesktop | ✅（未實際安裝） |
| Homebrew cask `docker-desktop`（舊名 docker），版本 4.101.0 | https://formulae.brew.sh/api/cask/docker-desktop.json | ✅（未實際安裝） |
| OrbStack：Free 非商業；Pro 每人每月 8 美元（年 96）；macOS（cask 只有 macOS） | https://orbstack.dev/pricing、Homebrew cask orbstack 2.2.5 | ✅ 價格／🟡「只支援 macOS」由 cask 推論 |
| Colima：MIT、macOS＋Linux、`brew install colima`、需另裝 docker CLI；最新 v0.10.3（2026-06-04） | https://github.com/abiosoft/colima、GitHub API | ✅ |
| Podman Desktop：Apache-2.0、Win/Mac/Linux；v1.31.0（2026-11-18） | https://podman-desktop.io/、GitHub API | ✅ |
| Rancher Desktop：Apache-2.0、SUSE、Win/Mac/Linux、可選引擎；v1.25.0（2026-11-05） | https://rancherdesktop.io/、GitHub API | ✅ |
| hello-world 輸出開頭兩行 | https://hub.docker.com/_/hello-world | ✅ |
| `toSorted` 在 Node 18 不存在、Node 20 起有 | MDN；本機 Node 22.13.1 實跑 report.js 輸出正確 | ✅（Node 18 的錯誤訊息未實跑，依 V8 一般錯誤格式 🟡） |
| `docker context ls`／`use` | Docker CLI 參考 | 🟡 未另開頁面查證，指令本身長期存在 |
| 「啟動秒級、大小幾十到幾百 MB」等量級 | 一般常識，課文已標「常見量級」 | 🟡 |

## 自寫元件（f-widgets.js 末段「模組 0、1 的互動元件」）

| 名稱 | 用法 |
|---|---|
| `m0drift` | `props: { items: [{ label, laptop, server, fix: 'image'|'outside'|'host', why }] }`；點選差異項，依三類分組顯示 |
| `m0stack` | `props: { apps }`；切換虛擬機／容器／Docker Desktop 三種分層，拉桿 1–4 個應用，顯示完整作業系統份數 |
| `m0tool` | `props: { tools: [{ name, os: ['win','mac'], paidAt: 'big'|'commercial'|null, license, note }] }`；選系統與用途，列出工具與是否付費 |

樣式在 `b-widgets.css` 末段（`.m0d-*`、`.m0s-*`、`.m0t-*`）。另外加了一條覆寫：`:is(.m0s, .m0t, .m1l, .m1p, .m1x) .btn[aria-pressed="true"] { color: var(--on-color); }`，因為共用的 `.jw .btn[aria-pressed]` 把字變成 `--bg`（白字壓在黃底上）。其他代理的 `.jw` 元件也會遇到同樣問題。

## 術語

defineTerms：容器、Docker、虛擬機、核心（新增，非分配表）、Docker Desktop、WSL 2。
共用圖工具 `m0Box`、`m0Marker`、`m0Line` 定義在 m0.html 頂層，m1.html 也使用。

## 下次重新查證

2027-03：Docker Desktop 版本、價格、授權門檻、Windows 系統需求（Home 是否列入）、各替代品版本與 OrbStack 價格。

---

# m1 筆記（1-1～1-3）

查證日：2026-12-05。本機沒有 Docker：所有 docker 指令依官方文件撰寫，課文以 `unverified` 區塊標明「未實跑」，終端機輸出寫明「示意」。

## 查證過的事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| nginx 官方 image：stable 1.30（1.30.8）、mainline 1.31（1.31.10） | Docker Hub API library/nginx tags（2026-11-26 更新） | ✅ |
| node 官方 image 有 `22-alpine` tag | Docker Hub API library/node tags | ✅ |
| 容器狀態：created、restarting、running、removing、paused、exited、dead；`docker ps` 預設只列 running | https://docs.docker.com/reference/cli/docker/container/ls/ | ✅ |
| 重啟策略 no／on-failure[:max-retries]／always／unless-stopped 的行為；跑滿 10 秒才生效；手動 stop 時忽略；on-failure 在 daemon 重啟時不拉起 | https://docs.docker.com/engine/containers/start-containers-automatically/ | ✅ |
| `--rm` 不能和 `--restart` 一起用 | https://docs.docker.com/reference/cli/docker/container/run/ | ✅ |
| `-p` 格式 `[host IP:]host:container[/protocol]`；不寫 IP 預設 0.0.0.0；會繞過 UFW | 同上與 port publishing 頁 | ✅ |
| Docker Hub 拉取限制：文件頁＝未登入 100／6 小時、Personal 200／6 小時；定價頁＝Personal 100／小時 | https://docs.docker.com/docker-hub/usage/pulls/、https://www.docker.com/pricing/ | 🟡 兩頁不一致，課文已寫明 |
| `docker logs` 選項 -f、-n/--tail、--since、--until、-t；讀 stdout、stderr | https://docs.docker.com/reference/cli/docker/container/logs/ | ✅ |
| 預設 logging driver 是 json-file、預設不輪替；建議 local driver | https://docs.docker.com/engine/logging/configure/ | ✅ |
| `docker exec` 只在主程式（PID 1）執行時可用；在預設工作目錄；容器重啟後不會重跑 | https://docs.docker.com/reference/cli/docker/container/exec/ | ✅ |
| `docker system prune` 預設刪：停止的容器、沒用的網路、dangling image、建置快取；-a 刪所有沒用的 image；--volumes 刪匿名 volume；會詢問 y/N；沒有 dry-run | https://docs.docker.com/reference/cli/docker/system/prune/ | ✅ |
| `docker volume prune` 預設只刪匿名 volume，`-a` 才含具名（API 1.42+） | https://docs.docker.com/reference/cli/docker/volume/prune/ | ✅ |
| 停止的容器仍算「在用」image 與 volume；system prune 先刪容器再刪 image | Docker pruning 文件的一般說明 | 🟡 依文件推論，m1prune 元件依此實作 |
| `docker system df` 分 Images、Containers、Local Volumes、Build Cache 並列 RECLAIMABLE | Docker CLI 參考 | 🟡 未另開頁面逐字核對 |
| `docker builder prune`、`docker update --restart`、`--entrypoint` | Docker CLI 參考 | 🟡 指令長期存在，未另開頁面核對 |
| copy-on-write、層共用 | https://docs.docker.com/engine/storage/drivers/ | ✅ |

## 自寫元件

| 名稱 | 用法 |
|---|---|
| `m1life` | `props: {}`；容器生命週期動畫：3 種情境（當掉、正常結束、手動停止＋Docker 重啟）× 4 種重啟策略，步驟由 `m1LifeSteps()` 依官方規則產生；共用 `makeStepper`（上一步／播放／下一步／重設、方向鍵、reduced-motion 不自動播放），焦點框用 CSS transform 移動，reduced-motion 時無過場 |
| `m1ports` | `props: { listen, cases: [{ label, cmd, map: { ip, host, cport } | null, local, lan, note }] }`；切換 -p 寫法，畫埠對應圖並顯示本機／區網能否連 |
| `m1prune` | `props: { items: [...], cmds: [{ cmd, rule, note }] }`；rule 為 `M1_PRUNE_RULES` 的鍵（container、image、imageAll、volume、system、systemAll），只預覽不刪 |

樣式：`b-widgets.css` 末段 `.m1l-*`、`.m1p-*`、`.m1x-*`。390px 截圖已檢查（scratchpad/run-m0m1/*.png）。

## 術語

defineTerms：image、container、registry、tag、docker run、埠對應，另新增 docker exec、prune（1-3 用）。
課文引用其他模組時只寫課號（例如「volume（3-1）」「環境變數（4-1）」），沒有用其他模組的 `[[術語]]`，避免缺漏。

## 下次重新查證

2027-03：Docker Hub 拉取限制（兩頁不一致）、nginx tag 版本。

---

# 模組 2 筆記：寫 Dockerfile（2-1～2-3）

查證日期：2026-12-05。本機沒有 Docker（也沒有 WSL），所有 docker 指令與 Dockerfile **依官方文件撰寫，未實跑**；課文已用 `unverified` 區塊標出。

## 查證過的事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| node 官方 image 的 Node 26 tag：`26`（trixie）、`26-slim`、`26-alpine`，26.14.0 為目前版本 | https://hub.docker.com/_/node | ✅ |
| 壓縮後大小（amd64，tag 更新於 2026-12-01）：node:26 446.1 MB、26-slim 86.8 MB、26-alpine 63.0 MB | Docker Hub API `hub.docker.com/v2/repositories/library/node/tags/<tag>` | ✅（數字會隨每次重建變動） |
| nginx:alpine 壓縮後約 28.8 MB（2-3 深入思考題寫「約 29 MB」） | Docker Hub API | ✅ |
| slim 只含跑 Node 需要的東西；alpine 用 musl libc，可能有相容問題 | https://hub.docker.com/_/node | ✅ |
| hello-api 的正式套件 node_modules 2.7 MB；加上 typescript、@types/node 後 37.0 MB（開發套件 34.3 MB，其中 @typescript 原生編譯器 28 MB） | 2026-12-05 在暫存目錄 `npm install` 實測（Windows） | 🟡 Linux 版大小未實測 |
| 一層變了，後面所有層都要重建 | https://docs.docker.com/build/cache/ | ✅ |
| 先複製套件清單再安裝、最後複製原始碼；`.dockerignore`；`RUN --mount=type=cache,target=/root/.npm` | https://docs.docker.com/build/cache/optimize/ | ✅ |
| `apt-get update` 單獨一行會造成快取問題，要和 install 合併 | https://docs.docker.com/build/building/best-practices/ | ✅ |
| CMD 建議用 exec form；固定 digest 的取捨（安全更新不會自動進來） | https://docs.docker.com/build/building/best-practices/ | ✅ |
| `EXPOSE` 不會真的發布 port；`RUN` 快取不會自動失效，可用 `--no-cache` | https://docs.docker.com/reference/dockerfile/ | ✅ |
| 只有 `RUN`、`COPY`、`ADD` 產生有內容的層，其他指令只改設定（`docker history` 顯示 0 大小） | 官方快取頁寫「每個指令對應一層」，未明列哪些是 metadata | 🟡 業界通說，官方文件未逐條寫明 |
| build context 是 `docker build` 最後的路徑參數；`.dockerignore` 排除檔案 | https://docs.docker.com/build/concepts/context/ | ✅ |
| node image 內建 `node` 使用者（uid 1000）；直接 `CMD ["node", ...]` 不透過 npm start | https://github.com/nodejs/docker-node/blob/main/docs/BestPractices.md | ✅ |
| 多階段：`FROM … AS 名稱`、`COPY --from`、`--target`；BuildKit 只建目標需要的階段 | https://docs.docker.com/build/building/multi-stage/ | ✅ |
| 官方 Go 範例 `golang:1.26` → `FROM scratch` | 同上 | ✅ |
| BuildKit 是 Docker Desktop 與 Docker Engine 的預設 builder | https://docs.docker.com/build/buildkit/ | ✅（官方頁未寫從哪一版開始） |
| Docker Engine 最新版 29.10.1（2026-11-24） | https://docs.docker.com/engine/release-notes/ | ✅（課文未使用，留給 m0 參考） |
| 建置輸出格式（`#3 CACHED`、`DONE 20.0s`）與秒數 | 模擬器自訂 | 示意，課文已標 |

## 自寫元件（在 `src/f-widgets.js` 最後、樣式在 `src/b-widgets.css` 最後）

- `m2Player(el, getCount, draw, { interval })`：模組 2、3 共用的逐步播放器（上一步／播放／下一步／重設、方向鍵、reduced-motion 時停用自動播放）。搭配 `stepperControls()` 的按鈕。
- `m2layers`：點一行 Dockerfile 當作「變了」，顯示沿用快取／重建與秒數，並可逐步播放建置輸出。
  ```js
  { type: 'widget', name: 'm2layers', props: { title, variants: [{ label, lines: [{ code, sec, layer, note }], edits: [{ label, line }] }], start: { variant, line } } }
  ```
- `m2size`：堆疊長條比較幾種建法的 image 大小，點一條看內容。
  ```js
  { type: 'widget', name: 'm2size', props: { title, unit: 'MB', builds: [{ label, parts: [{ label, mb, color }], inside: [...], note }], caption } }
  ```

## 定義的術語

Dockerfile、基底 image、層、建置快取、多階段建置。

---

# 模組 3 筆記：資料、網路與 Compose（3-1～3-3）

查證日期：2026-12-05。本機沒有 Docker，所有 docker／docker compose 指令**依官方文件撰寫，未實跑**；課文已用 `unverified` 區塊標出。compose.yaml 已用 npm `yaml@2` 解析，並用官方 compose-spec JSON schema（ajv）驗證通過。

## 查證過的事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| volume 在容器刪除後仍保留；`-v` 與 `--mount` 寫法；`docker volume create/ls/inspect/rm` | https://docs.docker.com/engine/storage/volumes/ | ✅ |
| 空 volume 掛到有檔案的資料夾，原有檔案會先複製進 volume | 同上 | ✅ |
| `docker volume prune` 預設只刪匿名 volume，`-a` 連 named volume | https://docs.docker.com/reference/cli/docker/volume/prune/ | ✅ |
| bind mount 會遮住容器原有檔案；`ro`；`-v` 會自動建主機資料夾，`--mount` 預設報錯 | https://docs.docker.com/engine/storage/bind-mounts/ | ✅ |
| Docker Desktop WSL 2：bind mount 的檔案放 Linux 檔案系統較快 | https://docs.docker.com/desktop/features/wsl/best-practices/ | ✅ |
| postgres 18 以上 VOLUME 改為 `/var/lib/postgresql`（17 以前 `/var/lib/postgresql/data`）；`POSTGRES_PASSWORD` 必填 | https://hub.docker.com/_/postgres | ✅ |
| `postgres:19` = `latest`（2026-11-26 更新） | Docker Hub API | ✅ |
| `--env 名稱` 不給值時從本機環境帶入 | https://docs.docker.com/reference/cli/docker/container/run/ | ✅ |
| 自建 bridge 網路可用名稱解析，預設 bridge 只能用 IP，`--link` 是舊做法 | https://docs.docker.com/engine/network/drivers/bridge/ | ✅ |
| `-p` 預設聽所有介面，可限制在 127.0.0.1 | https://docs.docker.com/desktop/features/networking/ | ✅ |
| 發布的 port 會繞過 ufw | https://docs.docker.com/engine/network/packet-filtering-firewalls/ | ✅ |
| `host.docker.internal` 在 Docker Desktop 上連回主機 | https://docs.docker.com/desktop/features/networking/networking-how-tos/ | ✅ |
| Linux 上要加 `--add-host=host.docker.internal:host-gateway` | 僅第三方來源 | 🟡 課文已標「未查證官方文件」 |
| Compose 建立 `<專案>_default` 網路、服務用名稱互連、容器之間用 CONTAINER_PORT | https://docs.docker.com/compose/how-tos/networking/ | ✅ |
| 預設檔名 `compose.yaml`（亦支援 `docker-compose.yml`） | https://docs.docker.com/compose/intro/compose-application-model/ | ✅ |
| `version:` 已過時，寫了會有警告 | https://docs.docker.com/reference/compose-file/version-and-name/ | ✅ |
| `depends_on` 長寫法：`service_started`／`service_healthy`／`service_completed_successfully`、`restart`、`required` | https://docs.docker.com/reference/compose-file/workload-spec/ | ✅ |
| Compose 預設只等容器 running，不等 ready；`pg_isready` 健康檢查範例 | https://docs.docker.com/compose/how-tos/startup-order/ | ✅ |
| HEALTHCHECK 預設：interval 30s、timeout 30s、start-period 0s、start-interval 5s、retries 3 | https://docs.docker.com/reference/dockerfile/#healthcheck | ✅ |
| `${VAR:?err}`、`$$` | https://docs.docker.com/reference/compose-file/interpolation/ | ✅ |
| 專案資料夾的 `.env` 自動用於變數替換 | https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/ | ✅ |
| `docker compose down` 預設不刪 named volume，`-v` 才刪 | https://docs.docker.com/reference/cli/docker/compose/down/ | ✅ |
| `m3compose` 時間軸的秒數、`ECONNREFUSED` 訊息、`m3volume` 的錯誤訊息 | 自訂 | 示意，課文已標 |

## 自寫元件（`src/f-widgets.js` 最後）

- `m3volume`：切換「不掛／named volume／bind mount」，按寫入、刪容器、重建、刪 volume，看資料在哪。
  ```js
  { type: 'widget', name: 'm3volume', props: { title, modes: [{ id: 'none'|'volume'|'bind', label, run }], rmVolume } }
  ```
- `m3net`：選「從哪裡連」×「連哪個位址」，顯示連不連得到與原因。
  ```js
  { type: 'widget', name: 'm3net', props: { title, setup, froms: [{ label }], targets: [{ label }], results: [[{ ok, why }]] } }
  ```
- `m3compose`：`docker compose up` 的啟動順序逐步播放，可切換情境（短寫法 vs `service_healthy`）。用 `m2Player`。
  ```js
  { type: 'widget', name: 'm3compose', props: { title, services: ['db', 'api'], scenarios: [{ label, steps: [{ t, states: { db: 'healthy' }, log, note }] }] } }
  ```
  狀態值：created、starting、healthy、running、unhealthy、exited、restarting。

## 定義的術語

volume、bind mount、Docker 網路、Compose。使用其他模組的術語：image、container、埠對應（m1）、環境變數（m4）。

## 給其他模組

- 3-3 提到 4-1（秘密）、4-2（重啟策略）、6-1（CI 快取、registry）、7-2（備份）、7-3（非 root）。
- 3-2 深入提到 5-2 會再談 ufw 與 Docker 發布的 port。

---

# m4 筆記：設定、健康與自架服務（4-1～4-3）

查證日：2026-12-10（n8n 版本）、2026-12-05（Docker 文件）。本機沒有 Docker：所有 docker／compose 指令與設定檔依官方文件撰寫，未實跑；YAML 以 npm `yaml` 解析通過；`config.mjs`、`server.js`、HEALTHCHECK 的 `node -e` 指令有在 Node.js 22 實際執行。

## 查證過的事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| Compose 環境變數優先順序：`run -e` > environment／env_file（含替換）> environment > env_file > Dockerfile ENV | https://docs.docker.com/compose/how-tos/environment-variables/envvars-precedence/ | ✅ |
| `.env` 只做 compose.yaml 替換，本身不會進容器 | 同上 | ✅ |
| Compose secrets 掛在 `/run/secrets/<name>`；只有宣告的服務看得到；官方 image 支援 `_FILE` 慣例 | https://docs.docker.com/compose/how-tos/use-secrets/ | ✅ |
| 建置秘密：`docker build --secret id=…,env=…`、`RUN --mount=type=secret,id=…,env=…`；預設 `/run/secrets/<id>`；build args 與 ENV 會留在 image | https://docs.docker.com/build/building/secrets/ | ✅ |
| HEALTHCHECK 預設 interval 30s、timeout 30s、start-period 0s、start-interval 5s、retries 3；exit 0／1，2 保留；輸出只存前 4096 bytes | https://docs.docker.com/reference/dockerfile/#healthcheck | ✅ |
| 重啟策略 no／on-failure[:max]／always／unless-stopped；on-failure 在 daemon 重啟時不啟動；要先跑滿 10 秒才算成功啟動；手動 stop 後暫時失效 | https://docs.docker.com/engine/containers/start-containers-automatically/ | ✅ |
| 重啟延遲 100 ms 起加倍、上限 1 分鐘，跑滿 10 秒重設 | https://docs.docker.com/reference/cli/docker/container/run/#restart | ✅ |
| depends_on `condition: service_healthy`、`restart: true` | https://docs.docker.com/compose/how-tos/startup-order/ | ✅ |
| 單機 Docker 不會因 unhealthy 重啟，只有 Swarm 服務會替換 | Docker 社群論壇（課文標「僅第三方來源」） | 🟡 |
| n8n Compose 官方範本：Traefik、`.env`（DOMAIN_NAME、SUBDOMAIN、GENERIC_TIMEZONE、SSL_EMAIL）、`127.0.0.1:5678:5678`、n8n_data、traefik_data、local-files | https://docs.n8n.io/hosting/installation/server-setups/docker-compose/ | ✅ |
| `N8N_WEBHOOK_URL` 從 2.30.0 起，舊版用 `WEBHOOK_URL` | 同上 | ✅ |
| 更新：`docker compose pull`、`down`、`up -d`；固定版本 `n8nio/n8n:<版本>` | https://docs.n8n.io/hosting/installation/docker/ | ✅ |
| 加密金鑰第一次啟動自動產生、存在 `~/.n8n`；環境變數與設定檔不一致會 `Mismatching encryption keys` 拒絕啟動 | https://docs.n8n.io/hosting/configuration/configuration-examples/encryption-key/（加社群討論） | ✅／🟡 |
| 2026-12-10：n8n 最新穩定 3.5.6、beta 3.6.1、2.x 2.50.9 | https://github.com/n8n-io/n8n/releases | ✅ |
| 課文另加 `N8N_ENCRYPTION_KEY` 進官方範本、Traefik image 未固定版本（照官方範本） | 本課自行調整，課文已標示 | — |
| `postgres:17` 的資料路徑 `/var/lib/postgresql/data` | 未另外查證（常見寫法） | 未查證 |

下次查證：2027-03（n8n 版本號）。

## 自寫元件

- `Widgets.m4env`：環境變數來源的優先順序。props：`{ name, on: [id], sources: [{ id, label, code, value|null, group?, note }] }`，sources 由高到低排；同 `group` 互斥。
- `Widgets.m4health`：健康檢查與重啟策略逐步模擬（10 步、4 種策略切換）。props：`{ policy? }`。事件內容寫在 `m4hSteps(policy)`。
- `m4StepKeys(el, player, getStep)`：元件本體取得焦點時的左右方向鍵（`m4health`、`m5proxy` 共用）。
- 樣式在 `b-widgets.css` 最後的 m4env／m4health 段。

## 術語

defineTerms：環境變數、Docker secrets、健康檢查、重啟策略。4-3 的 define 另加「n8n 加密金鑰」。

---

# m5 筆記：部署到網路上（5-1～5-3）

價格查證日：2026-12-10（Render、Railway、Fly.io、Hetzner、DigitalOcean 重新確認，與 12-05 相同）。本機沒有 Docker、VPS、PaaS 帳號：Caddyfile、compose.yaml、ufw、fly.toml、平台步驟都依官方文件撰寫，未實跑；YAML、TOML 以解析器確認；5-3 的 `server.js` 有在 Node.js 實際執行。

## 查證過的事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| Hetzner CPX02：1 vCPU、1 GB、20 GB NVMe、20 TB 流量；德國 €6.49、赫爾辛基 €5.49（未稅，標示含 IPv4） | https://www.hetzner.com/cloud/regular-performance/ | ✅（IPv4 是否含在內為頁面標示推定） |
| DigitalOcean Basic：$4（512 MiB）、$6（1 GiB）、$12（2 GiB）、$24（4 GiB）、$48（8 GiB），含 500 GiB 起流量 | https://www.digitalocean.com/pricing/droplets | ✅ |
| Render：Hobby $0；512 MB instance $7、2 GB $25；Hobby 含 5 GB 流量，超過 $0.15/GB；免費 Postgres 1 GB、30 天到期 | https://render.com/pricing、https://render.com/docs/free | ✅ |
| Render 免費服務：15 分鐘無流量休眠、喚醒約 1 分鐘、每月 750 小時、無永久硬碟 | https://render.com/docs/free | ✅ |
| Render `PORT` 預設 10000、需綁 0.0.0.0；環境變數會當 build args 傳入 | https://render.com/docs/environment-variables、https://render.com/docs/docker | ✅（PORT 來自搜尋摘要） |
| Railway：Hobby $5 含 $5 用量；RAM $10/GB‧月、CPU $20/vCPU‧月、流量 $0.05/GB | https://railway.com/pricing | ✅ |
| Railway 根目錄 Dockerfile 自動使用、`RAILWAY_DOCKERFILE_PATH` | https://docs.railway.com/builds/dockerfiles | 🟡（搜尋摘要） |
| Fly.io：shared-cpu-1x 256MB $2.19、512MB $3.69、1GB $6.70；流量北美歐洲 $0.02/GB；專用 IPv4 $2；加卡後每月 $5 用量 | https://docs.fly.io/about/pricing | ✅ |
| fly.toml `[http_service]` 鍵名與預設值（internal_port 8080、auto_stop_machines "off"／"stop"／"suspend"） | https://docs.fly.io/reference/configuration/ | ✅ |
| Cloud Run Tier 1 免費額度：180,000 vCPU 秒、360,000 GiB 秒、200 萬次請求 | https://cloud.google.com/run/pricing | 🟡（搜尋摘要，頁面本身未完整讀到） |
| Caddy 自動 HTTPS 條件、預設 Let's Encrypt＋ZeroSSL、HTTP-01 與 TLS-ALPN | https://caddyserver.com/docs/automatic-https | ✅ |
| reverse_proxy 預設加 X-Forwarded-For／Proto／Host | https://caddyserver.com/docs/caddyfile/directives/reverse_proxy | ✅ |
| caddy image：`/data`、`/config`、建議掛 `/etc/caddy` 資料夾、`443/udp`、tag `2` 存在（2.11.9） | https://hub.docker.com/_/caddy | ✅ |
| Docker 發佈的埠繞過 ufw | https://docs.docker.com/engine/network/packet-filtering-firewalls/ | ✅ |
| Let's Encrypt classic 90 天（預設）、tlsserver 45 天；BR 上限 2027-03-15 起 100 天、2029-03-15 起 47 天 | https://letsencrypt.org/docs/profiles/ | ✅ |
| Caddy 轉址用的狀態碼 | 未查到，課文只寫「回一個轉址」 | 未查證 |

5-1 試算的假設：VPS 加 0.5 GB 系統開銷；Railway 每服務平均 0.05 vCPU；Fly.io 未扣 $5 額度；Render 1 GB 需求用 2 GB instance（$25）。note 由 compute 動態產生，預設值結果：VPS $12、Render $16.25、Railway $13、Fly.io $7.78（node 驗算）。5-3 試算預設：2 服務 × 14 小時 × 31 天 = 868 小時，第 27 天用完。

下次查證：2027-03。

## 自寫元件

- `Widgets.m5proxy`：請求經過 DNS、Caddy（TLS 終結）、app 的逐步動畫。props：`{ steps: [{ at: 'browser'|'mid1'|'caddy'|'mid2'|'app', node: 'dns'|'browser'|'caddy'|'app', tag, secure, note }] }`。封包用 CSS transform 移動，reduced-motion 時不做過場。
- 方向鍵：`m4StepKeys`（定義在 m4health 旁）。

## 術語

defineTerms：VPS、PaaS、Serverless、反向代理、HTTPS、TLS 憑證、網域（6-2 用到的 [[反向代理]] 已定義）。

---

# m6 筆記：CI/CD（6-1、6-2）

查證日期：2026-12-05。本機沒有 Docker，所有 docker、compose、workflow 都依官方文件撰寫，未實跑。

## 查證過的事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| Docker 官方範例用 `docker/login-action@v4`、`setup-buildx-action@v4`、`build-push-action@v7`；job 需要 `packages: write` | https://docs.docker.com/build/ci/github-actions/push-multi-registries/ | ✅ |
| `docker/metadata-action@v6` 與 tags 寫法（type=ref、semver、sha） | https://docs.docker.com/build/ci/github-actions/manage-tags-labels/ | ✅ |
| `type=sha` 預設前綴 `sha-`、7 碼；`latest=auto` 只在 tag／semver 類事件產生；image 名稱自動轉小寫 | https://github.com/docker/metadata-action | ✅ |
| `cache-from: type=gha`、`cache-to: type=gha,mode=max` | https://docs.docker.com/build/ci/github-actions/cache/ | ✅ |
| GitHub 範例用 `actions/checkout@v6`；官方建議把 action 釘在 commit SHA | https://docs.github.com/en/actions/tutorials/publish-packages/publish-docker-images | ✅ |
| GHCR 首次推送預設私有；workflow 用 GITHUB_TOKEN 推送會自動連結 repo；只接受 PAT（classic）登入，`read:packages` | https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry | ✅ |
| 公開套件免費；容器 image 儲存與流量目前不收費，改變前至少提前一個月通知 | https://docs.github.com/en/billing/concepts/product-billing/github-packages | ✅ |
| 2026-03-19 trivy-action 77 個 tag 中 76 個被改指惡意 commit；建議 SHA 釘選、輪換秘密 | https://github.com/aquasecurity/trivy/security/advisories/GHSA-69fq-xp46-6x23 | ✅ |
| `docker compose up` 在設定或 image 改變時先停再重建（保留 volume）；`--wait`、`--wait-timeout` | https://docs.docker.com/reference/cli/docker/compose/up/ | ✅ |
| Compose 規格有 `deploy.update_config`／`rollback_config`（order start-first/stop-first），但文件沒說單機 compose 是否實作 | https://docs.docker.com/reference/compose-file/deploy/ | 🟡（實作範圍未寫明） |
| Swarm `docker service update --update-order`、`--update-failure-action rollback`、`--rollback` | https://docs.docker.com/reference/cli/docker/service/update/ | ✅ |
| `caddy reload --config` 套用新設定；官方要求不要停機改設定 | https://caddyserver.com/docs/command-line | ✅ |
| PR 事件的 `pr-12`、sha 值 | metadata-action README | 🟡 widget 內標「示意」 |
| `docker compose ps --status running --services` 的輸出格式 | 未查官方頁 | 未查證（課文已請讀者先確認） |
| `sed -i` 換 inode 使單檔 bind mount 看不到新內容 | 一般 Linux 行為 | 🟡 未附官方來源 |

## 檢查

- `compose.yaml`、workflow、deploy job 片段：npm `yaml` 套件（merge: true）解析通過。
- `deploy.sh`、`switch.sh`：`bash -n` 通過；用假的 `docker` 指令在暫存目錄模擬兩次部署，藍綠交替、Caddyfile 與 live-color、deploy-history.log 皆正確。

## 自寫元件

- `Widgets.m6ci`（f-widgets.js）：workflow 逐步播放。props：`{ image, steps: [{ id, name, note }], events: [{ label, trigger, skip: [stepId | 'push'], tags: [], notes: { stepId: text }, done }] }`。`skip` 含 `'push'` 時最後顯示「不推送」。tag 在 id 為 `meta` 的步驟出現、推送在 `build` 步驟之後。
- `Widgets.m6deploy`：重建／滾動／藍綠 × v2 正常／有 bug 的流量動畫。props：`{}`，劇本由 `m6Frames(mode, isGood)` 產生。
- 共用 `m6FrameStepper(el, draw, interval)`：和 `makeStepper` 一樣的控制（播放／暫停／上一步／下一步／重設、方向鍵、reduced-motion 不自動播放），但可用 `load(count)` 換關卡數。m7 也可用。
- 樣式：b-widgets.css 最後的 `.m6ci-*`、`.m6dp-*`。

## 術語

m6 定義：CI、CD、CI/CD、回滾、藍綠部署、滾動部署（滾動部署為新增）。
引用他模組：image、tag、registry、Dockerfile、建置快取、健康檢查、Compose、反向代理（m5，寫完前 audit 會顯示缺漏）。

---

# m7 筆記：維運（7-1～7-3）

查證日期：2026-12-05。本機沒有 Docker，所有指令、Dockerfile、compose 都依官方文件撰寫，未實跑。

## 查證過的事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| 預設日誌驅動程式 json-file、預設不輪替；建議 local | https://docs.docker.com/engine/logging/configure/ | ✅ |
| local 驅動程式預設 max-size 20m、max-file 5、壓縮，約 100MB／容器 | https://docs.docker.com/engine/logging/drivers/local/ | ✅ |
| `docker stats --no-stream` 與欄位；Windows 不顯示 MEM %、PIDS | https://docs.docker.com/reference/cli/docker/container/stats/ | ✅ |
| `docker logs --tail -f --since` | https://docs.docker.com/reference/cli/docker/container/logs/ | 🟡 常用參數，未逐項開頁核對 |
| Uptime Kuma：`louislam/uptime-kuma:2`、埠 3001、`/app/data`；Docker Hub 建議 tag `2`、不建議 latest | https://github.com/louislam/uptime-kuma 、https://hub.docker.com/r/louislam/uptime-kuma | ✅（Hub 資訊來自搜尋摘要 🟡） |
| volume 備份：`docker run --rm … tar` | https://docs.docker.com/engine/storage/volumes/ | ✅ |
| Dependabot 支援 docker、docker-compose、github-actions | https://docs.github.com/en/code-security/dependabot/ecosystems-supported-by-dependabot/supported-ecosystems-and-repositories | ✅ |
| containrrr/watchtower 2025-12-17 封存 | https://github.com/containrrr/watchtower（搜尋結果引用 GitHub 封存標示） | 🟡 |
| PostgreSQL 主版本資料格式不相容，要 dump/restore 或 pg_upgrade；pg_dump 運作中一致 | https://www.postgresql.org/docs/current/app-pgdump.html | 🟡 一般知識，主版本部分未開頁核對 |
| Windows PowerShell 5.1 的 `>` 會重新編碼原生程式輸出 | 一般知識 | 🟡 課文寫「可能」 |
| Docker 建議 USER 非 root、最小基底、digest 釘選、`--pull` 重建 | https://docs.docker.com/build/building/best-practices/ | ✅ |
| 官方 node image 內建 uid 1000 的 node 使用者；有 node:26 系列 tag | https://github.com/nodejs/docker-node/blob/main/docs/BestPractices.md | ✅ |
| Node 26 為 LTS（最新 LTS 26.14.0） | https://nodejs.org/en/about/previous-releases | ✅ |
| distroless 以 Debian 13 為基礎，有 nodejs22／24／26-debian13 與 nonroot tag | https://github.com/GoogleContainerTools/distroless | ✅ |
| distroless nodejs 的 ENTRYPOINT 是 node（CMD 只寫腳本路徑） | distroless nodejs README | 🟡 未開頁核對 |
| Docker Hardened Images 以 Apache 2.0 免費、要 `docker login dhi.io`；2026-03 改名 DHI Community | https://www.docker.com/blog/docker-hardened-images-for-every-developer/ | 🟡（搜尋摘要） |
| Compose：read_only、cap_drop、security_opt no-new-privileges、tmpfs | https://docs.docker.com/reference/compose-file/container-spec/ | ✅ |
| `docker scout cves --only-severity --only-fixed --exit-code` | https://docs.docker.com/reference/cli/docker/scout/cves/ | ✅ |
| Docker Scout 個人方案 1 個 repository | https://docs.docker.com/scout/ | ✅ |
| trivy-action README 範例 `v0.36.0`，輸入 image-ref、exit-code、ignore-unfixed、severity | https://github.com/aquasecurity/trivy-action | ✅ |
| `trivy image --severity --ignore-unfixed` CLI 參數 | trivy 文件頁未列 | 未查證（課文請讀者以 `--help` 為準） |
| Trivy 供應鏈攻擊（CVE-2026-33634）：v0.69.4 惡意、76/77 tag 被改、安全版本 v0.69.3 與 trivy-action v0.35.0 | https://github.com/aquasecurity/trivy/security/advisories/GHSA-69fq-xp46-6x23 | ✅ |

## 檢查

- 所有 YAML（compose 節錄、dependabot、workflow 片段）以 npm `yaml` 解析通過；bash 片段 `bash -n` 通過。
- knobs 的 note 由 compute 依目前拉桿值算出，預設值：7-1 每天約 33 MB、30 天約 989 MB；7-2 RPO 24 小時、最舊 7 天前、本機 3.4 GB、含異地 6.8 GB。

## 自寫元件

- `Widgets.m7harden`（f-widgets.js）：選基底 image ＋勾選執行設定，列出攻擊者還能做的 7 件事。props：`{ bases: [{ id, label, shell, pkg, tools }] }`（shell／pkg／tools 空字串代表沒有）。設定清單在 `M7_HARDEN_OPTS`，判斷在 `m7HardenRows`。樣式 `.m7hd-*`。
- 7-1、7-2 用既有的 `knobs`。

## 術語

m7 定義：監控、日誌、3-2-1 備份、RPO、CVE、image 掃描、非 root 使用者、最小 image（3-2-1 備份、RPO、CVE 為新增）。
引用他模組：image、volume、Dockerfile、核心（m0）。

## 下次重新查證（建議 2027-03）

trivy-action 版本、Docker 官方 action 主版本、GHCR 計費、Node LTS、distroless 的 Debian 版本、DHI 方案、Uptime Kuma tag。

---

# m8 筆記：速查與一頁地圖

查證日期：2026-12-05。本機沒有 Docker，所有指令依官方文件撰寫，未實跑（課文已用 `unverified` 區塊標出）。

## 查證過的事實

| 主張 | 出處 | 狀態 |
|---|---|---|
| `docker run` 的 `-d`、`-p`、`-e`、`--env-file`、`--name`、`--rm`、`-v`、`--mount`、`--network`、`--restart`、`-u/--user`、`--health-cmd`、`--platform` 存在 | docs.docker.com/reference/cli/docker/container/run/ | ✅ |
| `--restart` 值：`no`、`on-failure[:max-retries]`、`always`、`unless-stopped` | 同上 | ✅ |
| `-e VAR` 不寫值時從本機 shell 取值 | 同上 | ✅ |
| Docker Engine 23 起 `-v` 接受相對路徑（`-v ./content:/content`） | 同上 | ✅ |
| `--rm` 結束時刪除容器與它的匿名 volume | 同上 | ✅ |
| `docker build` 的 `-t`、`--no-cache`、`--target`、`--platform` | docs.docker.com/reference/cli/docker/buildx/build/ | ✅ |
| `docker image history`（別名 `docker history`） | docs.docker.com/reference/cli/docker/image/history/ | ✅ |
| `docker tag SOURCE[:TAG] TARGET[:TAG]`，可加 registry 主機 | docs.docker.com/reference/cli/docker/image/tag/ | ✅ |
| compose 子指令含 `up`、`down`、`ps`、`logs`、`config`、`pull` 等 | docs.docker.com/reference/cli/docker/compose/ | ✅ |
| `compose up` 的 `-d`、`--build`、`--wait`、`--pull` | docs.docker.com/reference/cli/docker/compose/up/ | ✅ |
| `compose down` 預設只刪容器與網路；`-v` 另刪宣告的具名 volume 與匿名 volume | docs.docker.com/reference/cli/docker/compose/down/ | ✅ |
| `system prune` 預設刪停止的容器、未用網路、懸空 image、未用建置快取，volume 不刪；`-a` 加所有未用 image；`--volumes` 只加匿名 volume | docs.docker.com/reference/cli/docker/system/prune/ | ✅ |
| `volume prune` 預設只刪匿名 volume；`-a` 連具名 | docs.docker.com/reference/cli/docker/volume/prune/ | ✅ |
| `docker system df`（`-v` 詳細） | docs.docker.com/reference/cli/docker/system/df/ | ✅ |
| `docker scout cves [IMAGE]` | docs.docker.com/reference/cli/docker/scout/cves/ | ✅ |
| GHCR 登入：`echo $CR_PAT \| docker login ghcr.io -u USERNAME --password-stdin`；推送 `docker push ghcr.io/NAMESPACE/IMAGE:tag` | docs.github.com（Working with the Container registry） | ✅ |
| `docker ps` 的 STATUS 欄顯示 healthy／unhealthy | 未逐字查證（常見行為） | 🟡 |
| `docker volume ls -f dangling=true` | 未逐字查證 | 🟡 |
| `docker logs --since`、`docker stats`、`docker exec -it` | 未逐頁查證（CLI 總表有 stats 的連結） | 🟡 |
| compose.yaml 骨架語法 | 用 npm `yaml` 套件解析通過；鍵名依 Compose file reference | ✅ 語法／未實跑 |
| PowerShell `$env:CR_PAT \| docker login …`、cmd `echo %CR_PAT%\|` 寫法 | shell 行為，未實跑 | 🟡 |

## 課號對應的假設

速查表的出處課號是依 `c-data.html` 的課名推斷，寫作時其他模組還沒完成。需要其他模組作者確認的對應：

- `.dockerignore` → 2-2
- `docker run --rm` → 1-3
- `docker compose config` → 3-3
- `docker compose up --wait` → 4-2
- `docker compose pull` → 7-2
- `docker system df`、`system prune`、`image prune -a` → 1-3
- `docker volume ls -f dangling=true` → 3-1

## 使用的元件

沒有自寫元件。8-1 用 `anatomy`（docker 指令拆解，presets 帶 notes）與 `rosetta`（資料 `M8_SHELL_TASKS`，定義在 m8.html 頂層）；8-2 用 `checklist`（key `m8-golive`）。

## 下次查證

2027-03（Docker Desktop 授權、Hub 拉取限制、PaaS 方案、CLI 預設行為）。
