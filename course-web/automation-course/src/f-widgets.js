
/* ==========================================================================
   終端機主題的互動元件
   ========================================================================== */
const SHELLS = {
  pwsh: { name: 'PowerShell', chip: 'var(--info)', cwd: 'C:\\Users\\you' },
  zsh: { name: 'zsh・macOS', chip: 'var(--m3)', cwd: '~' },
  bash: { name: 'bash', chip: 'var(--m8)', cwd: '~' },
  cmd: { name: 'cmd・命令提示字元', chip: 'var(--neutral)', cwd: 'C:\\Users\\you' },
};
function promptFor(shell, cwd) {
  const dir = cwd || SHELLS[shell].cwd;
  if (shell === 'pwsh') return `PS ${dir}> `;
  if (shell === 'cmd') return `${dir}>`;
  if (shell === 'zsh') return `you@mac ${dir} % `;
  return `you@linux:${dir}$ `;
}
const TYPE_MS = 34;
const STEP_MS = 2400;

/* 逐步播放的共用控制：上一步、播放／暫停、下一步、重設；方向鍵也能用 */
function stepperControls(label) {
  return `<div class="tw-controls" role="group" aria-label="${esc(label || '動畫控制')}">
    <button type="button" class="btn small nb-press" data-step="prev">← 上一步</button>
    <button type="button" class="btn small primary nb-press" data-step="play">▶ 播放</button>
    <button type="button" class="btn small nb-press" data-step="next">下一步 →</button>
    <button type="button" class="btn small nb-press" data-step="reset">重設</button>
  </div>`;
}
function makeStepper(el, count, draw, { interval = STEP_MS, start = 0 } = {}) {
  let step = start;
  let timer = null;
  const playBtn = $('[data-step="play"]', el);
  const reduced = prefersReducedMotion();
  if (reduced) {
    playBtn.disabled = true;
    playBtn.textContent = '自動播放已關閉';
    playBtn.title = '你的系統開啟了「減少動態效果」，請用「下一步」逐步觀看';
  }
  function sync() {
    $('[data-step="prev"]', el).disabled = step <= 0;
    $('[data-step="next"]', el).disabled = step >= count - 1;
  }
  function stop() {
    window.clearInterval(timer);
    timer = null;
    if (!reduced) playBtn.textContent = '▶ 播放';
  }
  function go(to, animate = true) {
    step = Math.min(Math.max(to, 0), count - 1);
    draw(step, animate && !reduced);
    sync();
  }
  function play() {
    if (timer) { stop(); return; }
    if (step >= count - 1) go(0);
    playBtn.textContent = '❚❚ 暫停';
    timer = window.setInterval(() => {
      if (step >= count - 1 || !document.body.contains(el)) { stop(); return; }
      go(step + 1);
    }, interval);
  }
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-step]');
    if (!b || !el.contains(b)) return;
    const a = b.dataset.step;
    if (a === 'play') { play(); return; }
    stop();
    if (a === 'prev') go(step - 1);
    if (a === 'next') go(step + 1);
    if (a === 'reset') go(0, false);
  });
  el.addEventListener('keydown', (e) => {
    if (!e.target.closest('.tw-controls')) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); stop(); go(step + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); stop(); go(step - 1); }
  });
  window.addEventListener('hashchange', stop, { once: true });
  go(start, false);
  return { go, stop };
}

/* 把指令逐字打進 target；回傳取消函式 */
function typeInto(target, text, done) {
  let i = 0;
  const timer = window.setInterval(() => {
    if (!document.body.contains(target)) { window.clearInterval(timer); return; }
    i += 1;
    target.textContent = text.slice(0, i);
    if (i >= text.length) { window.clearInterval(timer); if (done) done(); }
  }, TYPE_MS);
  return () => window.clearInterval(timer);
}

/* ---------- 終端機播放器 ---------- */
// props: { shell, title, cwd, caption, steps: [{ cmd, out, err, note, cwd }] }
function termOutHtml(s, extraClass = '') {
  if (s.out == null || s.out === '') return '';
  return `<span class="ln o${s.err ? ' err' : ''}${s.dim ? ' dim' : ''}${extraClass}">${esc(s.out)}</span>`;
}
Widgets.term = {
  render(props) {
    const shell = SHELLS[props.shell] ? props.shell : 'bash';
    const info = SHELLS[shell];
    return `<div class="tw${props.steps.length > 1 ? ' side' : ''}">
      <div class="tw-win">
        <div class="tw-bar"><span class="label" style="--chip:${info.chip}">${esc(info.name)}</span><span class="ttl">${esc(props.title || '終端機')}</span></div>
        <pre class="tw-screen" tabindex="0" aria-label="終端機畫面"></pre>
      </div>
      <div class="tw-panel">
        ${props.steps.length > 1 ? stepperControls('終端機播放控制') : ''}
        <div class="tw-dots" aria-hidden="true">${props.steps.map(() => '<span></span>').join('')}</div>
        <p class="tw-note" aria-live="polite"></p>
        ${props.caption ? `<p style="margin:0;font-size:var(--fs-small);color:var(--ink-muted)">${md(props.caption)}</p>` : ''}
      </div>
    </div>`;
  },
  hydrate(el, props) {
    const shell = SHELLS[props.shell] ? props.shell : 'bash';
    const screen = $('.tw-screen', el);
    const note = $('.tw-note', el);
    const dots = $$('.tw-dots span', el);
    let cancel = null;
    const prompt = (s) => promptFor(shell, s.cwd || props.cwd);
    const lineHtml = (s) => `<span class="ln"><span class="p">${esc(prompt(s))}</span><span class="c">${esc(s.cmd)}</span></span>${termOutHtml(s)}`;
    function draw(step, animate) {
      if (cancel) { cancel(); cancel = null; }
      const steps = props.steps;
      const s = steps[step];
      screen.innerHTML = steps.slice(0, step).map(lineHtml).join('');
      dots.forEach((d, i) => d.classList.toggle('on', i <= step));
      note.innerHTML = `<span class="step">步驟 ${step + 1} / ${steps.length}</span>${md(s.note || '')}`;
      const line = document.createElement('span');
      line.className = 'ln';
      line.innerHTML = `<span class="p">${esc(prompt(s))}</span><span class="c"></span>`;
      screen.appendChild(line);
      const cmdEl = $('.c', line);
      const finish = () => {
        screen.insertAdjacentHTML('beforeend', termOutHtml(s, animate ? ' enter' : ''));
        if (step === steps.length - 1) screen.insertAdjacentHTML('beforeend', `<span class="ln"><span class="p">${esc(prompt(s))}</span><span class="caret"></span></span>`);
        screen.scrollTop = screen.scrollHeight;
      };
      if (animate && s.cmd) cancel = typeInto(cmdEl, s.cmd, finish);
      else { cmdEl.textContent = s.cmd || ''; finish(); }
      screen.scrollTop = screen.scrollHeight;
    }
    if (props.steps.length > 1) makeStepper(el, props.steps.length, draw);
    else draw(0, false);
  },
};

/* ---------- 指令拆解器 ---------- */
const KIND_TEXT = { prog: '程式', sub: '子指令', opt: '選項', arg: '參數', op: '連接符號', var: '變數' };
const SUBCOMMAND_PROGRAMS = new Set(['git', 'npm', 'pnpm', 'yarn', 'pip', 'pip3', 'winget', 'brew', 'apt', 'apt-get', 'docker', 'codex', 'gh', 'conda', 'choco', 'scoop', 'kubectl', 'cargo', 'go', 'dotnet']);
const PROGRAM_NOTES = {
  git: '版本控制工具', npm: 'Node.js 的套件管理工具', npx: '不安裝就直接執行套件裡的指令', node: 'JavaScript 執行環境',
  python: 'Python 直譯器', python3: 'Python 直譯器（macOS／Linux 常見名稱）', py: 'Windows 的 Python 啟動器', pip: 'Python 的套件管理工具',
  ls: '列出資料夾內容', dir: '列出資料夾內容（cmd／PowerShell 別名）', cd: '切換目前所在的資料夾', pwd: '印出目前所在的資料夾',
  cat: '印出檔案內容', type: '印出檔案內容（cmd）', grep: '在文字裡找符合的行', find: '依條件找檔案', rm: '刪除檔案（不進資源回收筒）',
  cp: '複製', mv: '移動或改名', mkdir: '建立資料夾', echo: '把文字印出來', curl: '透過網址傳送或下載資料', ssh: '登入遠端電腦',
  claude: 'Claude Code', codex: 'OpenAI Codex CLI', agy: 'Google Antigravity CLI', winget: 'Windows 的套件管理工具',
  brew: 'macOS 的套件管理工具 Homebrew', apt: 'Debian／Ubuntu 的套件管理工具', sudo: '用管理員權限執行後面那整個指令',
  head: '只看開頭幾行', tail: '只看最後幾行', wc: '計算行數、字數', sort: '排序', uniq: '去掉相鄰的重複行', chmod: '修改檔案權限',
  which: '查指令實際對應到哪個檔案', where: '查指令實際對應到哪個檔案（Windows）', 'where.exe': '查指令實際對應到哪個檔案（Windows）',
  touch: '建立空檔案或更新修改時間', code: '用 VS Code 開啟', docker: '容器工具', irm: 'Invoke-RestMethod 的別名：下載網址內容', iex: 'Invoke-Expression 的別名：把文字當成指令執行',
  bash: '啟動 bash 並執行後面的內容', sh: '啟動 sh 並執行後面的內容', del: '刪除檔案（cmd）', copy: '複製（cmd）', set: '設定變數（cmd）', export: '設定環境變數並傳給子程式',
  source: '在目前的 shell 裡執行一個腳本', history: '列出指令歷史', clear: '清除畫面', cls: '清除畫面（Windows）', man: '開啟說明手冊',
};
const OP_NOTES = {
  '|': '管線：把左邊的輸出接到右邊當輸入', '>': '重新導向：把輸出寫進檔案（覆寫）', '>>': '重新導向：把輸出加到檔案最後（附加）',
  '2>': '把錯誤訊息寫進檔案', '2>&1': '把錯誤訊息併進正常輸出', '<': '從檔案讀入，當成輸入', '&&': '左邊成功才執行右邊',
  '||': '左邊失敗才執行右邊', ';': '不管成敗，依序執行', '&': '背景執行（bash）；在 cmd 是依序執行',
};
const OPERATORS = ['2>&1', '&&', '||', '>>', '2>', '|', '>', '<', ';', '&'];
const REDIRECT_OPS = new Set(['>', '>>', '2>', '<']);
function shellTokens(src) {
  const out = [];
  let cur = '';
  let quote = null;
  const flush = () => { if (cur) out.push(cur); cur = ''; };
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (quote) { cur += ch; if (ch === quote) quote = null; continue; }
    if (ch === '"' || ch === "'") { quote = ch; cur += ch; continue; }
    if (/\s/.test(ch)) { flush(); continue; }
    const op = OPERATORS.find((o) => src.startsWith(o, i));
    // 2> 只在字首才算運算子，避免把 file2>out 拆錯
    if (op && !(op.startsWith('2') && cur)) { flush(); out.push(op); i += op.length - 1; continue; }
    cur += ch;
  }
  flush();
  return out;
}
function classifyTokens(tokens, overrides = {}) {
  const result = [];
  let expectProgram = true;
  let program = null;
  let sawSub = false;
  let afterRedirect = false;
  let prevOpt = null;
  tokens.forEach((t) => {
    let kind;
    let note;
    if (OP_NOTES[t]) {
      kind = 'op'; note = OP_NOTES[t];
      afterRedirect = REDIRECT_OPS.has(t);
      expectProgram = !afterRedirect && t !== '2>&1';
      prevOpt = null;
    } else if (afterRedirect) {
      kind = 'arg'; note = '重新導向的目標檔案'; afterRedirect = false;
    } else if (/^(\$env:\w+|\$\{?\w+\}?|%\w+%)$/.test(t)) {
      kind = 'var'; note = '變數：執行前 shell 會先換成它的值';
    } else if (expectProgram) {
      kind = 'prog';
      program = t.toLowerCase();
      note = PROGRAM_NOTES[program] ? `程式：${PROGRAM_NOTES[program]}` : '程式：shell 會到 PATH 裡找這個名字的程式';
      expectProgram = program === 'sudo';
      sawSub = false;
    } else if (/^--?[A-Za-z]/.test(t)) {
      kind = 'opt';
      if (t.startsWith('--')) note = t.includes('=') ? '長選項，等號後面是它的值' : '長選項：用完整單字寫的開關';
      else if (/^-[a-z]{2,}$/.test(t)) note = `短選項合併寫法：等於 ${t.slice(1).split('').map((c) => `-${c}`).join(' ')}`;
      else note = /^-[A-Z][a-z]/.test(t) ? 'PowerShell 參數名稱（-開頭的單字）' : '短選項：一個字母的開關';
      prevOpt = t;
      return result.push({ t, kind, note: overrides[t] || note });
    } else if (SUBCOMMAND_PROGRAMS.has(program) && !sawSub) {
      kind = 'sub'; note = `子指令：告訴 ${program} 這次要做哪一種工作`; sawSub = true;
    } else {
      kind = 'arg';
      note = /^["']/.test(t) && prevOpt ? `參數：前一個選項 ${prevOpt} 的值（有空白所以加引號）` : /^["']/.test(t) ? '參數：引號把含空白的文字包成一個參數' : '參數：這次要處理的對象';
    }
    prevOpt = null;
    result.push({ t, kind, note: overrides[t] || note });
  });
  return result;
}
function tokenChips(parts, withNotes = true) {
  return parts.map((p, i) => `<span class="tok" data-k="${p.kind}" style="--i:${i}"><code>${esc(p.t)}</code><small>${esc(KIND_TEXT[p.kind])}</small></span>`).join('');
}
const LEGEND_HTML = `<div class="legend" aria-label="顏色說明">${Object.entries(KIND_TEXT).map(([k, v]) => `<span><i style="--kc:var(--k-${k})"></i>${v}</span>`).join('')}</div>`;
Widgets.anatomy = {
  render(props, id) {
    return `<div class="anat">
      ${LEGEND_HTML}
      <div class="anat-presets" role="group" aria-label="範例指令">${props.presets.map((p, i) => `<button type="button" class="btn small nb-press" data-preset="${i}" aria-pressed="${i === 0}">${esc(p.cmd)}</button>`).join('')}</div>
      ${props.input === false ? '' : `<div class="anat-input"><label class="visually-hidden" for="${id}-in">輸入一行指令</label><input id="${id}-in" type="text" autocomplete="off" spellcheck="false" placeholder="也可以貼上你看到的指令"><button type="button" class="btn small primary nb-press" data-go>拆解</button></div>`}
      <div class="anat-line" aria-hidden="true"></div>
      <ol class="anat-list" aria-live="polite"></ol>
      <p style="margin:0;font-size:var(--fs-small);color:var(--ink-muted)">自己輸入的指令用簡化規則判斷，像「這個參數其實是前一個選項的值」這種情況，要看該程式的說明才能確定（見《終端機指令》1-3）。</p>
    </div>`;
  },
  hydrate(el, props) {
    const line = $('.anat-line', el);
    const list = $('.anat-list', el);
    const input = $('input', el);
    function show(cmd, overrides) {
      const parts = classifyTokens(shellTokens(cmd), overrides || {});
      line.innerHTML = tokenChips(parts);
      list.innerHTML = parts.map((p) => `<li><code class="k" style="--kc:var(--k-${p.kind})">${esc(p.t)}</code><span><strong>${esc(KIND_TEXT[p.kind])}</strong>・${md(p.note.replace(/^[^：]{1,12}：/, ''))}</span></li>`).join('');
    }
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-preset]');
      if (b) {
        const p = props.presets[Number(b.dataset.preset)];
        $$('[data-preset]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        if (input) input.value = p.cmd;
        show(p.cmd, p.notes);
        return;
      }
      if (e.target.closest('[data-go]') && input.value.trim()) {
        $$('[data-preset]', el).forEach((x) => x.setAttribute('aria-pressed', 'false'));
        show(input.value.trim());
      }
    });
    if (input) input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && input.value.trim()) { e.preventDefault(); show(input.value.trim()); } });
    if (input) input.value = props.presets[0].cmd;
    show(props.presets[0].cmd, props.presets[0].notes);
  },
};

