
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


/* ---------- reqflow：一個請求依序經過各站，看它在哪一站通過或被擋下 ---------- */
// props: { title?, stations: [文字], requests: [{ label, req: '請求的一行描述', stopAt: 站的索引或 null, status: '201 Created', body: '回應內容', notes?: [每一站的說明] }] }
Widgets.reqflow = {
  render(props, id) {
    return `<div class="jw reqflow" tabindex="0" aria-label="請求流程逐步播放，可用左右方向鍵切換步驟">
      <div class="jw-head"><span class="label" style="--chip:var(--m4)">請求</span><span class="grow">${esc(props.title || '選一個請求，看它走到哪一站')}</span></div>
      <div class="jw-row rf-pick" role="group" aria-label="選擇請求">${props.requests.map((r, i) => `<button type="button" class="btn small nb-press" data-req="${i}" aria-pressed="${i === 0}">${esc(r.label)}</button>`).join('')}</div>
      <div class="rf-req mono"></div>
      <ol class="rf-stations">${props.stations.map((s, i) => `<li data-st="${i}"><span class="rf-num">${i + 1}</span><span class="rf-name">${md(s)}</span><span class="rf-mark" aria-hidden="true"></span></li>`).join('')}</ol>
      <div class="rf-res mono" aria-live="polite"></div>
      <div class="jw-row">
        <button type="button" class="btn small nb-press" data-prev>← 上一步</button>
        <button type="button" class="btn small primary nb-press" data-play aria-pressed="false">▶ 播放</button>
        <button type="button" class="btn small nb-press" data-next>下一步 →</button>
        <button type="button" class="btn small nb-press" data-reset>重設</button>
      </div>
      <p class="jw-note rf-note" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    const stationCount = props.stations.length;
    let reqIndex = 0;
    let step = 0;
    let timer = null;
    const isReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lastStep = () => {
      const r = props.requests[reqIndex];
      return (r.stopAt === null || r.stopAt === undefined ? stationCount - 1 : r.stopAt) + 1;
    };
    function draw() {
      const r = props.requests[reqIndex];
      const stop = r.stopAt === undefined ? null : r.stopAt;
      $('.rf-req', el).textContent = r.req;
      $$('.rf-stations li', el).forEach((li, i) => {
        const isReached = i < step;
        const isFailed = stop === i && isReached;
        li.dataset.state = !isReached ? 'idle' : isFailed ? 'fail' : 'pass';
        li.classList.toggle('is-current', i === step - 1);
        $('.rf-mark', li).textContent = !isReached ? '' : isFailed ? '✗ 擋下' : '✓ 通過';
      });
      const isDone = step === lastStep();
      $('.rf-res', el).textContent = isDone ? `← ${r.status}${r.body ? `  ${r.body}` : ''}` : '';
      const note = step === 0 ? '按「下一步」或「播放」，看請求一站一站往下走。' : (r.notes && r.notes[step - 1]) || '';
      $('.rf-note', el).innerHTML = md(note);
      $('[data-prev]', el).disabled = step === 0;
      $('[data-next]', el).disabled = isDone;
    }
    function stopPlay() {
      clearInterval(timer);
      timer = null;
      const b = $('[data-play]', el);
      b.textContent = '▶ 播放';
      b.setAttribute('aria-pressed', 'false');
    }
    function go(s) { step = Math.max(0, Math.min(lastStep(), s)); draw(); }
    $$('[data-req]', el).forEach((b) => b.addEventListener('click', () => {
      stopPlay();
      reqIndex = Number(b.dataset.req);
      $$('[data-req]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      go(0);
    }));
    $('[data-prev]', el).addEventListener('click', () => { stopPlay(); go(step - 1); });
    $('[data-next]', el).addEventListener('click', () => { stopPlay(); go(step + 1); });
    $('[data-reset]', el).addEventListener('click', () => { stopPlay(); go(0); });
    $('[data-play]', el).addEventListener('click', () => {
      if (timer) { stopPlay(); return; }
      if (step === lastStep()) go(0);
      const b = $('[data-play]', el);
      b.textContent = '❚❚ 暫停';
      b.setAttribute('aria-pressed', 'true');
      timer = setInterval(() => { if (step >= lastStep()) stopPlay(); else go(step + 1); }, isReduced ? 2200 : 1100);
    });
    el.addEventListener('keydown', (e) => {
      if (!e.target.matches('[tabindex="0"]') || e.target.closest('.widget') !== el) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); stopPlay(); go(step + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); stopPlay(); go(step - 1); }
    });
    draw();
  },
};

/* ---------- m7envboot：切換每個環境變數的狀態，看伺服器啟動時檢查與用到才讀的差別 ---------- */
// props: { title?, command, vars: [{ name, ok, bad?, badMsg?, missingMsg?, def?, usedAt }] }
// def 有值代表有預設值：沒設定時用預設值，不算錯誤
Widgets.m7envboot = {
  render(props, id) {
    return `<div class="jw m7env">
      <div class="jw-head"><span class="label" style="--chip:var(--m7)">模擬</span><span class="grow">${esc(props.title || '改環境變數，看伺服器怎麼啟動')}</span></div>
      <div class="jw-row" role="group" aria-label="讀設定的時機">
        <button type="button" class="btn small nb-press" data-mode="boot" aria-pressed="true">啟動時一次檢查</button>
        <button type="button" class="btn small nb-press" data-mode="lazy" aria-pressed="false">用到才讀</button>
      </div>
      <div class="m7env-vars">${props.vars.map((v, i) => `<div class="m7env-var">
        <label for="${id}-v${i}" class="mono">${esc(v.name)}</label>
        <select id="${id}-v${i}" data-var="${i}">
          <option value="ok">設好了（${esc(v.ok)}）</option>
          <option value="missing">沒設定${v.def ? `（預設 ${esc(v.def)}）` : ''}</option>
          ${v.bad ? `<option value="bad">值錯了（${esc(v.bad)}）</option>` : ''}
        </select>
      </div>`).join('')}</div>
      <pre class="m7env-out" tabindex="0" aria-label="啟動輸出" aria-live="polite"></pre>
      <p class="jw-note m7env-note" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    const state = props.vars.map(() => 'ok');
    let mode = 'boot';
    function problems() {
      return props.vars.map((v, i) => {
        if (state[i] === 'bad') return { v, msg: v.badMsg };
        if (state[i] === 'missing' && !v.def) return { v, msg: v.missingMsg || 'Invalid input: expected string, received undefined' };
        return null;
      }).filter(Boolean);
    }
    function portText() {
      const portIndex = props.vars.findIndex((v) => v.name === 'PORT');
      if (portIndex < 0) return '3000';
      const v = props.vars[portIndex];
      return state[portIndex] === 'ok' ? v.ok : v.def || '3000';
    }
    function draw() {
      const errs = problems();
      const head = `$ ${props.command}\n`;
      const out = $('.m7env-out', el);
      const note = $('.m7env-note', el);
      if (mode === 'boot' && errs.length) {
        out.textContent = `${head}設定錯誤，伺服器不啟動：\n${errs.map((e) => `  - ${e.v.name}：${e.msg}`).join('\n')}\n（exit code 1）`;
        out.dataset.state = 'fail';
        note.innerHTML = md(`部署當下就失敗，錯誤訊息直接寫出是哪 ${errs.length} 個變數。修好再部署，使用者從頭到尾沒碰到壞掉的版本。`);
        return;
      }
      out.textContent = `${head}listening on http://localhost:${portText()}`;
      out.dataset.state = errs.length ? 'warn' : 'pass';
      if (!errs.length) {
        note.innerHTML = md('全部通過：伺服器啟動，之後的程式拿到的設定都已經驗證過、型別也轉好了。');
        return;
      }
      note.innerHTML = md(`看起來啟動成功，但問題還在，只是晚點才爆：${errs.map((e) => `**${e.v.name}**：${e.v.usedAt}`).join('；')}。`);
    }
    $$('[data-mode]', el).forEach((b) => b.addEventListener('click', () => {
      mode = b.dataset.mode;
      $$('[data-mode]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      draw();
    }));
    el.addEventListener('change', (e) => {
      const s = e.target.closest('[data-var]');
      if (!s) return;
      state[Number(s.dataset.var)] = s.value;
      draw();
    });
    draw();
  },
};

/* ---------- m7logs：三個同時進行的請求，日誌一行一行寫出來；可依 requestId 篩選、切換純文字與 JSON ---------- */
// props: { title?, ids: [{ rid, label, color }], lines: [{ t, rid, level, msg, fields }] }
Widgets.m7logs = {
  render(props) {
    return `<div class="jw m7logs">
      <div class="jw-head"><span class="label" style="--chip:var(--m2)">日誌</span><span class="grow">${esc(props.title || '同一時間，三個請求的日誌')}</span></div>
      <div class="jw-row" role="group" aria-label="日誌格式">
        <button type="button" class="btn small nb-press" data-fmt="text" aria-pressed="true">純文字</button>
        <button type="button" class="btn small nb-press" data-fmt="json" aria-pressed="false">JSON（結構化）</button>
      </div>
      <div class="jw-row" role="group" aria-label="依 requestId 篩選">
        <button type="button" class="btn small nb-press" data-rid="" aria-pressed="true">全部</button>
        ${props.ids.map((x) => `<button type="button" class="btn small nb-press" data-rid="${esc(x.rid)}" aria-pressed="false">${esc(x.label)}</button>`).join('')}
      </div>
      <pre class="m7logs-out" tabindex="0" aria-label="日誌輸出"></pre>
      ${stepperControls('日誌播放控制')}
      <p class="jw-note m7logs-note" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    const colorOf = Object.fromEntries(props.ids.map((x) => [x.rid, x.color]));
    let fmt = 'text';
    let rid = '';
    let shown = 0;
    function lineText(l) {
      if (fmt === 'json') return JSON.stringify({ time: `2026-12-04T${l.t}Z`, level: l.level, msg: l.msg, requestId: l.rid, ...l.fields });
      const extra = Object.entries(l.fields || {}).filter(([k]) => k !== 'requestId').map(([, v]) => (typeof v === 'object' ? JSON.stringify(v) : v)).join(' ');
      return `${l.t} ${l.level.toUpperCase()} ${l.msg} ${extra}`;
    }
    function draw() {
      const canFilter = fmt === 'json';
      $$('[data-rid]', el).forEach((b) => { b.disabled = !canFilter && b.dataset.rid !== ''; });
      const visible = props.lines.slice(0, shown).filter((l) => !canFilter || !rid || l.rid === rid);
      $('.m7logs-out', el).innerHTML = visible.length
        ? visible.map((l) => `<span class="m7logs-line" style="--rid:var(--${colorOf[l.rid]})">${esc(lineText(l))}</span>`).join('')
        : '<span class="m7logs-empty">（還沒有日誌，按「下一步」或「播放」）</span>';
      let note = '';
      if (!canFilter) note = '純文字的三個請求混在一起，看不出哪幾行屬於同一個請求，篩選按鈕也用不了。切到 JSON 試試。';
      else if (rid) note = `只看 \`requestId = ${rid}\` 的 ${visible.length} 行：這一個請求從頭到尾發生了什麼，一目了然。`;
      else note = '每一行都帶著 `requestId` 欄位；點上面的請求，只看那一個請求的日誌。';
      $('.m7logs-note', el).innerHTML = md(note);
    }
    makeStepper(el, props.lines.length + 1, (step) => { shown = step; draw(); }, { interval: 900 });
    $$('[data-fmt]', el).forEach((b) => b.addEventListener('click', () => {
      fmt = b.dataset.fmt;
      $$('[data-fmt]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      if (fmt === 'text') { rid = ''; $$('[data-rid]', el).forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.rid === ''))); }
      draw();
    }));
    $$('[data-rid]', el).forEach((b) => b.addEventListener('click', () => {
      rid = b.dataset.rid;
      $$('[data-rid]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      draw();
    }));
  },
};

/* ---------- m1onion：middleware 洋蔥模型，請求一層層進去、回應一層層出來（三層＋處理函式） ---------- */
// props: { title?, layers: [3 個名稱，外到內], handler: '處理函式', code: [程式碼行],
//   scenarios: [{ label, req, status, skip?: [層索引], steps: [{ at: 'in'|'out'|'h', layer?, line?, log?, isBlocked?, note }] }] }
const M1_ONION = { dx: 70, dy: 52, trackY: 232, colors: ['m6', 'm2', 'm3'] };
function m1OnionX(s) {
  if (s.at === 'h') return 280;
  return s.at === 'in' ? 45 + s.layer * M1_ONION.dx : 515 - s.layer * M1_ONION.dx;
}
Widgets.m1onion = {
  render(props, id) {
    const { dx, dy, trackY, colors } = M1_ONION;
    const layers = props.layers.map((name, i) => {
      const x = 10 + i * dx;
      const y = 20 + i * dy;
      return `<g data-layer="${i}"><rect x="${x}" y="${y}" width="${540 - 2 * i * dx}" height="${340 - 2 * i * dy}" style="fill:var(--${colors[i]})" class="stroke-ink m1o-rect" stroke-width="3"/>`
        + `<text x="280" y="${y + 30}" text-anchor="middle" font-size="20" font-weight="900" class="on-color">${esc(name)}</text></g>`;
    }).join('');
    const svg = `<svg viewBox="0 0 560 380" role="img" aria-label="洋蔥模型：三層 middleware 由外到內包住處理函式；請求從左邊一層層進去，回應從右邊一層層出來">
      <defs><marker id="${id}-ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" class="fill-ink"/></marker></defs>
      ${layers}
      <path d="M24 ${trackY} H534" class="stroke-ink" stroke-width="2" stroke-dasharray="6 6" fill="none" marker-end="url(#${id}-ar)" data-free-ends="請求的行進路線，穿過各層"/>
      <g data-layer="h"><rect x="220" y="170" width="120" height="80" style="fill:var(--m4)" class="stroke-ink m1o-rect" stroke-width="3"/>
      <text x="280" y="202" text-anchor="middle" font-size="20" font-weight="900" class="on-color">${esc(props.handler)}</text></g>
      <circle class="m1o-dot fill-ink" cx="0" cy="${trackY}" r="12" stroke-width="3"/>
    </svg>`;
    return `<div class="jw m1onion" tabindex="0" aria-label="middleware 洋蔥模型逐步播放，可用左右方向鍵切換步驟">
      <div class="jw-head"><span class="label" style="--chip:var(--m1)">洋蔥</span><span class="grow">${esc(props.title || '請求進去、回應出來')}</span></div>
      <div class="jw-row" role="group" aria-label="選擇請求">${props.scenarios.map((s, i) => `<button type="button" class="btn small nb-press" data-sc="${i}" aria-pressed="${i === 0}">${esc(s.label)}</button>`).join('')}</div>
      <div class="rf-req mono m1o-req"></div>
      <div class="m1o-grid">
        <figure class="m1o-fig">${svg}</figure>
        <div class="m1o-side">
          <ol class="m1o-code mono" aria-label="伺服器程式碼，目前執行的那一行會標出來">${props.code.map((line, i) => `<li data-line="${i}">${esc(line)}</li>`).join('')}</ol>
          <div class="m1o-log mono" aria-label="伺服器終端機的日誌"><span class="m1o-log-title">終端機</span><pre></pre></div>
        </div>
      </div>
      <p class="jw-note m1o-note" aria-live="polite"></p>
      <div class="jw-row">
        <button type="button" class="btn small nb-press" data-prev>← 上一步</button>
        <button type="button" class="btn small primary nb-press" data-play aria-pressed="false">▶ 播放</button>
        <button type="button" class="btn small nb-press" data-next>下一步 →</button>
        <button type="button" class="btn small nb-press" data-reset>重設</button>
        <span class="m1o-count mono" aria-hidden="true"></span>
      </div>
    </div>`;
  },
  hydrate(el, props) {
    const isReduced = prefersReducedMotion();
    const dot = $('.m1o-dot', el);
    let sc = 0;
    let step = 0;
    let timer = null;
    const scenario = () => props.scenarios[sc];
    const last = () => scenario().steps.length;
    function draw() {
      const s = scenario();
      const cur = step > 0 ? s.steps[step - 1] : null;
      $('.m1o-req', el).textContent = step === last() ? `← ${s.status}` : `→ ${s.req}`;
      if (cur) {
        dot.style.transform = `translate(${m1OnionX(cur)}px, 0)`;
        dot.style.opacity = '1';
        dot.dataset.state = cur.isBlocked ? 'fail' : cur.at;
      } else {
        dot.style.transform = 'translate(24px, 0)';
        dot.style.opacity = '0';
        dot.dataset.state = '';
      }
      const active = cur ? (cur.at === 'h' ? 'h' : String(cur.layer)) : '';
      $$('[data-layer]', el).forEach((g) => {
        g.classList.toggle('is-active', g.dataset.layer === active);
        g.classList.toggle('is-skipped', (s.skip || []).map(String).includes(g.dataset.layer));
      });
      $$('.m1o-code li', el).forEach((li) => li.classList.toggle('is-current', !!cur && cur.line === Number(li.dataset.line)));
      $('.m1o-log pre', el).textContent = s.steps.slice(0, step).filter((x) => x.log).map((x) => x.log).join('\n') || '（還沒有輸出）';
      $('.m1o-note', el).innerHTML = md(cur ? cur.note : '按「下一步」或「播放」，看請求怎麼穿過每一層，再原路出來。');
      $('.m1o-count', el).textContent = `${step} / ${last()}`;
      $('[data-prev]', el).disabled = step === 0;
      $('[data-next]', el).disabled = step === last();
    }
    function stopPlay() {
      window.clearInterval(timer);
      timer = null;
      const b = $('[data-play]', el);
      b.textContent = '▶ 播放';
      b.setAttribute('aria-pressed', 'false');
    }
    function go(to) { step = Math.max(0, Math.min(last(), to)); draw(); }
    $$('[data-sc]', el).forEach((b) => b.addEventListener('click', () => {
      stopPlay();
      sc = Number(b.dataset.sc);
      $$('[data-sc]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      go(0);
    }));
    $('[data-prev]', el).addEventListener('click', () => { stopPlay(); go(step - 1); });
    $('[data-next]', el).addEventListener('click', () => { stopPlay(); go(step + 1); });
    $('[data-reset]', el).addEventListener('click', () => { stopPlay(); go(0); });
    $('[data-play]', el).addEventListener('click', () => {
      if (timer) { stopPlay(); return; }
      if (step === last()) go(0);
      const b = $('[data-play]', el);
      b.textContent = '❚❚ 暫停';
      b.setAttribute('aria-pressed', 'true');
      timer = window.setInterval(() => {
        if (step >= last() || !document.body.contains(el)) stopPlay();
        else go(step + 1);
      }, isReduced ? 2600 : 1500);
    });
    el.addEventListener('keydown', (e) => {
      if (!e.target.matches('[tabindex="0"]') || e.target.closest('.widget') !== el) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); stopPlay(); go(step + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); stopPlay(); go(step - 1); }
    });
    window.addEventListener('hashchange', stopPlay, { once: true });
    draw();
  },
};

/* ---------- m1url：輸入網址，看路由樣式怎麼拆出路徑參數與查詢字串（規則照 Hono 預設：分大小寫、結尾斜線要一致） ---------- */
// props: { method?, pattern: '/api/v1/users/:userId/orders', samples: [網址], numberKeys?: ['limit'] }
function m1MatchPath(pattern, path) {
  const want = pattern.split('/');
  const got = path.split('/');
  if (want.length !== got.length) return { ok: false, why: `段數不同：路由有 ${want.length - 1} 段，網址有 ${got.length - 1} 段（結尾多一個 / 也算一段）。` };
  const params = [];
  for (let i = 0; i < want.length; i += 1) {
    if (want[i].startsWith(':')) {
      if (got[i] === '') return { ok: false, why: `\`${want[i]}\` 這一段是空的，不算符合。` };
      let value = got[i];
      try { value = decodeURIComponent(got[i]); } catch (err) { return { ok: false, why: `\`${got[i]}\` 不是合法的百分比編碼：${err.message}` }; }
      params.push([want[i].slice(1), value]);
    } else if (want[i] !== got[i]) {
      return { ok: false, why: `第 ${i} 段要是 \`${want[i]}\`，網址是 \`${got[i]}\`（大小寫也要一樣）。` };
    }
  }
  return { ok: true, params };
}
Widgets.m1url = {
  render(props, id) {
    return `<div class="jw m1url">
      <div class="jw-head"><span class="label" style="--chip:var(--m2)">拆網址</span><span class="grow">路由：<code>${esc(props.method || 'GET')} ${esc(props.pattern)}</code></span></div>
      <label for="${id}-in">網址（可以自己改）</label>
      <input id="${id}-in" class="m1u-in mono" type="text" spellcheck="false" autocomplete="off" value="${esc(props.samples[0])}">
      <div class="jw-row" role="group" aria-label="範例網址">${props.samples.map((s, i) => `<button type="button" class="btn small nb-press" data-sample="${i}">範例 ${i + 1}</button>`).join('')}</div>
      <div class="m1u-out" aria-live="polite"></div>
    </div>`;
  },
  hydrate(el, props) {
    const input = $('.m1u-in', el);
    const out = $('.m1u-out', el);
    const numberKeys = props.numberKeys || [];
    const row = (code, value, note) => `<tr><th scope="row"><code>${esc(code)}</code></th><td><code>${esc(value)}</code></td><td>${md(note || '')}</td></tr>`;
    function draw() {
      let url;
      try { url = new URL(input.value.trim(), 'http://localhost:3000'); } catch (err) {
        out.innerHTML = `<p class="m1u-bad">看不懂這個網址：${esc(err.message)}</p>`;
        return;
      }
      const match = m1MatchPath(props.pattern, url.pathname);
      if (!match.ok) {
        out.innerHTML = `<p class="m1u-bad"><strong>✗ 不符合這條路由 → 404</strong><br>${md(match.why)}</p>`;
        return;
      }
      const rows = match.params.map(([k, v]) => row(`c.req.param('${k}')`, JSON.stringify(v), '路徑參數，永遠是字串'));
      const keys = [...new Set(url.searchParams.keys())];
      keys.forEach((k) => {
        const all = url.searchParams.getAll(k);
        rows.push(row(`c.req.query('${k}')`, JSON.stringify(all[0]), all.length > 1 ? `出現 ${all.length} 次，只拿到第一個` : '查詢字串，也是字串'));
        if (all.length > 1) rows.push(row(`c.req.queries('${k}')`, JSON.stringify(all), '拿全部'));
      });
      numberKeys.forEach((k) => {
        const raw = url.searchParams.get(k);
        if (raw === null) { rows.push(row(`c.req.query('${k}')`, 'undefined', '沒帶這個參數：要自己給預設值')); return; }
        const n = Number(raw);
        rows.push(row(`Number(c.req.query('${k}'))`, String(n), Number.isNaN(n) ? '轉不成數字：放進 JSON 會變成 `null`' : '轉成數字後才能比大小'));
      });
      out.innerHTML = `<p class="m1u-ok"><strong>✓ 符合</strong>：路徑 <code>${esc(url.pathname)}</code>${url.search ? `，查詢字串 <code>${esc(url.search)}</code>` : '，沒有查詢字串'}</p>
        <div class="table-wrap" tabindex="0" role="region" aria-label="拆出來的值"><table><thead><tr><th scope="col">程式裡這樣讀</th><th scope="col">拿到的值</th><th scope="col">說明</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
    }
    input.addEventListener('input', draw);
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-sample]');
      if (!b) return;
      input.value = props.samples[Number(b.dataset.sample)];
      draw();
    });
    draw();
  },
};

/* ---------- m2page：offset 分頁與 cursor 分頁，中途有資料新增或刪除時的差異 ---------- */
// props: { total: 10, limit: 4, change: 2 }；兩條並排的清單（新到舊），逐步：取第 1 頁 → 資料變動 → 取第 2 頁 → 結果
Widgets.m2page = {
  render(props, id) {
    const lane = (kind, title) => `<div class="m2p-lane" data-lane="${kind}">
      <div class="m2p-lane-head"><strong>${esc(title)}</strong></div>
      <div class="m2p-req mono" data-req-line></div>
      <ol class="m2p-list" aria-label="${esc(title)}的資料列"></ol>
      <p class="m2p-sum" aria-live="polite"></p>
    </div>`;
    return `<div class="jw m2page" tabindex="0" aria-label="分頁動畫，可用左右方向鍵切換步驟">
      <div class="jw-head"><span class="label" style="--chip:var(--m2)">動畫</span><span class="grow">翻第 2 頁之前，資料變了</span></div>
      <div class="jw-row" role="group" aria-label="中途發生什麼事">
        <button type="button" class="btn small nb-press" data-m2p-mode="insert" aria-pressed="true">中途新增 ${props.change} 筆</button>
        <button type="button" class="btn small nb-press" data-m2p-mode="delete" aria-pressed="false">中途刪除 ${props.change} 筆</button>
      </div>
      <div class="m2p-lanes">${lane('offset', 'offset 分頁')}${lane('cursor', 'cursor 分頁')}</div>
      <div class="m2p-legend" aria-hidden="true"><span class="m2p-tag" data-t="p1">第 1 頁</span><span class="m2p-tag" data-t="p2">第 2 頁</span><span class="m2p-tag" data-t="dup">重複</span><span class="m2p-tag" data-t="miss">漏掉</span></div>
      ${stepperControls('分頁動畫控制')}
      <p class="jw-note m2p-note" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    const total = props.total || 10;
    const limit = props.limit || 4;
    const change = props.change || 2;
    let mode = 'insert';
    const initial = Array.from({ length: total }, (_, i) => total - i); // 新到舊：10, 9, …, 1
    const page1 = initial.slice(0, limit);
    const cursorId = page1[page1.length - 1];
    function stateAt(step) {
      let rows = initial.slice();
      const added = [];
      const removed = [];
      if (step >= 2) {
        if (mode === 'insert') {
          for (let i = 1; i <= change; i += 1) added.unshift(total + i);
          rows = added.concat(rows);
        } else {
          // 刪掉第 1 頁裡比較舊的幾筆（使用者已經看過的）
          removed.push(...page1.slice(1, 1 + change));
        }
      }
      const live = rows.filter((r) => !removed.includes(r));
      const offsetP2 = step >= 3 ? live.slice(limit, limit * 2) : [];
      const cursorP2 = step >= 3 ? live.filter((r) => r < cursorId).slice(0, limit) : [];
      return { rows, added, removed, offsetP2, cursorP2, live };
    }
    const notes = () => [
      `一開始有 ${total} 筆訂單，由新到舊排序，每頁 ${limit} 筆。兩種分頁看到的是同一份資料。`,
      `取第 1 頁：兩邊都拿到 #${page1[0]}～#${cursorId}。cursor 分頁記住最後一筆 #${cursorId}。`,
      mode === 'insert' ? `使用者還在看第 1 頁時，又進來 ${change} 筆新訂單，排在最前面，舊資料整體往後推 ${change} 格。` : `使用者還在看第 1 頁時，第 1 頁裡有 ${change} 筆被刪除，後面的資料整體往前補 ${change} 格。`,
      mode === 'insert' ? `取第 2 頁：offset 分頁跳過前 ${limit} 筆，但前 ${limit} 筆已經換人，所以有 ${change} 筆和第 1 頁重複。cursor 分頁問的是「比 #${cursorId} 更舊的」，不受影響。` : `取第 2 頁：offset 分頁跳過前 ${limit} 筆，但資料往前補了，有 ${change} 筆從沒出現過就被跳過。cursor 分頁從 #${cursorId} 之後接著拿，一筆不漏。`,
      mode === 'insert' ? `結果：offset 版本讓使用者看到重複的訂單；cursor 版本兩頁接得剛好，新的 ${change} 筆等使用者回到最上面重新整理時才會出現。` : `結果：offset 版本漏掉 ${change} 筆，使用者永遠不知道它們存在；cursor 版本完整。`,
    ];
    function drawLane(kind, s, step) {
      const lane = $(`[data-lane="${kind}"]`, el);
      const p2 = kind === 'offset' ? s.offsetP2 : s.cursorP2;
      const reqLine = $('[data-req-line]', lane);
      if (step < 1) reqLine.textContent = '（還沒送出請求）';
      else if (step < 3) reqLine.textContent = `GET /orders?limit=${limit}`;
      else reqLine.textContent = kind === 'offset' ? `GET /orders?limit=${limit}&offset=${limit}` : `GET /orders?limit=${limit}&cursor=#${cursorId}`;
      const seenOnP1 = step >= 1 ? page1 : [];
      $('.m2p-list', lane).innerHTML = s.rows.map((r) => {
        const isRemoved = s.removed.includes(r);
        const isP1 = seenOnP1.includes(r);
        const isP2 = p2.includes(r);
        const isDup = isP1 && isP2;
        const isMiss = step >= 3 && !isP1 && !isP2 && !isRemoved && !s.added.includes(r) && r > Math.min(...p2.concat([Infinity]));
        const tags = [];
        if (isP1) tags.push('<span class="m2p-tag" data-t="p1">第 1 頁</span>');
        if (isP2) tags.push('<span class="m2p-tag" data-t="p2">第 2 頁</span>');
        if (isDup) tags.push('<span class="m2p-tag" data-t="dup">✗ 重複</span>');
        if (isMiss) tags.push('<span class="m2p-tag" data-t="miss">⚠ 漏掉</span>');
        if (isRemoved) tags.push('<span class="m2p-tag" data-t="gone">已刪除</span>');
        const cls = [s.added.includes(r) ? 'is-new' : '', isRemoved ? 'is-gone' : ''].join(' ');
        return `<li class="${cls}"><span class="m2p-id mono">#${r}${s.added.includes(r) ? ' 新' : ''}</span><span class="m2p-tags">${tags.join('')}</span></li>`;
      }).join('');
      let sum = '';
      if (step >= 3) {
        const dup = p2.filter((r) => seenOnP1.includes(r)).length;
        const miss = $$('.m2p-tag[data-t="miss"]', lane).length;
        sum = dup ? `✗ ${dup} 筆重複` : miss ? `⚠ 漏掉 ${miss} 筆` : '✓ 不重複、不漏';
      }
      const sumEl = $('.m2p-sum', lane);
      sumEl.textContent = sum;
      sumEl.dataset.ok = String(sum.startsWith('✓'));
    }
    const stepCount = 5;
    let current = 0;
    function draw(step, animate) {
      current = step;
      el.classList.toggle('m2p-animate', Boolean(animate));
      const s = stateAt(step);
      drawLane('offset', s, step);
      drawLane('cursor', s, step);
      $('.m2p-note', el).textContent = `第 ${step + 1}／${stepCount} 步：${notes()[step]}`;
    }
    const stepper = makeStepper(el, stepCount, draw, { interval: 2600 });
    $$('[data-m2p-mode]', el).forEach((b) => b.addEventListener('click', () => {
      mode = b.dataset.m2pMode;
      $$('[data-m2p-mode]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      stepper.stop();
      stepper.go(0, false);
    }));
    el.addEventListener('keydown', (e) => {
      if (!e.target.matches('[tabindex="0"]') || e.target.closest('.widget') !== el) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); stepper.stop(); stepper.go(current + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); stepper.stop(); stepper.go(current - 1); }
    });
  },
};

/* ---------- m2compat：改了回應的形狀，舊版客戶端會怎樣 ---------- */
// props: { client: '舊版 App 的程式碼', changes: [{ label, kind: 'safe'|'break'|'risky', before, after, result }] }
Widgets.m2compat = {
  render(props) {
    return `<div class="jw m2compat">
      <div class="jw-head"><span class="label" style="--chip:var(--m5)">對照</span><span class="grow">${esc(props.title || '選一種改法，看舊版客戶端會怎樣')}</span></div>
      <div class="jw-row" role="group" aria-label="選擇改法">${props.changes.map((ch, i) => `<button type="button" class="btn small nb-press" data-cc="${i}" aria-pressed="${i === 0}">${esc(ch.label)}</button>`).join('')}</div>
      <div class="m2c-grid">
        <div><div class="m2c-cap">改之前</div><pre class="m2c-json mono" data-cc-before></pre></div>
        <div><div class="m2c-cap">改之後</div><pre class="m2c-json mono" data-cc-after></pre></div>
      </div>
      <div class="m2c-cap">舊版 App 讀回應的程式碼（沒有更新）</div>
      <pre class="m2c-json mono">${esc(props.client)}</pre>
      <div class="m2c-verdict" aria-live="polite"><span class="m2c-badge"></span><span class="m2c-text"></span></div>
    </div>`;
  },
  hydrate(el, props) {
    const BADGE = { safe: '✓ 相容', break: '✗ 破壞性', risky: '⚠ 看客戶端怎麼寫' };
    function draw(i) {
      const ch = props.changes[i];
      $('[data-cc-before]', el).textContent = ch.before;
      $('[data-cc-after]', el).textContent = ch.after;
      const badge = $('.m2c-badge', el);
      badge.textContent = BADGE[ch.kind];
      badge.dataset.kind = ch.kind;
      $('.m2c-text', el).innerHTML = md(ch.result);
    }
    $$('[data-cc]', el).forEach((b) => b.addEventListener('click', () => {
      $$('[data-cc]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      draw(Number(b.dataset.cc));
    }));
    draw(0);
  },
};

/* ---------- m3race：兩個請求同時買最後一件，時間一格一格往下走 ---------- */
// props: { stock: 1, modes（每種的 steps 長度要相同）: [{ label, steps: [{ a, db, b, stock, orders, lock?: 'A'|'B', bad?: true, note }] }] }
Widgets.m3race = {
  render(props) {
    return `<div class="jw m3race" tabindex="0" aria-label="競爭條件動畫，可用左右方向鍵切換步驟">
      <div class="jw-head"><span class="label" style="--chip:var(--m7)">動畫</span><span class="grow">${esc(props.title || '兩個請求同時買最後一件')}</span></div>
      <div class="jw-row" role="group" aria-label="選擇寫法">${props.modes.map((m, i) => `<button type="button" class="btn small nb-press" data-rm="${i}" aria-pressed="${i === 0}">${esc(m.label)}</button>`).join('')}</div>
      <div class="m3r-meters" aria-live="polite">
        <div class="m3r-meter"><span>庫存</span><strong data-r-stock></strong></div>
        <div class="m3r-meter"><span>訂單</span><strong data-r-orders></strong></div>
        <div class="m3r-meter"><span>寫入鎖</span><strong data-r-lock></strong></div>
      </div>
      <div class="m3r-table" role="table" aria-label="時間軸：每一列是一個時間點">
        <div class="m3r-row m3r-head" role="row"><span role="columnheader" aria-label="時間">t</span><span role="columnheader">A 阿明</span><span role="columnheader">資料庫</span><span role="columnheader">B 小華</span></div>
        <div class="m3r-body" role="rowgroup"></div>
      </div>
      ${stepperControls('競爭條件動畫控制')}
      <p class="jw-note m3r-note" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    let modeIndex = 0;
    let current = 0;
    const cell = (t) => (t ? md(t) : '<span class="m3r-idle">…</span>');
    function draw(step, animate) {
      current = step;
      const steps = props.modes[modeIndex].steps;
      const shown = steps.slice(0, step + 1);
      el.classList.toggle('m3r-animate', Boolean(animate));
      $('.m3r-body', el).innerHTML = shown.map((s, i) => `<div class="m3r-row${i === step ? ' is-current' : ''}${s.bad ? ' is-bad' : ''}" role="row">
        <span role="cell" class="m3r-t mono">t${i}</span><span role="cell" class="m3r-a">${cell(s.a)}</span><span role="cell" class="m3r-db">${cell(s.db)}</span><span role="cell" class="m3r-b">${cell(s.b)}</span></div>`).join('');
      const cur = steps[step];
      $('[data-r-stock]', el).textContent = String(cur.stock);
      $('[data-r-orders]', el).textContent = `${cur.orders} 筆`;
      $('[data-r-lock]', el).textContent = cur.lock ? `${cur.lock} 持有` : '無';
      const isOversold = cur.orders > props.stock;
      el.querySelector('.m3r-meters').dataset.bad = String(isOversold);
      $('.m3r-note', el).innerHTML = md(`第 ${step + 1}／${steps.length} 步：${cur.note}`);
    }
    // 每種寫法的步數相同（資料端保證），換寫法時回到第一步
    const stepper = makeStepper(el, props.modes[0].steps.length, draw, { interval: 2400 });
    $$('[data-rm]', el).forEach((b) => b.addEventListener('click', () => {
      modeIndex = Number(b.dataset.rm);
      $$('[data-rm]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      stepper.stop();
      stepper.go(0, false);
    }));
    el.addEventListener('keydown', (e) => {
      if (!e.target.matches('[tabindex="0"]') || e.target.closest('.widget') !== el) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); stepper.stop(); stepper.go(current + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); stepper.stop(); stepper.go(current - 1); }
    });
  },
};


/* ---------- m5frames：逐格播放的狀態圖（每格一張 SVG＋說明） ---------- */
// props: { title?, chip?, frames: [{ svg, note }], interval? }
Widgets.m5frames = {
  render(props) {
    return `<div class="jw m5f">
      <div class="jw-head"><span class="label" style="--chip:var(${props.chip || '--m5'})">逐步</span><span class="grow">${esc(props.title || '一步一步看狀態怎麼變')}</span></div>
      <div class="m5f-stage"></div>
      <p class="jw-note m5f-note" aria-live="polite"></p>
      ${stepperControls('逐步播放控制')}
    </div>`;
  },
  hydrate(el, props) {
    const stage = $('.m5f-stage', el);
    const note = $('.m5f-note', el);
    const total = props.frames.length;
    makeStepper(el, total, (i) => {
      stage.innerHTML = props.frames[i].svg;
      note.innerHTML = `<span class="step">步驟 ${i + 1} / ${total}</span>　${md(props.frames[i].note || '')}`;
    }, { interval: props.interval || 2200 });
  },
};

/* ---------- m5bucket：權杖桶模擬（權杖補充、請求消耗） ---------- */
// props: { capacity, refill, traffic }：容量、每秒補充數、自動流量（每秒請求數）
const M5B_SUBSTEP = 0.05;
const M5B_STEP = 0.5;
const M5B_HISTORY = 300;
Widgets.m5bucket = {
  render(props, id) {
    const slider = (key, label, min, max, step, value, unit) => `<div class="lv-row">
      <label for="${id}-${key}">${label}：<output data-m5b-out="${key}"></output> ${unit}</label>
      <input type="range" id="${id}-${key}" data-m5b="${key}" min="${min}" max="${max}" step="${step}" value="${value}">
    </div>`;
    return `<div class="jw m5b" tabindex="0" aria-label="權杖桶模擬；左右方向鍵可上一步、下一步">
      <div class="jw-head"><span class="label" style="--chip:var(--m5)">模擬</span><span class="grow">權杖桶：權杖一直補進來，請求一個拿一個</span></div>
      <div class="lv-sliders">
        ${slider('capacity', '桶的容量', 1, 10, 1, props.capacity || 5, '個')}
        ${slider('refill', '補充速率', 0.5, 5, 0.5, props.refill || 1, '個／秒')}
        ${slider('traffic', '自動流量（播放時）', 0, 8, 0.5, props.traffic == null ? 2 : props.traffic, '個請求／秒')}
      </div>
      <div class="m5b-fig"></div>
      <p class="jw-note m5b-stats" aria-live="polite"></p>
      <div class="jw-row" role="group" aria-label="送出請求">
        <button type="button" class="btn small nb-press" data-m5b-act="one">送 1 個請求</button>
        <button type="button" class="btn small nb-press" data-m5b-act="burst">一次連發 6 個</button>
      </div>
      <div class="jw-row" role="group" aria-label="時間控制">
        <button type="button" class="btn small nb-press" data-m5b-act="prev">← 上一步</button>
        <button type="button" class="btn small primary nb-press" data-m5b-act="play" aria-pressed="false">▶ 播放</button>
        <button type="button" class="btn small nb-press" data-m5b-act="next">下一步（＋0.5 秒）→</button>
        <button type="button" class="btn small nb-press" data-m5b-act="reset">重設</button>
      </div>
    </div>`;
  },
  hydrate(el, props) {
    const cfg = { capacity: props.capacity || 5, refill: props.refill || 1, traffic: props.traffic == null ? 2 : props.traffic };
    const isReduced = prefersReducedMotion();
    const fresh = () => ({ t: 0, tokens: cfg.capacity, ok: 0, rejected: 0, carry: 0, log: [] });
    let state = fresh();
    let history = [];
    let frame = null;
    let timer = null;
    let lastTs = 0;
    const playBtn = $('[data-m5b-act="play"]', el);
    const snapshot = () => { history.push(JSON.stringify(state)); if (history.length > M5B_HISTORY) history.shift(); };
    function request() {
      if (state.tokens >= 1) {
        state.tokens -= 1;
        state.ok += 1;
        state.log.push({ t: state.t, ok: true });
      } else {
        state.rejected += 1;
        state.log.push({ t: state.t, ok: false, wait: Math.ceil((1 - state.tokens) / cfg.refill) });
      }
      if (state.log.length > 6) state.log.shift();
    }
    function advance(seconds, withTraffic) {
      const count = Math.round(seconds / M5B_SUBSTEP);
      for (let i = 0; i < count; i++) {
        state.t += M5B_SUBSTEP;
        state.tokens = Math.min(cfg.capacity, state.tokens + M5B_SUBSTEP * cfg.refill);
        if (!withTraffic) continue;
        state.carry += cfg.traffic * M5B_SUBSTEP;
        while (state.carry >= 1) { state.carry -= 1; request(); }
      }
    }
    function bucketSvg() {
      const cols = 5;
      const r = 17;
      const full = Math.floor(state.tokens + 1e-9);
      const part = state.tokens - full;
      let dots = '';
      for (let i = 0; i < cfg.capacity; i++) {
        const cx = 66 + (i % cols) * 42;
        const cy = 236 - Math.floor(i / cols) * 42;
        if (i < full) dots += `<circle cx="${cx}" cy="${cy}" r="${r}" style="fill:var(--m0)" class="stroke-ink" stroke-width="3"/>`;
        else if (i === full && part > 0.02) {
          const h = Math.round(part * 2 * r);
          dots += `<clipPath id="${el.dataset.wid}-c${i}"><rect x="${cx - r}" y="${cy + r - h}" width="${2 * r}" height="${h}"/></clipPath>`
            + `<circle cx="${cx}" cy="${cy}" r="${r}" style="fill:var(--m0)" clip-path="url(#${el.dataset.wid}-c${i})"/>`
            + `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" class="stroke-ink" stroke-width="2" stroke-dasharray="4 4"/>`;
        } else dots += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" class="stroke-ink" stroke-width="2" stroke-dasharray="4 4" opacity=".45"/>`;
      }
      const rows = state.log.slice().reverse().map((entry, i) => {
        const y = 98 + i * 34;
        const label = entry.ok ? '✓ 202 通過' : `✗ 429 等 ${entry.wait} 秒`;
        return `<rect x="312" y="${y - 24}" width="236" height="30" style="fill:var(--${entry.ok ? 'm3' : 'm7'})" class="stroke-ink" stroke-width="2"${i === 0 ? '' : ' opacity=".8"'}/>`
          + `<text x="318" y="${y - 3}" font-size="19" class="on-color">${entry.t.toFixed(1)}s</text>`
          + `<text x="542" y="${y - 3}" text-anchor="end" font-size="19" font-weight="900" class="on-color">${label}</text>`;
      }).join('');
      return `<svg viewBox="0 0 560 300" role="img" aria-label="權杖桶：容量 ${cfg.capacity} 個，目前 ${state.tokens.toFixed(1)} 個；每秒補 ${cfg.refill} 個；右側是最近的請求結果">
        <text x="20" y="28" font-size="20" font-weight="900">補充 ${cfg.refill} 個／秒</text>
        <path d="M150 38 V64" class="stroke-ink" stroke-width="4" data-free-ends="補充的水流示意"/>
        <path d="M30 70 H290 L276 286 H44 Z" class="fill-surface stroke-ink" stroke-width="4"/>
        ${dots}
        <text x="160" y="102" text-anchor="middle" font-size="22" font-weight="900">${state.tokens.toFixed(1)} ／ ${cfg.capacity}</text>
        <text x="312" y="28" font-size="20" font-weight="900">最近的請求</text>
        <text x="312" y="56" font-size="19">t = ${state.t.toFixed(1)} 秒（新的在上）</text>
        ${rows}
      </svg>`;
    }
    function draw() {
      $('.m5b-fig', el).innerHTML = bucketSvg();
      const nextToken = state.tokens >= cfg.capacity ? '桶滿了，補進來的會溢出' : `下一個權杖約 ${((1 - (state.tokens % 1)) / cfg.refill).toFixed(1)} 秒後補滿`;
      $('.m5b-stats', el).innerHTML = md(`通過 **${state.ok}** 個、擋下 ${state.rejected} 個（429）。${nextToken}。`);
      ['capacity', 'refill', 'traffic'].forEach((k) => { $(`[data-m5b-out="${k}"]`, el).textContent = cfg[k]; });
      $('[data-m5b-act="prev"]', el).disabled = history.length === 0;
    }
    function stop() {
      if (frame) cancelAnimationFrame(frame);
      clearInterval(timer);
      frame = null;
      timer = null;
      playBtn.textContent = '▶ 播放';
      playBtn.setAttribute('aria-pressed', 'false');
    }
    function loop(ts) {
      if (!document.body.contains(el)) { stop(); return; }
      const dt = Math.min(0.2, (ts - lastTs) / 1000);
      lastTs = ts;
      if (dt >= M5B_SUBSTEP) { snapshot(); advance(dt - (dt % M5B_SUBSTEP), true); draw(); } else lastTs -= dt * 1000;
      frame = requestAnimationFrame(loop);
    }
    function play() {
      if (frame || timer) { stop(); return; }
      playBtn.textContent = '❚❚ 暫停';
      playBtn.setAttribute('aria-pressed', 'true');
      if (isReduced) { timer = setInterval(() => { snapshot(); advance(M5B_STEP, true); draw(); }, 1000); return; }
      lastTs = performance.now();
      frame = requestAnimationFrame(loop);
    }
    function act(name) {
      if (name === 'play') { play(); return; }
      if (name === 'one' || name === 'burst') { snapshot(); for (let i = 0; i < (name === 'one' ? 1 : 6); i++) request(); draw(); return; }
      stop();
      if (name === 'prev' && history.length) state = JSON.parse(history.pop());
      if (name === 'next') { snapshot(); advance(M5B_STEP, true); }
      if (name === 'reset') { state = fresh(); history = []; }
      draw();
    }
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-m5b-act]'); if (b) act(b.dataset.m5bAct); });
    el.addEventListener('input', (e) => {
      const s = e.target.closest('[data-m5b]');
      if (!s) return;
      cfg[s.dataset.m5b] = Number(s.value);
      state.tokens = Math.min(state.tokens, cfg.capacity);
      draw();
    });
    el.addEventListener('keydown', (e) => {
      if (!e.target.matches('[tabindex="0"]') || e.target.closest('.widget') !== el) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); act('next'); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); act('prev'); }
    });
    window.addEventListener('hashchange', stop, { once: true });
    draw();
  },
};