/* ---------- 資料夾樹 ---------- */
// props: { style: 'unix'|'win', tree: { 名稱: { ... } 或 null（檔案） }, home: [...], start: [...], actions: [指令] }
function fsGet(tree, path) {
  let node = tree;
  for (const part of path) {
    if (!node || typeof node !== 'object' || !(part in node)) return undefined;
    node = node[part];
  }
  return node;
}
function fsFormat(style, path) {
  if (style === 'win') return `C:\\${path.join('\\')}`;
  return `/${path.join('/')}`;
}
function fsShort(style, path, home) {
  if (style === 'win') return fsFormat(style, path);
  const isHome = home.every((p, i) => path[i] === p);
  if (isHome) return `~${path.length > home.length ? `/${path.slice(home.length).join('/')}` : ''}`;
  return fsFormat(style, path);
}
function fsResolve(style, cwd, home, raw) {
  let text = raw.trim().replace(/^["']|["']$/g, '');
  let base;
  if (text === '~' || text.startsWith('~/') || text.startsWith('~\\')) { base = [...home]; text = text.slice(1); }
  else if (/^[A-Za-z]:/.test(text)) { base = []; text = text.slice(2); }
  else if (text.startsWith('/') || text.startsWith('\\')) base = [];
  else base = [...cwd];
  text.split(/[\\/]+/).filter(Boolean).forEach((part) => {
    if (part === '.') return;
    if (part === '..') base.pop();
    else base.push(part);
  });
  return base;
}
const FS_DIR_ICON = '<svg width="16" height="14" viewBox="0 0 16 14" aria-hidden="true"><path d="M1 2h5l2 2h7v9H1z" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
const FS_FILE_ICON = '<svg width="12" height="14" viewBox="0 0 12 14" aria-hidden="true"><path d="M1 1h7l3 3v9H1z" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
function fsTreeHtml(node, path, cwd, depth = 0) {
  return Object.entries(node).map(([name, child]) => {
    const p = [...path, name];
    const isDir = child && typeof child === 'object';
    const here = isDir && p.length === cwd.length && p.every((x, i) => x === cwd[i]);
    const trail = isDir && !here && p.length < cwd.length && p.every((x, i) => x === cwd[i]);
    const label = `<span class="fs-node${isDir ? '' : ' is-file'}${here ? ' is-here' : ''}${trail ? ' is-trail' : ''}">${isDir ? FS_DIR_ICON : FS_FILE_ICON}${esc(name)}${isDir ? '/' : ''}${here ? '<span class="here-tag">你在這裡</span>' : ''}</span>`;
    return `<li>${label}${isDir && Object.keys(child).length ? `<ul>${fsTreeHtml(child, p, cwd, depth + 1)}</ul>` : ''}</li>`;
  }).join('');
}
Widgets.fstree = {
  render(props, id) {
    const shell = props.style === 'win' ? 'pwsh' : 'zsh';
    return `<div class="fs">
      <ul class="fs-tree" aria-label="資料夾樹"></ul>
      <div class="fs-side">
        <div class="fs-actions" role="group" aria-label="試試這些指令">${props.actions.map((a) => `<button type="button" class="btn small nb-press" data-fs="${esc(a)}">${esc(a)}</button>`).join('')}</div>
        <div class="anat-input"><label class="visually-hidden" for="${id}-in">輸入 cd、ls 或 pwd 指令</label><input id="${id}-in" type="text" autocomplete="off" spellcheck="false" placeholder="自己輸入：cd、ls、pwd"><button type="button" class="btn small primary nb-press" data-fs-go>執行</button></div>
        <div class="tw-win"><div class="tw-bar"><span class="label" style="--chip:${SHELLS[shell].chip}">${esc(SHELLS[shell].name)}</span><span class="ttl">模擬，不影響你的電腦</span></div><pre class="tw-screen" tabindex="0" aria-label="終端機畫面" aria-live="polite"></pre></div>
        <button type="button" class="btn small nb-press" data-fs-reset style="justify-self:start">回到起點</button>
      </div>
    </div>`;
  },
  hydrate(el, props) {
    const style = props.style === 'win' ? 'win' : 'unix';
    const shell = style === 'win' ? 'pwsh' : 'zsh';
    const tree = $('.fs-tree', el);
    const screen = $('.tw-screen', el);
    const input = $('input', el);
    let cwd = [...props.start];
    const promptNow = () => promptFor(shell, style === 'win' ? fsFormat(style, cwd) : fsShort(style, cwd, props.home));
    function drawTree() { tree.innerHTML = fsTreeHtml(props.tree, [], cwd); }
    function print(cmd, out, err) {
      screen.insertAdjacentHTML('beforeend', `<span class="ln"><span class="p">${esc(promptNow.prev || promptNow())}</span><span class="c">${esc(cmd)}</span></span>${out ? `<span class="ln o enter${err ? ' err' : ''}">${esc(out)}</span>` : ''}`);
      screen.scrollTop = screen.scrollHeight;
    }
    function run(raw) {
      const cmd = raw.trim();
      if (!cmd) return;
      const [name, ...rest] = cmd.split(/\s+/);
      const arg = rest.join(' ');
      const lower = name.toLowerCase();
      const before = promptNow();
      promptNow.prev = before;
      if (['cd', 'set-location', 'sl', 'chdir'].includes(lower)) {
        if (!arg) {
          if (style === 'unix') { cwd = [...props.home]; print(cmd, ''); }
          else print(cmd, '（這個模擬器裡請在 cd 後面加上路徑，例如 cd ~）', true);
        } else {
          const target = fsResolve(style, cwd, props.home, arg);
          const node = fsGet(props.tree, target);
          if (node && typeof node === 'object') { cwd = target; print(cmd, ''); }
          else if (node === null) print(cmd, style === 'win' ? `Set-Location: '${arg}' 不是資料夾，是檔案。` : `cd: not a directory: ${arg}`, true);
          else print(cmd, style === 'win' ? `Set-Location: Cannot find path '${fsFormat(style, target)}' because it does not exist.` : `cd: no such file or directory: ${arg}`, true);
        }
      } else if (['ls', 'dir', 'gci', 'get-childitem'].includes(lower)) {
        const target = arg && !arg.startsWith('-') ? fsResolve(style, cwd, props.home, arg) : cwd;
        const node = fsGet(props.tree, target);
        if (node && typeof node === 'object') {
          const names = Object.entries(node).map(([n, c]) => (c && typeof c === 'object' ? `${n}${style === 'win' ? '' : '/'}` : n));
          print(cmd, names.length ? (style === 'win' ? names.map((n) => `${fsGet(props.tree, [...target, n]) && typeof fsGet(props.tree, [...target, n]) === 'object' ? 'd----' : '-a---'}  ${n}`).join('\n') : names.join('   ')) : '（空的資料夾）');
        } else print(cmd, style === 'win' ? `Get-ChildItem: Cannot find path '${fsFormat(style, target)}' because it does not exist.` : `ls: ${arg}: No such file or directory`, true);
      } else if (['pwd', 'get-location', 'gl'].includes(lower)) {
        print(cmd, fsFormat(style, cwd));
      } else {
        print(cmd, '這個模擬器只認得 cd、ls（dir）、pwd。', true);
      }
      promptNow.prev = null;
      drawTree();
    }
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-fs]');
      if (b) { run(b.dataset.fs); return; }
      if (e.target.closest('[data-fs-go]')) { run(input.value); input.value = ''; input.focus(); }
      if (e.target.closest('[data-fs-reset]')) { cwd = [...props.start]; screen.innerHTML = ''; drawTree(); }
    });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); run(input.value); input.value = ''; } });
    drawTree();
  },
};

/* ---------- 管線動畫 ---------- */
// props: { shell, stages: [{ cmd, out: [行], note, err?: [行] }] }
Widgets.pipeflow = {
  // static: true → 一次顯示全部階段的靜態圖（概念步驟用）；否則逐站播放（資料真的在流動時用）
  render(props) {
    const st = !!props.static;
    return `<div class="pf${st ? ' is-static' : ''}">
      <div class="pf-stages">
        ${props.stages.map((s, i) => `<div class="pf-stage" data-i="${i}">
          <div class="pf-head">${st ? '' : `<span class="pf-label">第 ${i + 1} 站</span>`}<code class="cmd">${esc(s.cmd)}</code></div>
          <div class="pf-head"><span class="pf-label">${st ? '重點' : '流出的資料'}</span><ul class="pf-lines"></ul>${st && s.note ? `<p class="pf-note">${md(s.note)}</p>` : ''}</div>
        </div>`).join('')}
      </div>
      ${st ? '' : `${stepperControls('管線播放控制')}<p class="tw-note" aria-live="polite"></p>`}
    </div>`;
  },
  hydrate(el, props) {
    const stages = $$('.pf-stage', el);
    const fill = (st, s) => {
      $('.pf-lines', st).innerHTML = s.out.map((l, j) => `<li style="--i:${j}">${esc(l)}</li>`).join('')
        + (s.err || []).map((l, j) => `<li class="err" style="--i:${s.out.length + j}">${esc(l)}</li>`).join('');
    };
    if (props.static) { stages.forEach((st, i) => fill(st, props.stages[i])); return; }
    const note = $('.tw-note', el);
    function draw(step) {
      stages.forEach((st, i) => {
        st.classList.toggle('is-active', i === step);
        st.classList.toggle('is-pending', i > step);
        if (i > step) { $('.pf-lines', st).innerHTML = ''; return; }
        if (i === step || !$('.pf-lines', st).innerHTML) fill(st, props.stages[i]);
      });
      note.innerHTML = `<span class="step">第 ${step + 1} 站 / 共 ${props.stages.length} 站</span>${md(props.stages[step].note || '')}`;
    }
    makeStepper(el, props.stages.length, draw, { interval: 2800 });
  },
};

/* ---------- PATH 搜尋 ---------- */
// props: { shell, dirs: [{ path, has: [程式名稱] }], presets: [名稱] }
const PATH_STEP_MS = 650;
Widgets.pathfinder = {
  render(props, id) {
    return `<div class="pathf">
      <div class="anat-presets" role="group" aria-label="要找的指令">${props.presets.map((p) => `<button type="button" class="btn small nb-press" data-find="${esc(p)}">${esc(p)}</button>`).join('')}</div>
      <div class="anat-input"><label class="visually-hidden" for="${id}-in">輸入指令名稱</label><input id="${id}-in" type="text" autocomplete="off" spellcheck="false" placeholder="輸入一個指令名稱"><button type="button" class="btn small primary nb-press" data-find-go>開始找</button></div>
      <ol class="pathf-dirs">${props.dirs.map((d) => `<li><span>${esc(d.path)}</span><span class="res"></span></li>`).join('')}</ol>
      <p class="tw-note" aria-live="polite">選一個指令，看 shell 怎麼依照 PATH 的順序一個一個資料夾找。</p>
    </div>`;
  },
  hydrate(el, props) {
    const rows = $$('.pathf-dirs li', el);
    const note = $('.tw-note', el);
    const input = $('input', el);
    let timer = null;
    const exe = props.shell === 'pwsh' || props.shell === 'cmd';
    function reset() { window.clearInterval(timer); rows.forEach((r) => { r.className = ''; $('.res', r).textContent = ''; }); }
    function find(raw) {
      const name = raw.trim();
      if (!name) return;
      reset();
      const lower = name.toLowerCase().replace(/\.exe$/, '');
      const hitIndex = props.dirs.findIndex((d) => d.has.map((h) => h.toLowerCase()).includes(lower));
      const last = hitIndex === -1 ? rows.length - 1 : hitIndex;
      const finish = () => {
        if (hitIndex === -1) {
          note.innerHTML = md(exe
            ? `每個資料夾都沒有 \`${name}\`。PowerShell 會說：「The term '${name}' is not recognized as a name of a cmdlet, function, script file, or executable program.」`
            : `每個資料夾都沒有 \`${name}\`。zsh 會說：「zsh: command not found: ${name}」。`);
        } else {
          note.innerHTML = md(`在第 ${hitIndex + 1} 個資料夾找到 \`${name}${exe ? '.exe' : ''}\`，**後面的資料夾不再找**。實際執行的是 \`${props.dirs[hitIndex].path}${exe ? '\\' : '/'}${name}${exe ? '.exe' : ''}\`。`);
        }
      };
      const mark = (i) => {
        const r = rows[i];
        r.className = i === hitIndex ? 'is-hit' : 'is-miss';
        $('.res', r).textContent = i === hitIndex ? '✓ 找到' : '✗ 沒有';
      };
      if (prefersReducedMotion()) { for (let i = 0; i <= last; i += 1) mark(i); finish(); return; }
      let i = 0;
      note.textContent = `尋找 ${name} 中…`;
      rows[0].className = 'is-checking';
      timer = window.setInterval(() => {
        if (!document.body.contains(el)) { window.clearInterval(timer); return; }
        mark(i);
        i += 1;
        if (i > last) { window.clearInterval(timer); finish(); return; }
        rows[i].className = 'is-checking';
      }, PATH_STEP_MS);
    }
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-find]');
      if (b) { input.value = b.dataset.find; find(b.dataset.find); }
      if (e.target.closest('[data-find-go]')) find(input.value);
    });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); find(input.value); } });
  },
};

/* ---------- 方言對照 ---------- */
// props: { tasks: [{ label, pwsh, zsh, bash, cmd, note }] }；zsh 省略代表和 bash 相同；cmd 為 null 代表沒有直接對應
const ROSETTA_ORDER = ['pwsh', 'zsh', 'bash', 'cmd'];
Widgets.rosetta = {
  render(props) {
    return `<div class="ros">
      <div class="chip-row" role="group" aria-label="選一件任務">${props.tasks.map((t, i) => `<button type="button" class="btn small nb-press" data-task="${i}" aria-pressed="${i === 0}">${esc(t.label)}</button>`).join('')}</div>
      <div class="ros-grid" aria-live="polite"></div>
      <p class="ros-note" style="margin:0"></p>
    </div>`;
  },
  hydrate(el, props) {
    const grid = $('.ros-grid', el);
    const noteEl = $('.ros-note', el);
    function show(i) {
      const t = props.tasks[i];
      grid.innerHTML = ROSETTA_ORDER.map((sh, j) => {
        let code = t[sh];
        let small = '';
        if (sh === 'zsh' && code == null) { code = t.bash; small = '和 bash 相同'; }
        if (code == null) { code = '（沒有直接對應的寫法）'; small = '—'; }
        return `<section class="ros-card${sh === 'cmd' ? ' is-legacy' : ''}" style="--i:${j}"><header><span class="label" style="--chip:${SHELLS[sh].chip}">${esc(SHELLS[sh].name)}</span>${small ? `<small>${esc(small)}</small>` : ''}</header><pre tabindex="0">${esc(code)}</pre></section>`;
      }).join('');
      noteEl.innerHTML = t.note ? md(t.note) : '';
      $$('[data-task]', el).forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.task) === i)));
    }
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-task]'); if (b) show(Number(b.dataset.task)); });
    show(0);
  },
};

/* ---------- 首頁：逐字打出指令，再拆成彩色的部件 ---------- */
const HERO_SAMPLES = [
  'git commit -m "第一版"',
  'ls -la ~/Downloads | grep pdf',
  'npm install && npm run dev',
  'claude -p "解釋這個專案" > notes.md',
];
const HERO_PAUSE_MS = 2600;
Widgets.herodemo = {
  render() {
    return `<div class="herodemo" aria-hidden="true">
      <div class="tw-bar"><span class="label" style="--chip:var(--m3)">zsh・macOS</span><span class="ttl">一行指令＝幾個零件</span></div>
      <pre class="tw-screen"><span class="ln"><span class="p">you@mac ~ % </span><span class="c"></span><span class="caret"></span></span></pre>
      <div class="hd-parts"></div>
    </div>`;
  },
  hydrate(el) {
    const cmdEl = $('.c', el);
    const parts = $('.hd-parts', el);
    let n = 0;
    const show = (cmd) => { parts.innerHTML = tokenChips(classifyTokens(shellTokens(cmd))); };
    if (prefersReducedMotion()) { cmdEl.textContent = HERO_SAMPLES[0]; show(HERO_SAMPLES[0]); return; }
    function next() {
      if (!document.body.contains(el)) return;
      const cmd = HERO_SAMPLES[n % HERO_SAMPLES.length];
      n += 1;
      parts.innerHTML = '';
      typeInto(cmdEl, cmd, () => {
        show(cmd);
        window.setTimeout(next, HERO_PAUSE_MS);
      });
    }
    next();
  },
};

/* ---------- knobs：拉桿試算（從 adhd-planning-course 移植） ---------- */
Widgets.knobs = {
  render(props, id) {
    return `<div class="jw kn">
      <div class="jw-head"><span class="label" style="--chip:var(--m7)">拉桿</span><span class="grow">${esc(props.title || '改參數，看結果')}</span></div>
      <div class="lv-sliders">${props.sliders.map((s) => `<div class="lv-row">
        <label for="${id}-${s.id}">${esc(s.label)}：<output data-kn-out="${s.id}"></output>${s.unit ? ` ${esc(s.unit)}` : ''}</label>
        <input type="range" id="${id}-${s.id}" data-kn="${s.id}" min="${s.min}" max="${s.max}" step="${s.step || 1}" value="${s.value}">
        ${s.ends ? `<div class="lv-ends"><span>${esc(s.ends[0])}</span><span>${esc(s.ends[1])}</span></div>` : ''}
      </div>`).join('')}</div>
      <div class="kn-rows" aria-live="polite"></div>
      <p class="jw-note kn-note"></p>
    </div>`;
  },
  hydrate(el, props) {
    const v = Object.fromEntries(props.sliders.map((s) => [s.id, s.value]));
    function draw() {
      const r = props.compute(v);
      $('.kn-rows', el).innerHTML = r.rows.map((row) => `<div class="kn-row"><span>${esc(row.label)}</span><span class="lv-meter"><span class="lv-fill" style="transform:scaleX(${Math.max(0, Math.min(1, row.ratio))})"></span></span><strong>${esc(row.value)}</strong></div>`).join('');
      $('.kn-note', el).innerHTML = r.note ? md(r.note) : '';
      props.sliders.forEach((s) => { $(`[data-kn-out="${s.id}"]`, el).textContent = s.format ? s.format(v[s.id]) : v[s.id]; });
    }
    el.addEventListener('input', (e) => { const s = e.target.closest('[data-kn]'); if (s) { v[s.dataset.kn] = Number(s.value); draw(); } });
    draw();
  },
};

/* ---------- classify：分類練習 ---------- */

/* ==========================================================================
   模組 2、3 的互動元件（m2cron、m2timeline、m2watch、m3rename、m3sync、m3csv）
   ========================================================================== */

/* ---------- m2cron：cron 運算式拆解與下次執行時間 ---------- */
// props: { presets: [{ expr, label }], start: 'YYYY-MM-DDTHH:MM'（固定的起算時間）, count, tz: 'utc'（雲端：cron 以 UTC 計，旁邊換算台北）, input }
const M2_CRON_FIELDS = [
  { key: 'min', name: '分', range: [0, 59], color: 'var(--m0)' },
  { key: 'hour', name: '時', range: [0, 23], color: 'var(--m1)' },
  { key: 'dom', name: '日', range: [1, 31], color: 'var(--m2)' },
  { key: 'mon', name: '月', range: [1, 12], color: 'var(--m3)' },
  { key: 'dow', name: '星期', range: [0, 7], color: 'var(--m4)' },
];
const M2_ANY_TEXT = { min: '每一分鐘', hour: '每一小時', dom: '每一天', mon: '每個月', dow: '星期幾都可以' };
const M2_MON_NAMES = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const M2_DOW_NAMES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const M2_DOW_ZH = ['日', '一', '二', '三', '四', '五', '六'];
const M2_TAIPEI_OFFSET_H = 8;
const M2_MAX_SCAN_DAYS = 1500;
const MS_PER_MIN = 60000;
const MS_PER_DAY = 86400000;

/** 把一個欄位（例如 1-5、*\/15、MON,WED）展開成數字集合 */
function m2ExpandField(raw, field) {
  const [lo, hi] = field.range;
  const names = field.key === 'mon' ? M2_MON_NAMES : field.key === 'dow' ? M2_DOW_NAMES : null;
  const toNum = (s) => {
    const upper = s.toUpperCase();
    if (names && names.includes(upper)) return names.indexOf(upper) + (field.key === 'mon' ? 1 : 0);
    if (!/^\d+$/.test(s)) throw new Error(`「${s}」不是數字`);
    return Number(s);
  };
  const values = new Set();
  raw.split(',').forEach((part) => {
    const [rangePart, stepPart] = part.split('/');
    const step = stepPart === undefined ? 1 : Number(stepPart);
    if (!Number.isInteger(step) || step < 1) throw new Error(`間隔「/${stepPart}」要是正整數`);
    let start = lo;
    let end = hi;
    if (rangePart !== '*') {
      const ends = rangePart.split('-');
      start = toNum(ends[0]);
      end = ends.length > 1 ? toNum(ends[1]) : (stepPart === undefined ? start : hi);
    }
    if (start < lo || end > hi || start > end) throw new Error(`${field.name}的範圍是 ${lo}–${hi}，「${part}」超出範圍`);
    for (let v = start; v <= end; v += step) values.add(field.key === 'dow' && v === 7 ? 0 : v);
  });
  return values;
}
function m2ParseCron(expr) {
  const parts = expr.trim().split(/\s+/);
  if (parts.length !== 5) throw new Error(`cron 運算式要剛好 5 欄，這裡有 ${parts.length} 欄`);
  return M2_CRON_FIELDS.map((f, i) => ({ ...f, raw: parts[i], set: m2ExpandField(parts[i], f), isAny: parts[i] === '*' }));
}
function m2DescribeField(f) {
  if (f.isAny) return M2_ANY_TEXT[f.key];
  const vals = [...f.set].sort((a, b) => a - b);
  const shown = f.key === 'dow' ? vals.map((v) => `週${M2_DOW_ZH[v]}`) : vals.map(String);
  const list = shown.length > 8 ? `${shown.slice(0, 8).join('、')}…共 ${shown.length} 個` : shown.join('、');
  const unit = { min: ' 分', hour: ' 點', dom: ' 號', mon: ' 月', dow: '' }[f.key];
  return `${list}${f.key === 'dow' ? '' : unit}`;
}
/** 從 start（當作某個時區的牆上時間）往後找 count 次符合的時間 */
function m2NextRuns(fields, startMs, count) {
  const [min, hour, dom, mon, dow] = fields;
  const domRestricted = !dom.isAny;
  const dowRestricted = !dow.isAny;
  const runs = [];
  const firstDay = Math.floor(startMs / MS_PER_DAY) * MS_PER_DAY;
  const hours = [...hour.set].sort((a, b) => a - b);
  const mins = [...min.set].sort((a, b) => a - b);
  for (let d = 0; d < M2_MAX_SCAN_DAYS && runs.length < count; d += 1) {
    const day = new Date(firstDay + d * MS_PER_DAY);
    if (!mon.set.has(day.getUTCMonth() + 1)) continue;
    const domOk = dom.set.has(day.getUTCDate());
    const dowOk = dow.set.has(day.getUTCDay());
    // 兩欄都有限制時，任一欄符合就執行（crontab(5)）
    const dayOk = domRestricted && dowRestricted ? domOk || dowOk : domOk && dowOk;
    if (!dayOk) continue;
    for (const h of hours) {
      for (const m of mins) {
        const t = day.getTime() + (h * 60 + m) * MS_PER_MIN;
        if (t > startMs) runs.push(t);
        if (runs.length >= count) break;
      }
      if (runs.length >= count) break;
    }
  }
  return runs;
}
function m2FormatWall(ms) {
  const d = new Date(ms);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}（週${M2_DOW_ZH[d.getUTCDay()]}）${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}
Widgets.m2cron = {
  render(props, id) {
    return `<div class="m2c">
      <div class="chip-row" role="group" aria-label="範例運算式">${props.presets.map((p, i) => `<button type="button" class="btn small nb-press" data-m2c="${i}" aria-pressed="${i === 0}"><code>${esc(p.expr)}</code></button>`).join('')}</div>
      <div class="anat-input"><label class="visually-hidden" for="${id}-in">輸入 cron 運算式</label><input id="${id}-in" type="text" autocomplete="off" spellcheck="false" placeholder="例如 30 8 * * 1-5"><button type="button" class="btn small primary nb-press" data-m2c-go>拆解</button></div>
      <div class="m2c-fields" aria-live="polite"></div>
      <p class="m2c-say"></p>
      <div class="m2c-runs"></div>
    </div>`;
  },
  hydrate(el, props) {
    const input = $('input', el);
    const startMs = Date.parse(`${props.start}:00Z`);
    const count = props.count || 5;
    const isUtc = props.tz === 'utc';
    function show(expr, label) {
      let fields;
      try { fields = m2ParseCron(expr); } catch (err) {
        $('.m2c-fields', el).innerHTML = '';
        $('.m2c-say', el).innerHTML = `<span class="label" style="--chip:var(--danger)">看不懂</span> ${esc(err.message)}`;
        $('.m2c-runs', el).innerHTML = '';
        return;
      }
      $('.m2c-fields', el).innerHTML = fields.map((f) => `<div class="m2c-f" style="--fc:${f.color}"><code>${esc(f.raw)}</code><strong>${f.name}</strong><span>${esc(m2DescribeField(f))}</span></div>`).join('');
      const both = !fields[2].isAny && !fields[4].isAny;
      $('.m2c-say', el).innerHTML = `${label ? `${md(label)}。` : ''}${both ? '「日」和「星期」都有限制：**任一個符合就執行**（不是兩個都要符合）。' : ''}`;
      const runs = m2NextRuns(fields, startMs, count);
      const head = isUtc ? `<tr><th scope="col">#</th><th scope="col">UTC（cron 用的時間）</th><th scope="col">台北時間（+8）</th></tr>` : `<tr><th scope="col">#</th><th scope="col">下次執行（本機時間）</th></tr>`;
      const rows = runs.map((t, i) => `<tr><th scope="row">${i + 1}</th><td>${m2FormatWall(t)}</td>${isUtc ? `<td>${m2FormatWall(t + M2_TAIPEI_OFFSET_H * 3600000)}</td>` : ''}</tr>`).join('');
      $('.m2c-runs', el).innerHTML = `<div class="table-wrap" tabindex="0" role="region" aria-label="接下來的執行時間"><table><caption>從 ${esc(props.start.replace('T', ' '))}${isUtc ? '（UTC）' : ''}往後算的 ${runs.length} 次</caption><thead>${head}</thead><tbody>${rows || `<tr><td colspan="3">${M2_MAX_SCAN_DAYS} 天內都不會執行</td></tr>`}</tbody></table></div>`;
    }
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-m2c]');
      if (b) {
        const p = props.presets[Number(b.dataset.m2c)];
        $$('[data-m2c]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        input.value = p.expr;
        show(p.expr, p.label);
        return;
      }
      if (e.target.closest('[data-m2c-go]')) {
        $$('[data-m2c]', el).forEach((x) => x.setAttribute('aria-pressed', 'false'));
        show(input.value);
      }
    });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); show(input.value); } });
    input.value = props.presets[0].expr;
    show(props.presets[0].expr, props.presets[0].label);
  },
};