/* ---------- m6contract：合約檢查器（回應和文件的 schema 比對） ---------- */
// props: { title?, documented: { '200': 'JobView', ... }, schemas: { 名稱: 物件規格 }, variants: [{ label, status, body }] }
// 物件規格：{ required: [...], props: { 欄位: 'integer' | 'string' | 'string|null' | [列舉值] | 物件規格 | 'array' } }
function m6TypeOk(value, type) {
  if (type === 'integer') return Number.isInteger(value);
  if (type === 'string') return typeof value === 'string';
  if (type === 'string|null') return value === null || typeof value === 'string';
  if (type === 'array') return Array.isArray(value);
  return false;
}
function m6Check(value, spec, path, issues) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) { issues.push(`${path || '整個回應'} 應該是物件`); return; }
  spec.required.forEach((key) => { if (!(key in value)) issues.push(`缺少必要欄位 ${path}${key}`); });
  Object.keys(value).forEach((key) => {
    const type = spec.props[key];
    const at = `${path}${key}`;
    if (!type) { issues.push(`多出文件沒寫的欄位 ${at}`); return; }
    if (Array.isArray(type)) { if (!type.includes(value[key])) issues.push(`${at} 的值 ${JSON.stringify(value[key])} 不在 ${type.join('、')} 之中`); return; }
    if (typeof type === 'object') { m6Check(value[key], type, `${at}.`, issues); return; }
    if (!m6TypeOk(value[key], type)) issues.push(`${at} 應該是 ${type}，收到 ${JSON.stringify(value[key])}`);
  });
}
Widgets.m6contract = {
  render(props, id) {
    const statuses = Object.keys(props.documented).concat(['500']);
    return `<div class="jw m6c">
      <div class="jw-head"><span class="label" style="--chip:var(--m6)">檢查器</span><span class="grow">${esc(props.title || '這個回應符合文件嗎？')}</span></div>
      <div class="jw-row" role="group" aria-label="選一個回應範例">${props.variants.map((v, i) => `<button type="button" class="btn small nb-press" data-m6c="${i}" aria-pressed="${i === 0}">${esc(v.label)}</button>`).join('')}</div>
      <div class="m6c-grid">
        <label for="${id}-status">狀態碼</label>
        <select id="${id}-status" class="m6c-status">${statuses.map((s) => `<option value="${s}">${s}</option>`).join('')}</select>
        <label for="${id}-body">回應 body（可以直接改）</label>
        <textarea id="${id}-body" class="m6c-body mono" rows="7" spellcheck="false"></textarea>
      </div>
      <ul class="m6c-out" aria-live="polite"></ul>
    </div>`;
  },
  hydrate(el, props) {
    const status = $('.m6c-status', el);
    const body = $('.m6c-body', el);
    const out = $('.m6c-out', el);
    function run() {
      const rows = [];
      const schemaName = props.documented[status.value];
      rows.push(schemaName ? [true, `文件有寫 ${status.value}，對應 schema：${schemaName}`] : [false, `文件沒有寫這個端點會回 ${status.value}`]);
      let parsed;
      try { parsed = JSON.parse(body.value); rows.push([true, 'body 是合法的 JSON']); } catch (error) { rows.push([false, `body 不是合法的 JSON：${error.message}`]); }
      if (schemaName && parsed !== undefined) {
        const issues = [];
        m6Check(parsed, props.schemas[schemaName], '', issues);
        if (issues.length) issues.forEach((msg) => rows.push([false, msg]));
        else rows.push([true, `欄位、型別都符合 ${schemaName}`]);
      }
      const isPass = rows.every((r) => r[0]);
      out.innerHTML = rows.map(([ok, msg]) => `<li data-ok="${ok}"><strong>${ok ? '✓' : '✗'}</strong> ${esc(msg)}</li>`).join('')
        + `<li class="m6c-sum" data-ok="${isPass}"><strong>${isPass ? '合約測試：通過' : '合約測試：失敗'}</strong></li>`;
    }
    function pick(i) {
      const v = props.variants[i];
      status.value = String(v.status);
      body.value = v.body;
      $$('[data-m6c]', el).forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.m6c) === i)));
      run();
    }
    $$('[data-m6c]', el).forEach((b) => b.addEventListener('click', () => pick(Number(b.dataset.m6c))));
    status.addEventListener('change', run);
    body.addEventListener('input', run);
    pick(0);
  },
};