/* ---------- m2timeline：電腦睡著或關機時，排程會不會補跑 ---------- */
// props: { hourStep, lanes: [{ name, sub, events: [{ h, kind: 'run'|'late'|'skip', text }] }], bands: [{ from, to, kind: 'sleep'|'off', text }], notes: [{ h, text }] }
const M2_TL_HOURS = 72;
Widgets.m2timeline = {
  render(props) {
    const pct = (h) => `${(h / M2_TL_HOURS) * 100}%`;
    const bands = props.bands.map((b) => `<span class="m2t-band is-${b.kind}" style="left:${pct(b.from)};width:${pct(b.to - b.from)}" title="${esc(b.text)}"></span>`).join('');
    const days = [0, 24, 48].map((h, i) => `<span class="m2t-day" style="left:${pct(h)}">第 ${i + 1} 天</span>`).join('');
    return `<div class="m2t">
      <div class="m2t-legend"><span><i class="is-run"></i>準時執行</span><span><i class="is-late"></i>醒來或開機後補跑</span><span><i class="is-skip"></i>這次錯過</span><span><i class="sw is-sleep"></i>睡眠</span><span><i class="sw is-off"></i>關機</span></div>
      <div class="m2t-axis">${days}</div>
      ${props.lanes.map((l, i) => `<div class="m2t-lane" data-lane="${i}"><div class="m2t-name"><strong>${esc(l.name)}</strong><small>${md(l.sub)}</small></div><div class="m2t-track">${bands}<span class="m2t-head" aria-hidden="true"></span>${l.events.map((ev, j) => `<span class="m2t-ev is-${ev.kind}" data-h="${ev.h}" data-j="${j}" style="left:${pct(ev.h)}" title="${esc(ev.text)}"></span>`).join('')}</div></div>`).join('')}
      ${stepperControls('時間軸播放控制')}
      <p class="tw-note" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    const step = props.hourStep || 3;
    const count = Math.floor(M2_TL_HOURS / step) + 1;
    const heads = $$('.m2t-head', el);
    const note = $('.tw-note', el);
    function clock(h) {
      const day = Math.min(3, Math.floor(h / 24) + 1);
      const hh = h === M2_TL_HOURS ? 24 : h % 24;
      return `第 ${day} 天 ${String(hh).padStart(2, '0')}:00`;
    }
    function draw(i) {
      const h = Math.min(M2_TL_HOURS, i * step);
      heads.forEach((x) => { x.style.left = `${(h / M2_TL_HOURS) * 100}%`; });
      $$('.m2t-ev', el).forEach((ev) => ev.classList.toggle('is-shown', Number(ev.dataset.h) <= h));
      const band = props.bands.find((b) => h >= b.from && h < b.to);
      const latest = (props.notes || []).filter((n) => n.h <= h).pop();
      note.innerHTML = `<span class="step">${clock(h)}${band ? `・${esc(band.text)}` : '・電腦開著'}</span>${md(latest ? latest.text : '時間往前走，看看每一列在排定的時間做了什麼。')}`;
    }
    makeStepper(el, count, draw, { interval: props.interval || 500 });
  },
};

/* ---------- m2watch：檔案監看的原始事件 vs 真正要做的事 ---------- */
// props: { scenarios: [{ label, events: [{ t, type, name, to? }] }], quietMs, burstLimit }
const M2W_PLAY_SCALE = 0.45;
const M2W_TEMP = /\.(tmp|crdownload|part|download)$|^~\$/i;
function m2wSimulate(events, opts) {
  const { debounce, smallBuffer, rescan, quietMs, burstLimit } = opts;
  const out = [];
  let lost = 0;
  const lastTouch = new Map();
  events.forEach((ev, i) => {
    if (smallBuffer && i >= burstLimit) { lost += 1; return; }
    out.push({ t: ev.t, raw: true, text: `${ev.type}：${ev.to ? `${ev.name} → ${ev.to}` : ev.name}` });
    const name = ev.to || ev.name;
    if (ev.type === 'Deleted' || M2W_TEMP.test(name)) return;
    if (!debounce) out.push({ t: ev.t + 1, act: true, text: `執行動作：處理 ${name}` });
    else lastTouch.set(name, ev.t);
  });
  if (lost) out.push({ t: events[burstLimit].t, err: true, text: `Error：內部緩衝區滿了，後面 ${lost} 個事件遺失` });
  lastTouch.forEach((t, name) => out.push({ t: t + quietMs, act: true, text: `安靜 ${quietMs / 1000} 秒後執行：處理 ${name}` }));
  const endT = Math.max(...out.map((o) => o.t));
  if (lost && rescan) out.push({ t: endT + 500, act: true, text: `定時補掃：資料夾裡還有 ${lost} 個沒處理的檔案，補做` });
  return out.sort((a, b) => a.t - b.t);
}
Widgets.m2watch = {
  render(props, id) {
    return `<div class="m2w">
      <div class="chip-row" role="group" aria-label="選一個情境">${props.scenarios.map((s, i) => `<button type="button" class="btn small nb-press" data-m2w="${i}" aria-pressed="${i === 0}">${esc(s.label)}</button>`).join('')}</div>
      <div class="m2w-opts">
        <label><input type="checkbox" data-opt="debounce"> 去抖動：同一個檔案安靜 ${props.quietMs / 1000} 秒才處理</label>
        <label><input type="checkbox" data-opt="smallBuffer"> 緩衝區很小（模擬一次湧入太多事件）</label>
        <label><input type="checkbox" data-opt="rescan"> 加上定時補掃</label>
      </div>
      <div class="m2w-cols">
        <section><h4>作業系統送來的事件</h4><ol class="m2w-raw" aria-live="off"></ol></section>
        <section><h4>你的腳本做的事</h4><ol class="m2w-act" aria-live="polite"></ol></section>
      </div>
      <div class="tw-controls" role="group" aria-label="播放控制"><button type="button" class="btn small primary nb-press" data-m2w-play>❚❚ 暫停</button><button type="button" class="btn small nb-press" data-m2w-replay>重播</button></div>
      <p class="m2w-sum" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    let scenario = 0;
    let timer = null;
    let queue = [];
    let shown = 0;
    let paused = false;
    const playBtn = $('[data-m2w-play]', el);
    const opts = () => ({ ...Object.fromEntries($$('[data-opt]', el).map((c) => [c.dataset.opt, c.checked])), quietMs: props.quietMs, burstLimit: props.burstLimit });
    function append(item) {
      const li = document.createElement('li');
      li.className = item.err ? 'is-err' : '';
      li.innerHTML = `<small>${(item.t / 1000).toFixed(1)}s</small> ${esc(item.text)}`;
      $(item.raw || item.err ? '.m2w-raw' : '.m2w-act', el).appendChild(li);
    }
    function summary() {
      const acts = queue.filter((q) => q.act).length;
      const raws = queue.filter((q) => q.raw).length;
      $('.m2w-sum', el).innerHTML = md(`收到 **${raws}** 個事件，腳本執行了 ${acts} 次動作。`);
    }
    function tick() {
      if (paused || !document.body.contains(el)) return;
      if (shown >= queue.length) { summary(); playBtn.disabled = true; return; }
      append(queue[shown]);
      shown += 1;
      const gap = shown < queue.length ? Math.max(120, (queue[shown].t - queue[shown - 1].t) * M2W_PLAY_SCALE) : 0;
      timer = window.setTimeout(tick, gap);
    }
    function start() {
      window.clearTimeout(timer);
      $('.m2w-raw', el).innerHTML = '';
      $('.m2w-act', el).innerHTML = '';
      $('.m2w-sum', el).textContent = '';
      queue = m2wSimulate(props.scenarios[scenario].events, opts());
      shown = 0;
      paused = false;
      playBtn.disabled = false;
      playBtn.textContent = '❚❚ 暫停';
      if (prefersReducedMotion()) { queue.forEach(append); shown = queue.length; summary(); playBtn.disabled = true; return; }
      tick();
    }
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-m2w]');
      if (b) {
        scenario = Number(b.dataset.m2w);
        $$('[data-m2w]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        start();
        return;
      }
      if (e.target.closest('[data-m2w-replay]')) { start(); return; }
      if (e.target.closest('[data-m2w-play]')) {
        paused = !paused;
        playBtn.textContent = paused ? '▶ 繼續' : '❚❚ 暫停';
        if (!paused) tick();
      }
    });
    el.addEventListener('change', (e) => { if (e.target.closest('[data-opt]')) start(); });
    start();
  },
};

/* ---------- m3rename：批次改名的預覽（dry-run） ---------- */
// props: { files: [{ name, date: 'YYYY-MM-DD' }] }
const M3R_RULES = [
  ['date', '加上日期前綴（修改日期）'],
  ['dash', '空白改成 -'],
  ['lower', '全部小寫'],
  ['folder', '依副檔名分到資料夾'],
];
function m3rApply(file, rules) {
  const dot = file.name.lastIndexOf('.');
  let base = dot > 0 ? file.name.slice(0, dot) : file.name;
  let ext = dot > 0 ? file.name.slice(dot + 1) : '';
  if (rules.dash) base = base.trim().replace(/\s+/g, '-');
  if (rules.lower) { base = base.toLowerCase(); ext = ext.toLowerCase(); }
  if (rules.date && !/^\d{4}-\d{2}-\d{2}_/.test(base)) base = `${file.date}_${base}`;
  const name = ext ? `${base}.${ext}` : base;
  return rules.folder ? `${(ext || 'other').toLowerCase()}/${name}` : name;
}
Widgets.m3rename = {
  render() {
    return `<div class="m3r">
      <div class="m2w-opts" role="group" aria-label="改名規則">${M3R_RULES.map(([k, t], i) => `<label><input type="checkbox" data-rule="${k}"${i < 2 ? ' checked' : ''}> ${t}</label>`).join('')}</div>
      <div class="m3r-out" aria-live="polite"></div>
    </div>`;
  },
  hydrate(el, props) {
    function draw() {
      const rules = Object.fromEntries($$('[data-rule]', el).map((c) => [c.dataset.rule, c.checked]));
      const targets = props.files.map((f) => m3rApply(f, rules));
      // Windows 與 macOS 預設不分大小寫：比對時一律轉小寫
      const seen = new Map();
      targets.forEach((t) => seen.set(t.toLowerCase(), (seen.get(t.toLowerCase()) || 0) + 1));
      let clash = 0;
      let changed = 0;
      const rows = props.files.map((f, i) => {
        const t = targets[i];
        const isClash = seen.get(t.toLowerCase()) > 1;
        const same = t === f.name;
        if (isClash) clash += 1; else if (!same) changed += 1;
        const tag = isClash ? '<span class="label" style="--chip:var(--danger)">撞名</span>' : same ? '<span class="label" style="--chip:var(--neutral)">不變</span>' : '<span class="label" style="--chip:var(--success)">改名</span>';
        return `<tr><th scope="row"><code>${esc(f.name)}</code></th><td><code>${esc(t)}</code></td><td>${tag}</td></tr>`;
      }).join('');
      $('.m3r-out', el).innerHTML = `<div class="table-wrap" tabindex="0" role="region" aria-label="改名預覽"><table><caption>預覽（還沒動到任何檔案）：改名 ${changed} 個、撞名 ${clash} 個</caption><thead><tr><th scope="col">原本</th><th scope="col">改成</th><th scope="col">狀態</th></tr></thead><tbody>${rows}</tbody></table></div>
        <p class="m2w-sum">${clash ? md(`有 ${clash} 個檔案會改成同一個名字。真的執行時，後面那個會**失敗或覆蓋前面那個**，腳本要先停下來。`) : md('沒有撞名。確認清單沒問題，才把預覽換成真的執行。')}</p>`;
    }
    el.addEventListener('change', draw);
    draw();
  },
};

/* ---------- m3sync：複製 vs 鏡像同步，一步一步看 ---------- */
// props: { src: [{ name, ver }], dst: [{ name, ver }] }
Widgets.m3sync = {
  render(props, id) {
    return `<div class="m3s">
      <div class="m2w-opts" role="group" aria-label="同步模式">
        <label><input type="radio" name="${id}-mode" value="copy" checked> 只複製（robocopy /E、rsync -a）</label>
        <label><input type="radio" name="${id}-mode" value="mirror"> 鏡像（robocopy /MIR、rsync -a --delete）</label>
        <label><input type="checkbox" data-dry checked> 先預覽（robocopy /L、rsync -n）</label>
      </div>
      <div class="m3s-cols"><section><h4>來源</h4><ul class="m3s-src"></ul></section><section><h4>備份（目的地）</h4><ul class="m3s-dst"></ul></section></div>
      ${stepperControls('同步步驟控制')}
      <p class="tw-note" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    const STEPS = 4;
    let current = 0;
    const mode = () => $('input[type="radio"]:checked', el).value;
    const isDry = () => $('[data-dry]', el).checked;
    function plan() {
      const dst = new Map(props.dst.map((f) => [f.name, f.ver]));
      const srcNames = new Set(props.src.map((f) => f.name));
      return {
        add: props.src.filter((f) => !dst.has(f.name)).map((f) => f.name),
        upd: props.src.filter((f) => dst.has(f.name) && dst.get(f.name) !== f.ver).map((f) => f.name),
        del: props.dst.filter((f) => !srcNames.has(f.name)).map((f) => f.name),
      };
    }
    function draw(step) {
      current = step;
      const p = plan();
      const mirror = mode() === 'mirror';
      const dry = isDry();
      const applied = (k) => !dry && ((k === 'add' && step >= 1) || (k === 'upd' && step >= 2) || (k === 'del' && mirror && step >= 3));
      const marked = (k) => (k === 'add' && step >= 1) || (k === 'upd' && step >= 2) || (k === 'del' && step >= 3);
      $('.m3s-src', el).innerHTML = props.src.map((f) => `<li><code>${esc(f.name)}</code> <small>${esc(f.ver)}</small></li>`).join('');
      const names = [...new Set([...props.dst.map((f) => f.name), ...p.add])];
      $('.m3s-dst', el).innerHTML = names.map((n) => {
        const inDst = props.dst.find((f) => f.name === n);
        const srcF = props.src.find((f) => f.name === n);
        let cls = '';
        let tag = '';
        if (p.add.includes(n)) { if (!marked('add')) return ''; cls = applied('add') ? 'is-add' : 'is-plan'; tag = applied('add') ? '新增' : '會新增'; }
        else if (p.upd.includes(n) && marked('upd')) { cls = applied('upd') ? 'is-add' : 'is-plan'; tag = applied('upd') ? '已更新' : '會更新'; }
        else if (p.del.includes(n) && marked('del')) {
          if (!mirror) { cls = 'is-keep'; tag = '保留（只複製模式不刪）'; }
          else { cls = applied('del') ? 'is-del' : 'is-plan-del'; tag = applied('del') ? '已刪除' : '會刪除'; }
        }
        const ver = (p.upd.includes(n) && applied('upd')) ? srcF.ver : (inDst ? inDst.ver : srcF.ver);
        return `<li class="${cls}"><code>${esc(n)}</code> <small>${esc(ver)}</small>${tag ? ` <span class="m3s-tag">${tag}</span>` : ''}</li>`;
      }).join('');
      const texts = [
        '第 0 步：比對。工具先列出兩邊的檔名、大小、修改時間，還沒動任何東西。',
        `第 1 步：來源有、備份沒有的 ${p.add.length} 個檔案${dry ? '**會**被複製（預覽中，只列出來）' : '被複製過去'}。`,
        `第 2 步：兩邊都有、但內容不同的 ${p.upd.length} 個檔案${dry ? '**會**被覆蓋成新版' : '被覆蓋成新版'}。沒變的檔案跳過，這就是增量同步省時間的地方。`,
        mirror ? `第 3 步：備份裡有、來源已經沒有的 ${p.del.length} 個檔案${dry ? '**會被刪除**' : '**被刪除了**'}。如果來源那邊是你不小心刪掉的，備份也跟著沒了。` : `第 3 步：只複製模式不刪除備份裡多出來的 ${p.del.length} 個檔案，備份會越來越大，但不會因為來源誤刪而跟著消失。`,
        dry ? '第 4 步：預覽結束，目的地完全沒變。看過清單沒問題，才拿掉 /L 或 -n 真的執行。' : '第 4 步：同步完成。',
      ];
      $('.tw-note', el).innerHTML = `<span class="step">第 ${step} 步 / 共 ${STEPS} 步・${mirror ? '鏡像' : '只複製'}${dry ? '・預覽' : '・真的執行'}</span>${md(texts[step])}`;
    }
    makeStepper(el, STEPS + 1, draw, { interval: 2200 });
    el.addEventListener('change', () => draw(current));
  },
};

/* ---------- m3csv：CSV 的正確解析 vs 用逗號硬切 ---------- */
// props: { samples: [{ label, text }] }
function m3ParseCsv(text, delim) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i += 1; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === delim) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return { rows, unclosed: quoted };
}
Widgets.m3csv = {
  render(props, id) {
    return `<div class="m3c">
      <div class="chip-row" role="group" aria-label="範例資料">${props.samples.map((s, i) => `<button type="button" class="btn small nb-press" data-m3c="${i}" aria-pressed="${i === 0}">${esc(s.label)}</button>`).join('')}</div>
      <label for="${id}-ta" class="m3c-lb">CSV 原始文字（可以直接改）</label>
      <textarea id="${id}-ta" rows="5" spellcheck="false"></textarea>
      <div class="m2w-opts"><label>分隔符號 <select data-delim><option value=",">逗號 ,</option><option value=";">分號 ;</option><option value="tab">Tab</option></select></label><label><input type="checkbox" data-header checked> 第一行是欄位名稱</label></div>
      <div class="m3c-out" aria-live="polite"></div>
    </div>`;
  },
  hydrate(el, props) {
    const ta = $('textarea', el);
    function table(rows, header, caption) {
      const width = Math.max(...rows.map((r) => r.length));
      const head = header ? rows[0] : Array.from({ length: width }, (_, i) => `欄 ${i + 1}`);
      const body = header ? rows.slice(1) : rows;
      return `<div class="table-wrap" tabindex="0" role="region" aria-label="${esc(caption)}"><table><caption>${esc(caption)}</caption><thead><tr>${head.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${body.map((r) => `<tr>${Array.from({ length: width }, (_, i) => `<td class="${i >= r.length ? 'm3c-miss' : ''}">${esc(r[i] ?? '（缺）')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    }
    function draw() {
      const delim = $('[data-delim]', el).value === 'tab' ? '\t' : $('[data-delim]', el).value;
      const header = $('[data-header]', el).checked;
      const text = ta.value.replace(/^﻿/, '');
      const good = m3ParseCsv(text, delim);
      const naive = text.split(/\r?\n/).filter((l) => l !== '').map((l) => l.split(delim));
      const widths = new Set(good.rows.map((r) => r.length));
      const objs = header && good.rows.length > 1 ? good.rows.slice(1).map((r) => Object.fromEntries(good.rows[0].map((k, i) => [k, r[i] ?? null]))) : good.rows;
      const warn = [];
      if (good.unclosed) warn.push('有一個引號沒有關起來，後面的內容全被當成同一格。');
      if (widths.size > 1) warn.push('每一列的欄位數不一樣，可能是分隔符號選錯了。');
      $('.m3c-out', el).innerHTML = `${warn.length ? `<p class="m2w-sum"><span class="label" style="--chip:var(--warning)">注意</span> ${esc(warn.join(' '))}</p>` : ''}
        <div class="m3c-grid">${table(good.rows, header, '照規則解析（引號裡的逗號不算分隔）')}${table(naive, header, '用 split(",") 硬切')}</div>
        <pre class="m3c-json" tabindex="0" aria-label="轉成 JSON 的結果"><code>${esc(JSON.stringify(objs, null, 2))}</code></pre>`;
    }
    function load(i) { ta.value = props.samples[i].text; draw(); }
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-m3c]');
      if (!b) return;
      $$('[data-m3c]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      load(Number(b.dataset.m3c));
    });
    el.addEventListener('input', (e) => { if (e.target === ta) draw(); });
    el.addEventListener('change', draw);
    load(0);
  },
};

/* ==========================================================================
   模組 4、5 的互動元件（名稱以 m4／m5 開頭）
   ========================================================================== */

/* ---------- m4http：一次 HTTP 請求與回應的來回 ---------- */
// props: { scenarios: [{ label, method, req, status, res, server, handle }] }
//   req／res：原始訊息文字；server：伺服器檢查了什麼；handle：程式收到後怎麼處理
const M4HTTP_STEPS = 5;
Widgets.m4http = {
  render(props) {
    return `<div class="m4h">
      <div class="chip-row" role="group" aria-label="選一種情境">${props.scenarios.map((s, i) => `<button type="button" class="btn small nb-press" data-m4h="${i}" aria-pressed="${i === 0}">${esc(s.label)}</button>`).join('')}</div>
      <div class="m4h-stage">
        <div class="m4h-ends"><span class="m4h-end" data-end="client">你的程式</span><span class="m4h-end" data-end="server">API 伺服器</span></div>
        <div class="m4h-lane" aria-hidden="true"><div class="m4h-track"><span class="m4h-packet"></span></div></div>
      </div>
      ${stepperControls('HTTP 來回播放控制')}
      <p class="tw-note" aria-live="polite"></p>
      <pre class="m4h-msg" tabindex="0" aria-label="目前這一步的 HTTP 訊息"></pre>
    </div>`;
  },
  hydrate(el, props) {
    let sc = 0;
    const track = $('.m4h-track', el);
    const packet = $('.m4h-packet', el);
    const note = $('.tw-note', el);
    const msg = $('.m4h-msg', el);
    const client = $('[data-end="client"]', el);
    const server = $('[data-end="server"]', el);
    const kindOf = (code) => (code < 300 ? 'ok' : code < 500 ? 'client' : 'server');
    function draw(step, animate) {
      const s = props.scenarios[sc];
      track.classList.toggle('no-anim', !animate);
      track.classList.toggle('is-at-server', step === 1 || step === 2);
      packet.dataset.kind = step >= 3 ? kindOf(s.status) : 'req';
      packet.textContent = step >= 3 ? String(s.status) : step === 2 ? '…' : s.method;
      client.classList.toggle('is-on', step === 0 || step === 4);
      server.classList.toggle('is-on', step === 2);
      msg.textContent = step >= 3 ? s.res : s.req;
      const text = [
        `組好請求：方法 \`${s.method}\`、網址與標頭都在下面這段文字裡。`,
        '請求經過網路送到伺服器。',
        s.server,
        `伺服器回傳狀態碼 **${s.status}** 與內容。`,
        s.handle,
      ][step];
      note.innerHTML = `<span class="step">步驟 ${step + 1} / ${M4HTTP_STEPS}</span>${md(text)}`;
    }
    const stepper = makeStepper(el, M4HTTP_STEPS, draw, { interval: 2200 });
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-m4h]');
      if (!b) return;
      sc = Number(b.dataset.m4h);
      $$('[data-m4h]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      stepper.stop();
      stepper.go(0, false);
    });
  },
};

/* ---------- m4push：輪詢 vs Webhook 的時間軸 ---------- */
// props: { events: [事件發生的分鐘], duration: 總分鐘, interval: 預設輪詢間隔 }
const M4PUSH_PLAY_MS = 9000;
function m4PushPlan(events, duration, interval) {
  const polls = [];
  for (let t = interval; t <= duration; t += interval) polls.push(t);
  const waits = events.map((e) => {
    const hit = polls.find((p) => p >= e);
    return { e, at: hit == null ? duration : hit, missed: hit == null };
  });
  const busy = new Set(waits.filter((w) => !w.missed).map((w) => w.at));
  return { polls, waits, empty: polls.filter((p) => !busy.has(p)).length };
}
Widgets.m4push = {
  render(props, id) {
    const dur = props.duration || 60;
    return `<div class="m4p">
      <div class="lv-row"><label for="${id}-iv">輪詢間隔：<output data-m4p-iv></output> 分鐘</label>
        <input type="range" id="${id}-iv" data-m4p-range min="1" max="30" step="1" value="${props.interval || 5}"></div>
      <div class="m4p-lanes">
        <div class="m4p-row"><span class="m4p-name">事件</span><div class="m4p-lane" data-lane="ev"></div></div>
        <div class="m4p-row"><span class="m4p-name">輪詢</span><div class="m4p-lane" data-lane="poll"></div></div>
        <div class="m4p-row"><span class="m4p-name">Webhook</span><div class="m4p-lane" data-lane="hook"></div></div>
        <div class="m4p-row"><span class="m4p-name">時間</span><div class="lv-meter m4p-clock"><span class="lv-fill"></span></div></div>
        <div class="m4p-axis"><span>0 分</span><span>${dur} 分</span></div>
      </div>
      <div class="tw-controls" role="group" aria-label="時間軸播放控制">
        <button type="button" class="btn small primary nb-press" data-m4p="play">▶ 播放</button>
        <button type="button" class="btn small nb-press" data-m4p="all">直接看結果</button>
        <button type="button" class="btn small nb-press" data-m4p="reset">重設</button>
      </div>
      <div class="kn-rows" aria-live="polite"></div>
      <p class="jw-note m4p-note"></p>
    </div>`;
  },
  hydrate(el, props) {
    const dur = props.duration || 60;
    const events = props.events || [];
    const range = $('[data-m4p-range]', el);
    const playBtn = $('[data-m4p="play"]', el);
    const fill = $('.m4p-clock .lv-fill', el);
    const reduced = prefersReducedMotion();
    let interval = Number(range.value);
    let plan = m4PushPlan(events, dur, interval);
    let t = 0;
    let raf = 0;
    let last = 0;
    const pct = (m) => `${(m / dur) * 100}%`;
    function build() {
      plan = m4PushPlan(events, dur, interval);
      $('[data-lane="ev"]', el).innerHTML = events.map((e) => `<span class="m4p-mark ev" data-t="${e}" style="left:${pct(e)}" title="第 ${e} 分鐘"></span>`).join('');
      $('[data-lane="poll"]', el).innerHTML = plan.waits.map((w) => `<span class="m4p-wait" data-t="${w.at}" style="left:${pct(w.e)};width:${pct(w.at - w.e)}"></span>`).join('')
        + plan.polls.map((p) => `<span class="m4p-mark poll${plan.waits.some((w) => w.at === p && !w.missed) ? ' hit' : ''}" data-t="${p}" style="left:${pct(p)}"></span>`).join('');
      $('[data-lane="hook"]', el).innerHTML = events.map((e) => `<span class="m4p-mark hook" data-t="${e}" style="left:${pct(e)}"></span>`).join('');
      $('[data-m4p-iv]', el).textContent = interval;
    }
    function paint() {
      fill.style.transform = `scaleX(${t / dur})`;
      $$('[data-t]', el).forEach((m) => m.classList.toggle('is-on', Number(m.dataset.t) <= t + 1e-9));
      const polls = plan.polls.filter((p) => p <= t).length;
      const seen = plan.waits.filter((w) => w.at <= t);
      const hooks = events.filter((e) => e <= t).length;
      const avg = seen.length ? seen.reduce((s, w) => s + (w.at - w.e), 0) / seen.length : 0;
      const maxReq = Math.max(plan.polls.length, events.length, 1);
      $('.kn-rows', el).innerHTML = [
        { label: '輪詢：發出的請求', value: `${polls} 次`, ratio: polls / maxReq },
        { label: '輪詢：平均晚幾分鐘知道', value: `${avg.toFixed(1)} 分鐘`, ratio: avg / interval },
        { label: 'Webhook：收到的請求', value: `${hooks} 次`, ratio: hooks / maxReq },
      ].map((row) => `<div class="kn-row"><span>${esc(row.label)}</span><span class="lv-meter"><span class="lv-fill" style="transform:scaleX(${Math.max(0, Math.min(1, row.ratio))})"></span></span><strong>${esc(row.value)}</strong></div>`).join('');
      const done = t >= dur;
      $('.m4p-note', el).innerHTML = done
        ? md(`${dur} 分鐘內發生 ${events.length} 件事。每 ${interval} 分鐘輪詢一次：共 ${plan.polls.length} 次請求，其中 **${plan.empty} 次空手而回**${plan.waits.some((w) => w.missed) ? '，最後一件事要等到下一輪才會知道' : ''}。Webhook 只在事件發生時送 ${events.length} 次，幾秒內就到。`)
        : md(`時間：第 ${Math.floor(t)} 分鐘。橘色長條是「事情已經發生、你還不知道」的等待時間。`);
    }
    function stop() {
      window.cancelAnimationFrame(raf);
      raf = 0;
      if (!reduced) playBtn.textContent = '▶ 播放';
    }
    function tick(now) {
      if (!document.body.contains(el)) { stop(); return; }
      t = Math.min(dur, t + ((now - last) / M4PUSH_PLAY_MS) * dur);
      last = now;
      paint();
      if (t >= dur) { stop(); return; }
      raf = window.requestAnimationFrame(tick);
    }
    function play() {
      if (raf) { stop(); return; }
      if (reduced) { t = dur; paint(); return; }
      if (t >= dur) t = 0;
      playBtn.textContent = '❚❚ 暫停';
      last = performance.now();
      raf = window.requestAnimationFrame(tick);
    }
    if (reduced) playBtn.textContent = '看結果（已減少動態）';
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-m4p]');
      if (!b) return;
      if (b.dataset.m4p === 'play') play();
      if (b.dataset.m4p === 'all') { stop(); t = dur; paint(); }
      if (b.dataset.m4p === 'reset') { stop(); t = 0; paint(); }
    });
    range.addEventListener('input', () => { stop(); interval = Number(range.value); build(); t = dur; paint(); });
    window.addEventListener('hashchange', stop, { once: true });
    build();
    t = dur;
    paint();
  },
};