/* ---------- m4trip：瀏覽器、伺服器、儲存區之間的來回（循序圖逐步播放） ---------- */
// props: { title?, lanes: [三個名稱], stateLabels: [左, 右], modes: [{ label, steps: [{ from, to, label, msg?, note, state: [左, 右], bad? }] }] }
// from === to 代表在同一方內部處理（畫成方框）
const M4T_LANE_X = [60, 180, 300];
const M4T_ROW_H = 46;
const M4T_TOP = 64;
function m4tSvg(lanes, steps, current) {
  const height = M4T_TOP + steps.length * M4T_ROW_H + 8;
  const head = lanes.map((name, i) => `<rect x="${M4T_LANE_X[i] - 52}" y="6" width="104" height="36" style="fill:var(--m4)" class="stroke-ink" stroke-width="3"/>`
    + `<text x="${M4T_LANE_X[i]}" y="30" text-anchor="middle" font-size="15" font-weight="900" class="on-color">${esc(name)}</text>`
    + `<path d="M${M4T_LANE_X[i]} 42 V${height - 4}" class="stroke-ink" stroke-width="2" stroke-dasharray="4 5" data-free-ends="生命線"/>`).join('');
  const rows = steps.slice(0, current + 1).map((s, i) => {
    const y = M4T_TOP + i * M4T_ROW_H + 26;
    const isNow = i === current;
    const cls = `m4t-step${isNow ? ' is-now' : ''}${s.bad ? ' is-bad' : ''}`;
    if (s.from === s.to) {
      const x = M4T_LANE_X[s.from];
      return `<g class="${cls}"><rect x="${x - 56}" y="${y - 18}" width="112" height="30" class="m4t-box stroke-ink" stroke-width="2"/>`
        + `<text x="${x}" y="${y + 2}" text-anchor="middle" font-size="14" font-weight="700">${esc(s.label)}</text></g>`;
    }
    const x1 = M4T_LANE_X[s.from];
    const x2 = M4T_LANE_X[s.to];
    const dir = x2 > x1 ? 1 : -1;
    const tip = x2 - dir * 4;
    const mid = (x1 + x2) / 2;
    const textW = [...s.label].reduce((w, ch) => w + (/[　-鿿＀-￯]/.test(ch) ? 14 : 8.4), 0);
    const labelW = Math.min(Math.abs(x2 - x1) - 8, textW + 12);
    return `<g class="${cls}"><path d="M${x1} ${y + 6} H${tip}" class="stroke-ink" stroke-width="3" fill="none" marker-end="url(#m4t-arrow)"/>`
      + `<rect x="${mid - labelW / 2}" y="${y - 17}" width="${labelW}" height="18" class="fill-surface"/>`
      + `<text x="${mid}" y="${y - 3}" text-anchor="middle" font-size="14" font-weight="700" class="mono">${esc(s.label)}</text>`
      + (isNow ? `<circle class="m4t-dot" cx="${x1}" cy="${y + 6}" r="7" style="fill:var(--m2)" data-dx="${x2 - x1 - dir * 10}"/>` : '')
      + '</g>';
  }).join('');
  return `<svg viewBox="0 0 360 ${height}" role="img" aria-label="循序圖：${esc(lanes.join('、'))} 之間的第 1 到第 ${current + 1} 個訊息">
    <defs><marker id="m4t-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" class="fill-ink"/></marker></defs>
    ${head}${rows}</svg>`;
}
Widgets.m4trip = {
  render(props) {
    const hasModes = props.modes.length > 1;
    return `<div class="jw m4trip">
      <div class="jw-head"><span class="label" style="--chip:var(--m4)">動畫</span><span class="grow">${esc(props.title || '一次登入的來回')}</span></div>
      ${hasModes ? `<div class="jw-row" role="group" aria-label="選擇情境">${props.modes.map((m, i) => `<button type="button" class="btn small nb-press" data-m4t="${i}" aria-pressed="${i === 0}">${esc(m.label)}</button>`).join('')}</div>` : ''}
      <div class="m4t-fig"></div>
      <div class="m4t-msg mono" aria-live="polite"></div>
      <div class="m4t-state">
        <div class="m4t-cell"><span class="m4t-cap">${esc(props.stateLabels[0])}</span><code data-m4t-left></code></div>
        <div class="m4t-cell"><span class="m4t-cap">${esc(props.stateLabels[1])}</span><code data-m4t-right></code></div>
      </div>
      ${stepperControls('來回動畫控制')}
      <p class="jw-note m4t-note" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    let modeIndex = 0;
    function draw(step, animate) {
      const steps = props.modes[modeIndex].steps;
      const s = steps[step];
      $('.m4t-fig', el).innerHTML = m4tSvg(props.lanes, steps, step);
      $('.m4t-msg', el).textContent = s.msg || '';
      $('[data-m4t-left]', el).textContent = s.state[0];
      $('[data-m4t-right]', el).textContent = s.state[1];
      $('.m4t-note', el).innerHTML = md(`第 ${step + 1}／${steps.length} 步：${s.note}`);
      const dot = $('.m4t-dot', el);
      if (!dot) return;
      const dx = Number(dot.dataset.dx);
      if (!animate) { dot.style.transform = `translateX(${dx}px)`; return; }
      dot.getBoundingClientRect();
      requestAnimationFrame(() => { dot.classList.add('is-moving'); dot.style.transform = `translateX(${dx}px)`; });
    }
    const stepper = makeStepper(el, props.modes[0].steps.length, draw, { interval: 2200 });
    $$('[data-m4t]', el).forEach((b) => b.addEventListener('click', () => {
      modeIndex = Number(b.dataset.m4t);
      $$('[data-m4t]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      stepper.stop();
      stepper.go(0, false);
    }));
  },
};