/* ---------- m4robots：robots.txt 規則比對（RFC 9309：最長相符優先，同長度 Allow 優先） ---------- */
// props: { robots: robots.txt 內容, ua: 爬蟲名稱, paths: [預設要試的路徑] }
function m4ParseRobots(text) {
  const groups = [];
  let cur = null;
  let lastWasAgent = false;
  text.split(/\r?\n/).forEach((raw, n) => {
    const line = raw.replace(/#.*$/, '').trim();
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) return;
    const key = m[1].toLowerCase();
    const value = m[2].trim();
    if (key === 'user-agent') {
      if (!cur || !lastWasAgent) { cur = { agents: [], rules: [] }; groups.push(cur); }
      cur.agents.push(value.toLowerCase());
      lastWasAgent = true;
      return;
    }
    lastWasAgent = false;
    if ((key === 'allow' || key === 'disallow') && cur) cur.rules.push({ allow: key === 'allow', path: value, line: n + 1 });
  });
  return groups;
}
function m4RobotsPattern(path) {
  const anchored = path.endsWith('$');
  const body = (anchored ? path.slice(0, -1) : path).split('*').map((p) => p.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*');
  return new RegExp(`^${body}${anchored ? '$' : ''}`);
}
function m4CheckRobots(text, ua, path) {
  const groups = m4ParseRobots(text);
  const token = ua.trim().toLowerCase();
  let picked = groups.filter((g) => g.agents.includes(token));
  let via = ua.trim();
  if (!picked.length) { picked = groups.filter((g) => g.agents.includes('*')); via = '*'; }
  const hits = picked.flatMap((g) => g.rules).filter((r) => r.path !== '' && m4RobotsPattern(r.path).test(path));
  hits.sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow));
  const winner = path === '/robots.txt' ? null : hits[0] || null;
  return { via: picked.length ? via : null, hits, winner, allowed: !winner || winner.allow };
}
Widgets.m4robots = {
  render(props, id) {
    return `<div class="m4r">
      <label class="m4r-lbl" for="${id}-txt">robots.txt 內容（可以改）</label>
      <textarea id="${id}-txt" class="m4r-txt" rows="9" spellcheck="false">${esc(props.robots)}</textarea>
      <div class="m4r-row">
        <label class="m4r-lbl" for="${id}-ua">你的爬蟲名稱</label><input id="${id}-ua" class="m4r-in" data-m4r="ua" type="text" value="${esc(props.ua || 'MyBot')}" autocomplete="off" spellcheck="false">
        <label class="m4r-lbl" for="${id}-path">要抓的路徑</label><input id="${id}-path" class="m4r-in" data-m4r="path" type="text" value="${esc((props.paths || ['/'])[0])}" autocomplete="off" spellcheck="false">
      </div>
      <div class="chip-row" role="group" aria-label="常見路徑">${(props.paths || []).map((p) => `<button type="button" class="btn small nb-press" data-m4r-path="${esc(p)}">${esc(p)}</button>`).join('')}</div>
      <div class="m4r-out" aria-live="polite"></div>
    </div>`;
  },
  hydrate(el) {
    const txt = $('textarea', el);
    const ua = $('[data-m4r="ua"]', el);
    const path = $('[data-m4r="path"]', el);
    const out = $('.m4r-out', el);
    function check() {
      const raw = path.value.trim() || '/';
      const p = raw.startsWith('/') ? raw : `/${raw}`;
      const r = m4CheckRobots(txt.value, ua.value || '*', p);
      const verdict = r.allowed ? '<span class="label" style="--chip:var(--success)">允許</span>' : '<span class="label" style="--chip:var(--danger)">不允許</span>';
      const group = r.via ? `套用的群組：\`User-agent: ${r.via}\`${r.via === '*' ? '（沒有專門寫給你的群組，所以用 *）' : ''}` : '沒有任何群組適用，所以全部允許';
      const rows = r.hits.length
        ? `<ol class="m4r-hits">${r.hits.map((h) => `<li${h === r.winner ? ' class="is-win"' : ''}>${md(`第 ${h.line} 行 \`${h.allow ? 'Allow' : 'Disallow'}: ${h.path}\`（長度 ${h.path.length}）${h === r.winner ? '：最長，採用這條' : ''}`)}</li>`).join('')}</ol>`
        : `<p class="m4r-note">${md(p === '/robots.txt' ? '`/robots.txt` 本身永遠可以讀。' : '沒有規則符合這個路徑，所以允許。')}</p>`;
      out.innerHTML = `<p class="m4r-verdict">${verdict} ${md(group)}</p>${rows}`;
    }
    el.addEventListener('input', (e) => { if (e.target.closest('textarea, input')) check(); });
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-m4r-path]'); if (b) { path.value = b.dataset.m4rPath; check(); } });
    check();
  },
};

/* ---------- m5flow：資料一筆一筆流過節點，四個平台各怎麼計費 ---------- */
// props: { items: [每筆資料的標籤], nodes: [{ name, kind: 'trigger'|'filter'|'action', pass: [通過的資料索引], note }] }
// 簡化的計費模型：
//   Zapier：每筆觸發資料各跑一次；每個成功的動作步驟 1 task；觸發與篩選不算
//   Make：觸發模組每次執行 1 credit；之後每個模組每筆資料 1 credit；篩選設在連線上不算
//   n8n：整條工作流跑一次算 1 次執行，不論幾筆、幾個節點
//   Power Automate：觸發與每個動作（含條件判斷）每執行一次算 1 個請求；假設觸發器每筆資料各觸發一次
const M5FLOW_UNITS = [
  { key: 'zap', label: 'Zapier：task' },
  { key: 'make', label: 'Make：credit' },
  { key: 'n8n', label: 'n8n：執行次數' },
  { key: 'pa', label: 'Power Automate：請求' },
];
const M5FLOW_KIND = { trigger: '觸發', filter: '篩選', action: '動作' };
const M5FLOW_CHIP = { trigger: 'm2', filter: 'm0', action: 'm5' };
function m5FlowCount(props, upto) {
  const c = { zap: 0, make: 0, n8n: 0, pa: 0 };
  props.nodes.slice(0, upto + 1).forEach((n, i) => {
    const input = i ? props.nodes[i - 1].pass.length : props.items.length;
    if (n.kind === 'trigger') { c.make += 1; c.n8n += 1; c.pa += n.pass.length; }
    if (n.kind === 'filter') c.pa += input;
    if (n.kind === 'action') { c.zap += n.pass.length; c.make += n.pass.length; c.pa += n.pass.length; }
  });
  return c;
}
Widgets.m5flow = {
  render(props) {
    return `<div class="m5f">
      <ol class="m5f-nodes">${props.nodes.map((n, i) => `<li class="m5f-node">
        <div class="m5f-head"><span class="label" style="--chip:var(--${M5FLOW_CHIP[n.kind]})">${i + 1}・${M5FLOW_KIND[n.kind]}</span><strong>${esc(n.name)}</strong></div>
        <ul class="m5f-items"></ul>
      </li>`).join('')}</ol>
      ${stepperControls('工作流播放控制')}
      <p class="tw-note" aria-live="polite"></p>
      <div class="kn-rows m5f-count"></div>
    </div>`;
  },
  hydrate(el, props) {
    const nodes = $$('.m5f-node', el);
    const note = $('.tw-note', el);
    const total = m5FlowCount(props, props.nodes.length - 1);
    const maxUnit = Math.max(1, ...Object.values(total));
    function draw(step, animate) {
      nodes.forEach((li, i) => {
        const n = props.nodes[i];
        const input = i ? props.nodes[i - 1].pass : props.items.map((x, j) => j);
        li.classList.toggle('is-active', i === step);
        li.classList.toggle('is-pending', i > step);
        $('.m5f-items', li).innerHTML = i > step ? '' : input.map((j, k) => {
          const ok = n.pass.includes(j);
          return `<li class="${ok ? '' : 'is-drop'}${animate && i === step ? ' enter' : ''}" style="--i:${k}">${ok ? '' : '✗ '}${esc(props.items[j])}</li>`;
        }).join('');
      });
      const c = m5FlowCount(props, step);
      note.innerHTML = `<span class="step">節點 ${step + 1} / ${props.nodes.length}</span>${md(props.nodes[step].note || '')}`;
      $('.m5f-count', el).innerHTML = M5FLOW_UNITS.map((u) => `<div class="kn-row"><span>${esc(u.label)}</span><span class="lv-meter"><span class="lv-fill" style="transform:scaleX(${c[u.key] / maxUnit})"></span></span><strong>${c[u.key]}</strong></div>`).join('');
    }
    makeStepper(el, props.nodes.length, draw, { interval: 2600 });
  },
};

/* ---------- m8guard：刪除前的護欄模擬（模組 8-2） ---------- */
// props: { title, files: [{ name, days }], keepDays, limit, defaults: { bug, dry, limit, backup } }
const M8G_STEP_MS = 2400;
const M8G_OPTIONS = [
  ['bug', '製造 bug：天數變數是空的'],
  ['dry', '護欄 1：先 dry-run，只列清單'],
  ['limit', '護欄 2：數量上限'],
  ['backup', '護欄 3：刪除前先備份'],
];
/* 依開關組出每一步的畫面狀態 */
function m8gBuildSteps(props, opt) {
  const files = props.files;
  const hits = files.map((f, i) => (opt.bug || f.days > props.keepDays ? i : -1)).filter((i) => i >= 0);
  const hitSet = new Set(hits);
  const names = hits.map((i) => files[i].name);
  const steps = [];
  steps.push({ hit: new Set(), gone: new Set(), bak: new Set(), log: [`掃描 Downloads：${files.length} 個檔案`], note: '腳本先列出資料夾裡的全部檔案。到這裡為止只有讀取，什麼都還沒改。' });
  const filterLog = [`條件：最後修改早於 ${opt.bug ? '0' : props.keepDays} 天前`, `符合條件：${hits.length} 個`];
  steps.push({ hit: hitSet, gone: new Set(), bak: new Set(), log: filterLog, note: opt.bug
    ? '天數變數是空的，「早於 0 天前」等於「早於現在」，所以**每個檔案都符合**。腳本不會覺得哪裡不對，它只是照做。'
    : `只有 ${hits.length} 個檔案超過 ${props.keepDays} 天，和預期一致。` });
  if (opt.dry) {
    steps.push({ hit: hitSet, gone: new Set(), bak: new Set(), log: [...names.map((n) => `會刪除：${n}`), '（dry-run：什麼都沒刪）'], note: opt.bug
      ? '清單裡出現昨天的報表和合約，一看就知道條件寫錯。**停在這裡，什麼都沒壞**：修好變數再跑一次 dry-run。'
      : '清單和預期一致。確認後關掉 dry-run 再跑，才會真的刪。' });
    return steps;
  }
  if (opt.limit && hits.length > props.limit) {
    steps.push({ hit: hitSet, gone: new Set(), bak: new Set(), log: [`要刪 ${hits.length} 個，超過上限 ${props.limit} 個`, '停止，什麼都沒刪'], note: '沒有人看清單，但數量上限擋下來了。上限擋不住「數量正常但刪錯檔」的情況，所以要和 dry-run 搭配。' });
    return steps;
  }
  const bak = opt.backup ? hitSet : new Set();
  if (opt.backup) {
    steps.push({ hit: hitSet, gone: new Set(), bak, log: [`已複製 ${hits.length} 個到 cleanup-backup/`], note: '先把要刪的檔案複製到備份資料夾。備份失敗的檔案，就不要刪。' });
  }
  const lost = hits.filter((i) => files[i].days <= props.keepDays).length;
  let note = `刪對了，但沒有退路：如果哪天條件寫錯，${hits.length} 個檔案就回不來。`;
  if (opt.backup) note = lost ? `刪錯了 ${lost} 個不該刪的檔案，但全部都在備份裡，可以還原。` : '刪對了，而且備份還在：發現問題時可以還原。';
  else if (lost) note = `${hits.length} 個檔案永久消失，其中 ${lost} 個根本不該刪（包括昨天的報表）。這就是沒有任何護欄的結果。`;
  steps.push({ hit: hitSet, gone: hitSet, bak, log: [`已刪除 ${hits.length} 個`], note });
  return steps;
}
Widgets.m8guard = {
  render(props, id) {
    return `<div class="m8g">
      <div class="m8g-head"><span class="label" style="--chip:var(--m8)">模擬</span><span>${esc(props.title || '清理下載資料夾')}</span></div>
      <fieldset class="m8g-opts"><legend>開關：改了之後從第 1 步重新開始</legend>
        ${M8G_OPTIONS.map(([k, t]) => `<label><input type="checkbox" id="${id}-${k}" data-m8g="${k}"${props.defaults && props.defaults[k] ? ' checked' : ''}><span>${esc(k === 'limit' ? `${t}（超過 ${props.limit} 個就停）` : t)}</span></label>`).join('')}
      </fieldset>
      <div class="m8g-stage"></div>
    </div>`;
  },
  hydrate(el, props) {
    const stage = $('.m8g-stage', el);
    const fileLi = (f, i) => `<li data-i="${i}"><span class="nm">${esc(f.name)}</span><span class="age">${f.days} 天</span></li>`;
    function build() {
      const opt = {};
      $$('[data-m8g]', el).forEach((b) => { opt[b.dataset.m8g] = b.checked; });
      const steps = m8gBuildSteps(props, opt);
      stage.innerHTML = `<div class="m8g-run">
        <div class="m8g-cols">
          <section aria-label="Downloads 資料夾"><h4>Downloads</h4><ul class="m8g-src">${props.files.map(fileLi).join('')}</ul></section>
          <section aria-label="備份資料夾"><h4>cleanup-backup</h4><ul class="m8g-bak">${props.files.map(fileLi).join('')}</ul></section>
        </div>
        <pre class="m8g-log" tabindex="0" aria-label="腳本輸出"></pre>
        <p class="m8g-note" aria-live="polite"></p>
        ${stepperControls('護欄模擬的播放控制')}
      </div>`;
      const run = $('.m8g-run', stage);
      const log = $('.m8g-log', run);
      const note = $('.m8g-note', run);
      function draw(step, animate) {
        const s = steps[step];
        run.classList.toggle('no-anim', !animate);
        $$('.m8g-src li', run).forEach((li) => {
          const i = Number(li.dataset.i);
          li.classList.toggle('is-hit', s.hit.has(i) && !s.gone.has(i));
          li.classList.toggle('is-gone', s.gone.has(i));
        });
        $$('.m8g-bak li', run).forEach((li) => {
          const isIn = s.bak.has(Number(li.dataset.i));
          li.classList.toggle('is-in', isIn);
          li.setAttribute('aria-hidden', String(!isIn));
        });
        log.textContent = steps.slice(0, step + 1).flatMap((x) => x.log).join('\n');
        log.scrollTop = log.scrollHeight;
        note.innerHTML = `<span class="step">第 ${step + 1} 步 / 共 ${steps.length} 步</span> ${md(s.note)}`;
      }
      makeStepper(run, steps.length, draw, { interval: M8G_STEP_MS });
    }
    el.addEventListener('change', (e) => { if (e.target.closest('[data-m8g]')) build(); });
    build();
  },
};

/* ==========================================================================
   模組 6、7 的互動元件（m6loop、m6hookgate、m7idem、m7retry、m7heartbeat）
   ========================================================================== */

/* ---------- m6loop：claude -p 的代理迴圈逐步播放 ---------- */
// props: { nodes: [名稱×4], steps: [{ node, line, note }] }；node 是 0–3 的節點編號
const M6_LOOP_POS = [[110, 70], [450, 70], [450, 230], [110, 230]];
Widgets.m6loop = {
  render(props) {
    const nodes = props.nodes.map((name, i) => {
      const [x, y] = M6_LOOP_POS[i];
      return `<g class="m6l-node" data-node="${i}"><rect x="${x - 95}" y="${y - 38}" width="190" height="76" rx="0" class="fill-surface stroke-ink" stroke-width="4"/><text x="${x}" y="${y + 8}" text-anchor="middle" font-size="22" font-weight="900">${esc(name)}</text></g>`;
    }).join('');
    return `<div class="m6l">
      <svg viewBox="0 0 560 300" role="img" aria-label="代理迴圈：${props.nodes.map(esc).join('、')}，依順時針方向重複，直到模型不再呼叫工具">
        <path d="M205 70 H355 M450 108 V192 M355 230 H205 M110 192 V108" class="stroke-ink" stroke-width="4" fill="none" stroke-dasharray="10 8"/>
        ${nodes}
      </svg>
      <pre class="m6l-log" tabindex="0" aria-label="輸出的事件"></pre>
      ${stepperControls('代理迴圈播放控制')}
      <p class="tw-note" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    const log = $('.m6l-log', el);
    const note = $('.tw-note', el);
    const nodes = $$('.m6l-node', el);
    function draw(step) {
      const s = props.steps[step];
      nodes.forEach((n, i) => n.classList.toggle('is-on', i === s.node));
      log.textContent = props.steps.slice(0, step + 1).map((x) => x.line).filter(Boolean).join('\n');
      log.scrollTop = log.scrollHeight;
      note.innerHTML = `<span class="step">步驟 ${step + 1} / ${props.steps.length}</span>${md(s.note || '')}`;
    }
    makeStepper(el, props.steps.length, draw, { interval: 2600 });
  },
};

/* ---------- m6hookgate：一個工具呼叫經過哪些關卡 ---------- */
// props: { calls: [{ label, call, gates: [{ name, result, verdict: 'pass'|'stop'|'ask'|'skip' }], outcome }] }
const M6_VERDICT = { pass: ['通過', 'var(--success)'], stop: ['擋下', 'var(--danger)'], ask: ['問人', 'var(--warning)'], skip: ['沒經過', 'var(--neutral)'] };
Widgets.m6hookgate = {
  render(props) {
    return `<div class="m6g">
      <div class="chip-row" role="group" aria-label="選一個工具呼叫">${props.calls.map((c, i) => `<button type="button" class="btn small nb-press" data-call="${i}" aria-pressed="${i === 0}">${esc(c.label)}</button>`).join('')}</div>
      <p class="m6g-call"></p>
      <ol class="m6g-gates" aria-live="polite"></ol>
      <p class="m6g-out"></p>
    </div>`;
  },
  hydrate(el, props) {
    function show(i) {
      const c = props.calls[i];
      $('.m6g-call', el).innerHTML = `工具呼叫：<code>${esc(c.call)}</code>`;
      $('.m6g-gates', el).innerHTML = c.gates.map((g) => {
        const [word, color] = M6_VERDICT[g.verdict] || M6_VERDICT.skip;
        return `<li class="m6g-gate is-${esc(g.verdict)}"><span class="label" style="--chip:${color}">${word}</span><strong>${esc(g.name)}</strong><span>${md(g.result)}</span></li>`;
      }).join('');
      $('.m6g-out', el).innerHTML = `<strong>結果：</strong>${md(c.outcome)}`;
      $$('[data-call]', el).forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.call) === i)));
    }
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-call]'); if (b) show(Number(b.dataset.call)); });
    show(0);
  },
};

/* ---------- m7idem：同一支匯入腳本跑兩次 ---------- */
// props: { orders: [{ id, amount }] }
const M7_CRASH_AFTER = 2;
Widgets.m7idem = {
  render() {
    return `<div class="m7i">
      <div class="chip-row" role="group" aria-label="選腳本版本">
        <button type="button" class="btn small nb-press" data-ver="append" aria-pressed="true">版本 A：直接附加</button>
        <button type="button" class="btn small nb-press" data-ver="upsert" aria-pressed="false">版本 B：依訂單編號覆寫</button>
      </div>
      <div class="chip-row" role="group" aria-label="執行">
        <button type="button" class="btn small primary nb-press" data-act="run">跑一次</button>
        <button type="button" class="btn small nb-press" data-act="crash">跑到第 ${M7_CRASH_AFTER} 筆就當掉</button>
        <button type="button" class="btn small nb-press" data-act="reset">清空帳本</button>
      </div>
      <div class="m7i-grid">
        <div><span class="label" style="--chip:var(--m7)">ledger.csv</span><ul class="m7i-rows" aria-live="polite"></ul></div>
        <div><span class="label" style="--chip:var(--neutral)">執行紀錄</span><ul class="m7i-log"></ul></div>
      </div>
      <p class="m7i-sum" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    const orders = props.orders;
    let version = 'append';
    let rows = [];
    let runs = [];
    function apply(limit) {
      const batch = orders.slice(0, limit);
      if (version === 'append') rows = rows.concat(batch);
      else batch.forEach((o) => { const at = rows.findIndex((r) => r.id === o.id); if (at === -1) rows.push(o); else rows[at] = o; });
    }
    function draw() {
      const seen = {};
      $('.m7i-rows', el).innerHTML = rows.length ? rows.map((r) => {
        const dup = seen[r.id];
        seen[r.id] = true;
        return `<li class="${dup ? 'is-dup' : ''}"><code>${esc(r.id)}</code> ${r.amount.toLocaleString()} 元${dup ? ' <strong>重複</strong>' : ''}</li>`;
      }).join('') : '<li class="is-empty">（空的）</li>';
      $('.m7i-log', el).innerHTML = runs.length ? runs.map((r) => `<li>${esc(r)}</li>`).join('') : '<li class="is-empty">（還沒跑）</li>';
      const total = rows.reduce((sum, r) => sum + r.amount, 0);
      const truth = orders.reduce((sum, r) => sum + r.amount, 0);
      const dups = rows.length - new Set(rows.map((r) => r.id)).size;
      $('.m7i-sum', el).innerHTML = `帳本 ${rows.length} 列、合計 ${total.toLocaleString()} 元；正確答案是 ${orders.length} 列、${truth.toLocaleString()} 元。${dups ? `多了 ${dups} 列重複，月報會算錯。` : rows.length === orders.length ? '和正確答案一致。' : '還沒匯完，再跑一次補齊。'}`;
      $$('[data-ver]', el).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.ver === version)));
    }
    el.addEventListener('click', (e) => {
      const v = e.target.closest('[data-ver]');
      if (v) { version = v.dataset.ver; rows = []; runs = []; draw(); return; }
      const a = e.target.closest('[data-act]');
      if (!a) return;
      const label = version === 'append' ? 'A' : 'B';
      if (a.dataset.act === 'run') { apply(orders.length); runs.push(`版本 ${label}：匯入 ${orders.length} 筆，正常結束`); }
      if (a.dataset.act === 'crash') { apply(M7_CRASH_AFTER); runs.push(`版本 ${label}：寫完 ${M7_CRASH_AFTER} 筆後當掉（exit 1）`); }
      if (a.dataset.act === 'reset') { rows = []; runs = []; }
      draw();
    });
    draw();
  },
};

/* ---------- m7retry：重試等待時間的時間軸 ---------- */
// props: { clients }；同時失敗的用戶端數量，用來看「一起重試」的尖峰
const M7_MAX_ATTEMPTS = 7;
function m7Seeded(seed) {
  let s = seed;
  return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
}
/** 算出每個用戶端每次嘗試的時間點（秒）：第 0 次在 0 秒 */
function m7Schedule({ base, cap, attempts, jitter, clients }) {
  const rand = m7Seeded(7);
  return Array.from({ length: clients }, () => {
    const times = [0];
    for (let k = 1; k < attempts; k += 1) {
      const ceiling = Math.min(cap, base * 2 ** (k - 1));
      const wait = jitter ? rand() * ceiling : ceiling;
      times.push(times[k - 1] + wait);
    }
    return times;
  });
}
Widgets.m7retry = {
  render(props, id) {
    const sliders = [
      ['base', '第一次等待（base）', 1, 10, 1, 1, '秒'],
      ['cap', '單次等待上限（cap）', 5, 120, 5, 30, '秒'],
      ['attempts', '總嘗試次數（含第一次）', 2, M7_MAX_ATTEMPTS, 1, 6, '次'],
    ];
    return `<div class="jw m7r">
      <div class="jw-head"><span class="label" style="--chip:var(--m7)">模擬</span><span class="grow">${props.clients} 個排程同時打同一個 API，全部失敗後開始重試</span></div>
      <div class="lv-sliders">${sliders.map(([sid, label, min, max, step, value, unit]) => `<div class="lv-row"><label for="${id}-${sid}">${label}：<output data-out="${sid}">${value}</output> ${unit}</label><input type="range" id="${id}-${sid}" data-k="${sid}" min="${min}" max="${max}" step="${step}" value="${value}"></div>`).join('')}</div>
      <div class="chip-row" role="group" aria-label="抖動">
        <button type="button" class="btn small nb-press" data-jit="0" aria-pressed="true">不加抖動</button>
        <button type="button" class="btn small nb-press" data-jit="1" aria-pressed="false">加全抖動（full jitter）</button>
      </div>
      <div class="m7r-stage"></div>
      <p class="jw-note m7r-sum" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    const v = { base: 1, cap: 30, attempts: 6, jitter: false, clients: props.clients || 5 };
    let shown = 0;
    function lane(times, upto, total) {
      return times.map((t, k) => (k > upto ? '' : `<span class="m7r-dot${k === 0 ? ' is-first' : ''}${k === upto ? ' is-now' : ''}" style="left:${(t / total) * 100}%" title="第 ${k + 1} 次：${t.toFixed(1)} 秒"></span>`)).join('');
    }
    function build() {
      const plan = m7Schedule(v);
      const total = Math.max(1, ...plan.map((t) => t[t.length - 1]));
      const stage = document.createElement('div');
      stage.className = 'm7r-stage';
      stage.innerHTML = `<div class="m7r-lanes">${plan.map((_, c) => `<div class="m7r-lane"><span class="m7r-name">排程 ${c + 1}</span><div class="m7r-track" data-lane="${c}"></div></div>`).join('')}</div>
        <div class="m7r-axis"><span>0 秒</span><span>${total.toFixed(0)} 秒</span></div>
        ${stepperControls('重試播放控制')}
        <p class="tw-note" aria-live="polite"></p>`;
      $('.m7r-stage', el).replaceWith(stage);
      const draw = (step) => {
        shown = step;
        $$('[data-lane]', stage).forEach((track, c) => { track.innerHTML = lane(plan[c], step, total); });
        const at = plan.map((t) => t[step]);
        const spread = Math.max(...at) - Math.min(...at);
        const ceiling = step === 0 ? 0 : Math.min(v.cap, v.base * 2 ** (step - 1));
        $('.tw-note', stage).innerHTML = step === 0
          ? `<span class="step">第 1 次嘗試</span>${v.clients} 個排程在同一秒送出請求，全部失敗。`
          : `<span class="step">第 ${step + 1} 次嘗試</span>這次的等待上限是 ${ceiling} 秒${v.cap <= v.base * 2 ** (step - 1) ? '（已碰到 cap）' : ''}；${v.jitter ? `每個排程在 0–${ceiling} 秒之間隨機挑，最早和最晚相差 ${spread.toFixed(1)} 秒。` : '大家等一樣久，又在同一秒撞上去。'}`;
      };
      makeStepper(stage, v.attempts, draw, { interval: 1800, start: Math.min(shown, v.attempts - 1) });
      const last = plan[0][v.attempts - 1];
      $('.m7r-sum', el).innerHTML = v.jitter
        ? `加了抖動，${v.attempts} 次嘗試平均落在約 ${(plan.reduce((s, t) => s + t[t.length - 1], 0) / plan.length).toFixed(1)} 秒內，請求被打散，伺服器比較有機會喘過氣。`
        : `不加抖動：最後一次嘗試在第 ${last.toFixed(0)} 秒，${v.clients} 個排程每一次都同時送出，尖峰一直存在。`;
    }
    el.addEventListener('input', (e) => {
      const s = e.target.closest('[data-k]');
      if (!s) return;
      v[s.dataset.k] = Number(s.value);
      $(`[data-out="${s.dataset.k}"]`, el).textContent = s.value;
      build();
    });
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-jit]');
      if (!b) return;
      v.jitter = b.dataset.jit === '1';
      $$('[data-jit]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      build();
    });
    build();
  },
};

/* ---------- m7heartbeat：心跳停掉後多久會被發現 ---------- */
// props: { hours, grace, stops: [null 或第幾小時停] }；每小時該有一次心跳
Widgets.m7heartbeat = {
  render(props) {
    return `<div class="m7h">
      <div class="chip-row" role="group" aria-label="工作在哪個時間點停掉">${props.stops.map((s, i) => `<button type="button" class="btn small nb-press" data-stop="${i}" aria-pressed="${i === 0}">${s == null ? '一直正常' : `第 ${s} 小時起停掉`}</button>`).join('')}</div>
      <div class="m7h-grid" role="table" aria-label="每小時的狀態" style="--n:${props.hours}">
        <div class="m7h-row" role="row"><span class="m7h-head" role="rowheader">小時</span>${Array.from({ length: props.hours }, (_, h) => `<span role="cell" class="m7h-cell m7h-hour">${h}</span>`).join('')}</div>
        <div class="m7h-row" role="row"><span class="m7h-head" role="rowheader">心跳</span>${Array.from({ length: props.hours }, () => '<span role="cell" class="m7h-cell" data-ping></span>').join('')}</div>
        <div class="m7h-row" role="row"><span class="m7h-head" role="rowheader">監控</span>${Array.from({ length: props.hours }, () => '<span role="cell" class="m7h-cell" data-state></span>').join('')}</div>
      </div>
      ${stepperControls('心跳播放控制')}
      <p class="tw-note" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    let stopAt = props.stops[0];
    let current = 0;
    const pings = $$('[data-ping]', el);
    const states = $$('[data-state]', el);
    const alive = (h) => stopAt == null || h < stopAt;
    function stateAt(h) {
      let last = -1;
      for (let i = 0; i <= h; i += 1) if (alive(i)) last = i;
      const gap = h - last;
      if (gap <= 0) return ['正常', 'up'];
      if (gap <= props.grace) return ['遲到', 'late'];
      return ['當機', 'down'];
    }
    function draw(step) {
      current = step;
      let alertAt = null;
      pings.forEach((cell, h) => {
        cell.textContent = h > step ? '' : alive(h) ? '✓' : '—';
        cell.className = `m7h-cell${h > step ? '' : alive(h) ? ' is-ping' : ' is-miss'}`;
      });
      states.forEach((cell, h) => {
        const [word, kind] = stateAt(h);
        if (kind === 'down' && alertAt == null) alertAt = h;
        cell.textContent = h > step ? '' : word;
        cell.className = `m7h-cell${h > step ? '' : ` is-${kind}`}${h === alertAt && h <= step ? ' is-alert' : ''}`;
      });
      const [word] = stateAt(step);
      let msg = `第 ${step} 小時：監控狀態「${word}」。`;
      if (stopAt != null && step >= stopAt) msg += alertAt != null && step >= alertAt ? ` 第 ${alertAt} 小時發出警報，距離工作停掉 ${alertAt - stopAt} 小時。沒有心跳監控的話，要等到有人發現報表沒更新。` : ' 工作已經停了，但還在寬限時間內，先不吵你。';
      $('.tw-note', el).innerHTML = `<span class="step">每小時一次心跳＋寬限 ${props.grace} 小時</span>${msg}`;
    }
    const stepper = makeStepper(el, props.hours, draw, { interval: 1200 });
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-stop]');
      if (!b) return;
      stopAt = props.stops[Number(b.dataset.stop)];
      $$('[data-stop]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      stepper.go(current, false);
    });
  },
};

/* ---------- 模組 0、1 的互動元件 ---------- */

/* m0trigger：一週裡的觸發，逐次播放資料從觸發器流到結果
   props: { events: [{ when, kind: 'time'|'event'|'manual', trigger, action, result, note }] } */
const M0_KIND = { time: { name: '時間', chip: 'var(--m2)' }, event: { name: '事件', chip: 'var(--m6)' }, manual: { name: '手動', chip: 'var(--m5)' } };
Widgets.m0trigger = {
  render(props) {
    return `<div class="m0tr">
      <div class="m0tr-clock"><span class="label" style="--chip:var(--m0)">時間</span><strong class="m0tr-when" aria-live="polite"></strong><span class="label m0tr-kind"></span></div>
      <svg viewBox="0 0 600 170" role="img" aria-label="觸發器、動作、結果三格，觸發時一顆資料點從左往右移動">
        <rect x="6" y="20" width="180" height="130" class="m0tr-box" data-part="trigger"/>
        <rect x="210" y="20" width="180" height="130" class="m0tr-box" data-part="action"/>
        <rect x="414" y="20" width="180" height="130" class="m0tr-box" data-part="result"/>
        <text x="96" y="50" text-anchor="middle" class="m0tr-h">觸發器</text>
        <text x="300" y="50" text-anchor="middle" class="m0tr-h">動作</text>
        <text x="504" y="50" text-anchor="middle" class="m0tr-h">結果</text>
        <circle cx="96" cy="128" r="11" class="m0tr-dot"/>
      </svg>
      <div class="m0tr-cards"><p data-t="trigger"></p><p data-t="action"></p><p data-t="result"></p></div>
      ${stepperControls('觸發播放控制')}
      <p class="tw-note" aria-live="polite"></p>
      <div class="m0tr-log"><span class="label" style="--chip:var(--m4)">已留下的結果</span><ol></ol></div>
    </div>`;
  },
  hydrate(el, props) {
    const events = props.events || [];
    const dot = $('.m0tr-dot', el);
    const note = $('.tw-note', el);
    const kindEl = $('.m0tr-kind', el);
    function draw(step, animate) {
      const ev = events[step];
      $('.m0tr-when', el).textContent = ev.when;
      kindEl.textContent = `${M0_KIND[ev.kind].name}觸發`;
      kindEl.style.setProperty('--chip', M0_KIND[ev.kind].chip);
      $('[data-t="trigger"]', el).textContent = ev.trigger;
      $('[data-t="action"]', el).textContent = ev.action;
      $('[data-t="result"]', el).textContent = ev.result;
      $$('.m0tr-box', el).forEach((b) => b.setAttribute('data-kind', ev.kind));
      dot.classList.remove('is-run', 'is-done');
      if (animate) { void dot.getBoundingClientRect(); dot.classList.add('is-run'); }
      else dot.classList.add('is-done');
      $('.m0tr-log ol', el).innerHTML = events.slice(0, step + 1).map((e) => `<li><strong>${esc(e.when)}</strong>　${esc(e.result)}</li>`).join('');
      note.innerHTML = `<span class="step">第 ${step + 1} 次觸發 / 共 ${events.length} 次</span>${md(ev.note || '')}`;
    }
    makeStepper(el, events.length, draw, { interval: 2600 });
  },
};

/* m0picker：依任務特性建議路線（沒有標準答案，選完看理由） */
const M0_PICK_Q = [
  { id: 'freq', label: '多常做？', opts: [['often', '每天或每週'], ['monthly', '每月'], ['rare', '一年幾次']] },
  { id: 'where', label: '資料在哪裡？', opts: [['local', '自己電腦的檔案'], ['cloud', '雲端服務之間'], ['gui', '只有操作畫面']] },
  { id: 'text', label: '要讀懂自由文字嗎？', opts: [['no', '格式固定'], ['yes', '要理解內容']] },
  { id: 'code', label: '願意寫一點程式嗎？', opts: [['yes', '願意'], ['no', '完全不想']] },
];
function m0Route(a) {
  const steps = [];
  const why = [];
  if (a.freq === 'rare') {
    steps.push(['檢查清單', '0-2']);
    why.push('一年只做幾次，時間帳很難回本；先把步驟寫成清單，下次照做不漏。');
    return { steps, why };
  }
  if (a.where === 'local') {
    steps.push(a.code === 'yes' ? ['腳本', '第 1 部'] : ['捷徑或桌面流程', '5-3']);
    why.push(a.code === 'yes' ? '資料在自己電腦，腳本最直接，也不用付費。' : '不寫程式時，macOS 捷徑或 Windows 的桌面流程工具能處理檔案。');
  } else if (a.where === 'cloud') {
    steps.push(a.code === 'yes' ? ['腳本呼叫 API', '第 4 部'] : ['無程式碼平台', '第 5 部']);
    why.push(a.code === 'yes' ? '兩端都有 API 時，腳本最有彈性，量大時也比較省。' : '雲端服務之間有現成連接器，平台最快。');
  } else {
    steps.push(['先找 API 或匯出功能', '4-1'], ['真的沒有才用 RPA', '5-3']);
    why.push('只能點畫面的系統用 RPA 最脆弱，畫面一改就壞，所以放在最後。');
  }
  if (a.text === 'yes') {
    steps.push(['AI 步驟', '6-1'], ['人工確認點', '6-3']);
    why.push('要讀懂文字的那一步交給 LLM，但輸出每次可能不同，送出前要有人確認。');
  }
  if (a.freq === 'monthly') {
    steps.push(['手動按開始（一鍵）', '0-1']);
    why.push('每月一次的工作常要先確認資料到齊，一鍵執行比排程穩。');
  } else if (a.where !== 'cloud' || a.code === 'yes') {
    steps.push(['排程或事件觸發', '第 2 部']);
    why.push('天天跑的工作再加觸發器，讓它自己跑。');
  }
  return { steps, why };
}
Widgets.m0picker = {
  render(props, id) {
    return `<div class="m0pk">
      <div class="jw-head"><span class="label" style="--chip:var(--m7)">選路線</span><span class="grow">描述你的任務，看建議的工具組合</span></div>
      ${M0_PICK_Q.map((q) => `<div class="m0pk-q" role="group" aria-labelledby="${id}-${q.id}"><span id="${id}-${q.id}" class="m0pk-label">${esc(q.label)}</span><div class="chip-row">${q.opts.map(([v, t], i) => `<button type="button" class="btn small nb-press" data-q="${q.id}" data-v="${v}" aria-pressed="${i === 0}">${esc(t)}</button>`).join('')}</div></div>`).join('')}
      <ol class="m0pk-route" aria-live="polite"></ol>
      <ul class="m0pk-why"></ul>
    </div>`;
  },
  hydrate(el) {
    const answer = Object.fromEntries(M0_PICK_Q.map((q) => [q.id, q.opts[0][0]]));
    function draw() {
      const r = m0Route(answer);
      $('.m0pk-route', el).innerHTML = r.steps.map(([t, ref]) => `<li><strong>${esc(t)}</strong><small>${esc(ref)}</small></li>`).join('');
      $('.m0pk-why', el).innerHTML = r.why.map((w) => `<li>${md(w)}</li>`).join('');
      $$('[data-q]', el).forEach((b) => b.setAttribute('aria-pressed', String(answer[b.dataset.q] === b.dataset.v)));
    }
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-q]');
      if (!b) return;
      answer[b.dataset.q] = b.dataset.v;
      draw();
    });
    draw();
  },
};

/* m1loop：迴圈一圈處理一個檔案；可切換預演／真的改名
   props: { files: [{ name, date }] } */
const M1_DATED = /^\d{4}-\d{2}-\d{2}_/;
Widgets.m1loop = {
  render(props) {
    return `<div class="m1lp">
      <div class="chip-row" role="group" aria-label="執行模式">
        <button type="button" class="btn small nb-press" data-mode="dry" aria-pressed="true">預演（沒加 --apply）</button>
        <button type="button" class="btn small nb-press" data-mode="apply" aria-pressed="false">真的改名（--apply）</button>
      </div>
      <div class="m1lp-grid">
        <div><span class="label" style="--chip:var(--m1)">清單</span><ol class="m1lp-files">${props.files.map((f) => `<li data-name="${esc(f.name)}"><code>${esc(f.name)}</code></li>`).join('')}</ol></div>
        <div class="m1lp-state">
          <p><span class="label" style="--chip:var(--m3)">變數</span> <code class="m1lp-var">（還沒開始）</code></p>
          <p><span class="label" style="--chip:var(--m5)">條件</span> <span class="m1lp-cond">—</span></p>
          <p><span class="label" style="--chip:var(--m2)">輸出</span></p>
          <pre class="m1lp-out" tabindex="0" aria-label="腳本輸出"></pre>
        </div>
      </div>
      ${stepperControls('迴圈播放控制')}
      <p class="tw-note" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    const files = props.files;
    const count = files.length + 2;
    let mode = 'dry';
    let current = 0;
    const rows = $$('.m1lp-files li', el);
    function outcome(f) {
      if (M1_DATED.test(f.name)) return { skip: true };
      return { skip: false, next: `${f.date}_${f.name}` };
    }
    function draw(step) {
      current = step;
      const done = Math.min(step - 1, files.length);
      const lines = [];
      let renamed = 0; let skipped = 0;
      files.slice(0, Math.max(0, done)).forEach((f) => {
        const r = outcome(f);
        if (r.skip) { skipped += 1; return; }
        renamed += 1;
        if (mode === 'dry') lines.push(`預演：${f.name} → ${r.next}`);
      });
      rows.forEach((row, i) => {
        const r = outcome(files[i]);
        row.classList.toggle('is-current', i === step - 1);
        row.classList.toggle('is-skip', i < done && r.skip);
        row.classList.toggle('is-done', i < done && !r.skip);
        $('code', row).textContent = mode === 'apply' && i < done && !r.skip ? r.next : files[i].name;
      });
      const varEl = $('.m1lp-var', el);
      const condEl = $('.m1lp-cond', el);
      let text = '';
      if (step === 0) {
        varEl.textContent = '（還沒開始）'; condEl.textContent = '—';
        text = '迴圈開始前：清單裡有 ' + files.length + ' 個 .jpg。按「下一步」拿出第一個。';
      } else if (step <= files.length) {
        const f = files[step - 1]; const r = outcome(f);
        varEl.textContent = f.name;
        condEl.textContent = r.skip ? '已經有日期 → 是 → continue（跳過）' : '沒有日期 → 否 → 改名';
        if (r.skip) { skipped += 1; text = `\`${f.name}\` 開頭已經是日期，這一圈直接 \`continue\`，什麼都不做。`; }
        else {
          renamed += 1;
          if (mode === 'dry') { lines.push(`預演：${f.name} → ${r.next}`); text = '預演模式只印出「會改成什麼」，檔案本身沒動。'; }
          else { text = `真的改名：清單裡的檔名變成 \`${r.next}\`，畫面上沒有輸出。`; rows[step - 1].querySelector('code').textContent = r.next; }
        }
      } else {
        varEl.textContent = '（清單空了）'; condEl.textContent = '—';
        lines.push(`處理 ${renamed} 個，跳過 ${skipped} 個`);
        text = '清單空了，迴圈結束，印出總結。切換到另一種模式再看一次，比較兩者的輸出。';
      }
      $('.m1lp-out', el).textContent = lines.join('\n') || '（沒有輸出）';
      $('.tw-note', el).innerHTML = `<span class="step">${step === 0 ? '開始前' : step > files.length ? '迴圈結束' : `第 ${step} 圈 / 共 ${files.length} 圈`}</span>${md(text)}`;
    }
    const stepper = makeStepper(el, count, draw, { interval: 2200 });
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-mode]');
      if (!b) return;
      mode = b.dataset.mode;
      $$('[data-mode]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      stepper.go(current, false);
    });
  },
};

/* m1bytes：文字實際存成哪些位元組，以及不同程式讀到的結果
   props: { sample } */
function m1Hex(bytes) { return [...bytes].map((x) => x.toString(16).toUpperCase().padStart(2, '0')); }
function m1Big5(bytes) {
  try { return new TextDecoder('big5').decode(bytes); } catch (err) { return `（這個瀏覽器不支援 Big5 解碼：${err.message}）`; }
}
Widgets.m1bytes = {
  render(props, id) {
    return `<div class="m1by">
      <label for="${id}-txt" class="m0pk-label">檔案內容（可以改）</label>
      <textarea id="${id}-txt" rows="3" spellcheck="false">${esc(props.sample || 'echo 你好')}</textarea>
      <div class="chip-row" role="group" aria-label="換行">
        <button type="button" class="btn small nb-press" data-eol="lf" aria-pressed="true">換行 LF</button>
        <button type="button" class="btn small nb-press" data-eol="crlf" aria-pressed="false">換行 CRLF</button>
        <button type="button" class="btn small nb-press" data-bom aria-pressed="false">加 BOM</button>
      </div>
      <p class="m0pk-label">存進檔案的位元組（UTF-8）</p>
      <div class="m1by-hex" aria-live="polite"></div>
      <div class="m1by-read"></div>
    </div>`;
  },
  hydrate(el) {
    const ta = $('textarea', el);
    let eol = 'lf'; let bom = false;
    function draw() {
      const text = ta.value.replace(/\r\n?/g, '\n').split('\n').join(eol === 'crlf' ? '\r\n' : '\n');
      const body = new TextEncoder().encode(text);
      const bytes = bom ? new Uint8Array([0xEF, 0xBB, 0xBF, ...body]) : body;
      const hex = m1Hex(bytes);
      let start = 0;
      const cells = [];
      if (bom) { cells.push(`<span class="m1by-b is-bom" title="BOM">EF BB BF<small>BOM</small></span>`); start = 3; }
      for (const ch of text) {
        const n = new TextEncoder().encode(ch).length;
        const part = hex.slice(start, start + n).join(' ');
        start += n;
        let label = ch;
        let cls = n > 1 ? ' is-multi' : '';
        if (ch === '\r') { label = 'CR'; cls = ' is-cr'; }
        if (ch === '\n') { label = 'LF'; cls = ' is-lf'; }
        if (ch === ' ') label = '空白';
        cells.push(`<span class="m1by-b${cls}">${esc(part)}<small>${esc(label)}</small></span>`);
      }
      $('.m1by-hex', el).innerHTML = `${cells.join('')}<p class="m1by-sum">共 ${bytes.length} 個位元組</p>`;
      const hasNonAscii = /[^\x00-\x7F]/.test(text);
      const big5 = m1Big5(bytes).replace(/\r/g, '␍');
      const rows = [
        ['bash／zsh', eol === 'crlf' ? '每行多一個看不見的 \\r，常見錯誤 `$\'\\r\': command not found`' : (bom ? '第一行前面多了 3 個位元組，shebang 失效' : '正確'), eol === 'crlf' || bom],
        ['Windows PowerShell 5.1', !bom && hasNonAscii ? '沒有 BOM：當成 cp950 讀，中文變亂碼' : '正確（換行兩種都能讀）', !bom && hasNonAscii],
        ['PowerShell 7', '正確', false],
        ['Python 3.15', bom ? '正確，但第一個字元是 \\ufeff；讀檔改用 `utf-8-sig`' : '正確', bom],
        ['用 Big5（cp950）讀', big5, hasNonAscii],
      ];
      $('.m1by-read', el).innerHTML = rows.map(([who, what, bad]) => `<div class="m1by-row${bad ? ' is-bad' : ''}"><span class="label" style="--chip:${bad ? 'var(--danger)' : 'var(--success)'}">${bad ? '注意' : '沒問題'}</span><strong>${esc(who)}</strong><span>${who.startsWith('用 Big5') ? `<code>${esc(what)}</code>` : md(what)}</span></div>`).join('');
      $$('[data-eol]', el).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.eol === eol)));
      $('[data-bom]', el).setAttribute('aria-pressed', String(bom));
    }
    ta.addEventListener('input', draw);
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-eol], [data-bom]');
      if (!b) return;
      if (b.dataset.eol) eol = b.dataset.eol; else bom = !bom;
      draw();
    });
    draw();
  },
};
