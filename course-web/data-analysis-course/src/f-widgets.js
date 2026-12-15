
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


/* ---------- pyrun：在瀏覽器裡用 Pyodide 執行 Python（pandas、matplotlib） ---------- */
// props: { title?, code, packages?: ['pandas', 'matplotlib'], files?: { '檔名.csv': '內容' }, note?, rows? }
const PYODIDE_VERSION = '314.0.8';
const PYODIDE_BASE = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;
let pyodidePromise = null;
const loadedPyPackages = new Set();
function loadPyodideOnce() {
  if (pyodidePromise) return pyodidePromise;
  pyodidePromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `${PYODIDE_BASE}pyodide.js`;
    script.onload = () => window.loadPyodide({ indexURL: PYODIDE_BASE }).then(resolve, reject);
    script.onerror = () => reject(new Error('Pyodide 載入失敗'));
    document.head.appendChild(script);
  }).catch((e) => { pyodidePromise = null; throw e; });
  return pyodidePromise;
}
// 每次執行前重設 matplotlib 狀態，執行後把所有圖轉成 PNG
const PY_FIGURES = `
import io, base64
_figs = []
try:
    import matplotlib.pyplot as _plt
    for _n in _plt.get_fignums():
        _buf = io.BytesIO()
        _plt.figure(_n).savefig(_buf, format='png', dpi=110, bbox_inches='tight')
        _figs.append(base64.b64encode(_buf.getvalue()).decode())
    _plt.close('all')
except ImportError:
    pass
_figs
`;
Widgets.pyrun = {
  render(props, id) {
    const lines = String(props.code).split('\n').length;
    return `<div class="jw pyrun">
      <div class="jw-head"><span class="label" style="--chip:var(--m2)">Python</span><span class="grow">${esc(props.title || '執行看看（可以修改程式碼）')}</span></div>
      ${props.files ? `<details class="reveal"><summary>這個範例用到的資料檔</summary>${Object.entries(props.files).map(([name, text]) => `<p class="jw-note mono">${esc(name)}</p><pre class="py-file"><code>${esc(text)}</code></pre>`).join('')}</details>` : ''}
      <label class="visually-hidden" for="${id}-code">Python 程式碼（可以修改）</label>
      <textarea class="run-code" id="${id}-code" spellcheck="false" wrap="off" rows="${props.rows || Math.min(Math.max(lines, 3), 18)}">${esc(props.code)}</textarea>
      <div class="jw-row">
        <button type="button" class="btn small primary nb-press" data-run>▶ 執行</button>
        <button type="button" class="btn small nb-press" data-reset>還原程式碼</button>
      </div>
      <div class="py-out" aria-live="polite"><p class="jw-note">按「執行」看結果。第一次執行要下載瀏覽器版 Python，約需數秒到數十秒。</p></div>
      ${props.note ? `<p class="jw-note">${md(props.note)}</p>` : ''}
    </div>`;
  },
  hydrate(el, props) {
    const box = $('textarea', el);
    const out = $('.py-out', el);
    async function run() {
      out.innerHTML = '<p class="jw-note">載入 Python 中…</p>';
      try {
        const py = await loadPyodideOnce();
        const wanted = (props.packages || []).filter((p) => !loadedPyPackages.has(p));
        if (wanted.length) {
          out.innerHTML = `<p class="jw-note">下載套件：${esc(wanted.join('、'))}…</p>`;
          await py.loadPackage(wanted);
          wanted.forEach((p) => loadedPyPackages.add(p));
        }
        Object.entries(props.files || {}).forEach(([name, text]) => py.FS.writeFile(name, text));
        const printed = [];
        py.setStdout({ batched: (s) => printed.push(s) });
        py.setStderr({ batched: (s) => printed.push(s) });
        if ((props.packages || []).includes('matplotlib')) await py.runPythonAsync("import warnings\nwarnings.filterwarnings('ignore', message='Glyph')\nwarnings.filterwarnings('ignore', message='The [xy] parameter as float')\nimport matplotlib\nmatplotlib.use('Agg')\nimport matplotlib.pyplot as plt\nplt.close('all')");
        let errorText = '';
        try {
          await py.runPythonAsync(box.value);
        } catch (e) {
          errorText = String(e.message || e).split('\n').filter((l) => l.trim()).slice(-3).join('\n');
        }
        const figures = (props.packages || []).includes('matplotlib') ? (await py.runPythonAsync(PY_FIGURES)).toJs() : [];
        out.innerHTML = `${printed.length ? `<pre class="py-stdout"><code>${esc(printed.join('\n'))}</code></pre>` : ''}${
          figures.map((b64, i) => `<img class="py-fig" alt="程式畫出的第 ${i + 1} 張圖" src="data:image/png;base64,${b64}">`).join('')}${
          errorText ? `<p class="jw-note"><strong>錯誤：</strong></p><pre class="py-stdout"><code>${esc(errorText)}</code></pre>` : ''}${
          !printed.length && !figures.length && !errorText ? '<p class="jw-note">執行完成，沒有輸出。用 print() 印出想看的內容。</p>' : ''}`;
      } catch (e) {
        out.innerHTML = /載入失敗/.test(e.message)
          ? '<p class="jw-note">連不到 CDN，無法在頁面裡執行。可以把程式碼存成 .py 用本機的 Python 執行（見 0-2）。</p>'
          : `<p class="jw-note"><strong>錯誤：</strong>${esc(e.message)}</p>`;
      }
    }
    $('[data-run]', el).addEventListener('click', run);
    $('[data-reset]', el).addEventListener('click', () => { box.value = props.code; out.innerHTML = '<p class="jw-note">按「執行」看結果。</p>'; });
    box.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); run(); } });
  },
};

/* ---------- m5chart：同一份資料切換圖表類型；滑鼠或方向鍵逐點看數值、點圖例隱藏系列 ---------- */
// props: { title?, labels: ['1', …], xName?: '月', series: [{ name, values, color: 'm1' }], types?: ['line', 'bar', 'stack'], unit?, notes?: { line, bar, stack }, legendToggle?: true }
const M5C = { w: 640, h: 372, l: 70, r: 16, t: 48, b: 52, font: 20 };
const M5C_TYPE_LABEL = { line: '折線圖', bar: '長條圖：全年合計', stack: '堆疊長條圖' };
const M5C_MARKS = ['circle', 'square', 'diamond', 'circle', 'square'];
function m5cStep(span) {
  return [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].find((s) => span / s <= 5) || 2000;
}
function m5cMark(kind, x, y, color, isActive) {
  const r = isActive ? 9 : 6;
  const look = `style="fill:var(--${color})" class="stroke-ink" stroke-width="${isActive ? 3 : 2}"`;
  if (kind === 'square') return `<rect x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}" ${look}/>`;
  if (kind === 'diamond') return `<path d="M${x} ${y - r - 2} L${x + r + 2} ${y} L${x} ${y + r + 2} L${x - r - 2} ${y} Z" ${look}/>`;
  return `<circle cx="${x}" cy="${y}" r="${r}" ${look}/>`;
}
Widgets.m5chart = {
  render(props) {
    const types = props.types || ['line', 'bar', 'stack'];
    const legend = props.series.map((s, i) => (props.legendToggle
      ? `<button type="button" class="btn small nb-press m5c-leg" data-series="${i}" aria-pressed="true"><span class="m5c-sw" style="background:var(--${s.color})" aria-hidden="true"></span>${esc(s.name)}</button>`
      : `<span class="m5c-leg"><span class="m5c-sw" style="background:var(--${s.color})" aria-hidden="true"></span>${esc(s.name)}</span>`)).join('');
    return `<div class="jw m5c">
      <div class="jw-head"><span class="label" style="--chip:var(--m5)">圖表</span><span class="grow">${esc(props.title || '同一份資料，換一種圖')}</span></div>
      ${types.length > 1 ? `<div class="jw-row" role="group" aria-label="圖表類型">${types.map((t, i) => `<button type="button" class="btn small nb-press" data-type="${t}" aria-pressed="${i === 0}">${M5C_TYPE_LABEL[t]}</button>`).join('')}</div>` : ''}
      <div class="jw-row m5c-legend" role="group" aria-label="${props.legendToggle ? '圖例：點一下隱藏或顯示這條系列' : '圖例'}">${legend}</div>
      <div class="m5c-fig" tabindex="0" role="group" aria-label="圖表：滑鼠移到圖上，或按左右方向鍵，逐一查看數值"></div>
      <p class="m5c-tip mono" aria-live="polite"></p>
      <p class="jw-note m5c-note"></p>
    </div>`;
  },
  hydrate(el, props) {
    const types = props.types || ['line', 'bar', 'stack'];
    const unit = props.unit || '';
    const hidden = new Set();
    let type = types[0];
    let focus = null;
    const fig = $('.m5c-fig', el);
    const plotW = M5C.w - M5C.l - M5C.r;
    const plotH = M5C.h - M5C.t - M5C.b;
    const visible = () => props.series.map((s, i) => ({ ...s, i })).filter((s) => !hidden.has(s.i));
    const categories = () => (type === 'bar' ? visible().map((s) => s.name) : props.labels);
    function scaleFor(vis) {
      let lo = 0;
      let hi = 1;
      if (type === 'line') {
        const all = vis.flatMap((s) => s.values);
        hi = all.length ? Math.max(...all) : 1;
        lo = all.length ? Math.min(...all) : 0;
      } else if (type === 'bar') {
        hi = Math.max(1, ...vis.map((s) => s.values.reduce((a, b) => a + b, 0)));
      } else {
        hi = Math.max(1, ...props.labels.map((_, k) => vis.reduce((a, s) => a + s.values[k], 0)));
      }
      const step = m5cStep(hi - lo);
      lo = type === 'line' ? Math.floor(lo / step) * step : 0;
      hi = Math.ceil(hi / step) * step;
      if (hi === lo) hi = lo + step;
      return { lo, hi, step, y: (v) => M5C.t + plotH - ((v - lo) / (hi - lo)) * plotH };
    }
    function draw() {
      const vis = visible();
      const cats = categories();
      const n = cats.length;
      const band = plotW / Math.max(n, 1);
      const xAt = (k) => M5C.l + band * (k + 0.5);
      const sc = scaleFor(vis);
      let body = '';
      for (let v = sc.lo; v <= sc.hi + 1e-9; v += sc.step) {
        body += `<line x1="${M5C.l}" x2="${M5C.w - M5C.r}" y1="${sc.y(v)}" y2="${sc.y(v)}" class="stroke-ink" stroke-width="1" opacity=".25"/>`
          + `<text x="${M5C.l - 8}" y="${sc.y(v) + 7}" text-anchor="end" font-size="${M5C.font}">${v}</text>`;
      }
      body += `<text x="${M5C.l - 8}" y="${M5C.t - 12}" text-anchor="end" font-size="${M5C.font}">${esc(unit)}</text>`;
      cats.forEach((c, k) => { body += `<text x="${xAt(k)}" y="${M5C.h - M5C.b + 28}" text-anchor="middle" font-size="${M5C.font}">${esc(c)}</text>`; });
      if (props.xName && type !== 'bar') body += `<text x="${M5C.w - M5C.r}" y="${M5C.h - 4}" text-anchor="end" font-size="${M5C.font}">${esc(props.xName)}</text>`;
      if (focus !== null && focus < n) body += `<rect x="${xAt(focus) - band / 2}" y="${M5C.t}" width="${band}" height="${plotH}" class="fill-ink" opacity=".08"/>`;
      if (type === 'line') {
        vis.forEach((s) => {
          const d = s.values.map((v, k) => `${k ? 'L' : 'M'}${xAt(k).toFixed(1)} ${sc.y(v).toFixed(1)}`).join(' ');
          body += `<path d="${d}" fill="none" class="stroke-ink" stroke-width="7" stroke-linejoin="round"/><path d="${d}" fill="none" style="stroke:var(--${s.color})" stroke-width="4" stroke-linejoin="round"/>`;
          body += s.values.map((v, k) => m5cMark(M5C_MARKS[s.i], xAt(k), sc.y(v), s.color, k === focus)).join('');
        });
      } else if (type === 'bar') {
        vis.forEach((s, k) => {
          const total = s.values.reduce((a, b) => a + b, 0);
          const w = Math.min(band * 0.6, 120);
          body += `<rect x="${xAt(k) - w / 2}" y="${sc.y(total)}" width="${w}" height="${sc.y(0) - sc.y(total)}" style="fill:var(--${s.color})" class="stroke-ink" stroke-width="${k === focus ? 5 : 3}"/>`
            + `<text x="${xAt(k)}" y="${sc.y(total) - 8}" text-anchor="middle" font-size="${M5C.font}" font-weight="900">${total.toLocaleString('en-US')}</text>`;
        });
      } else {
        props.labels.forEach((_, k) => {
          let base = 0;
          const w = band * 0.7;
          vis.forEach((s) => {
            const v = s.values[k];
            body += `<rect x="${xAt(k) - w / 2}" y="${sc.y(base + v)}" width="${w}" height="${sc.y(base) - sc.y(base + v)}" style="fill:var(--${s.color})" class="stroke-ink" stroke-width="${k === focus ? 3.5 : 2}"/>`;
            base += v;
          });
        });
      }
      body += `<line x1="${M5C.l}" x2="${M5C.w - M5C.r}" y1="${M5C.t + plotH}" y2="${M5C.t + plotH}" class="stroke-ink" stroke-width="3"/>`;
      fig.innerHTML = `<svg viewBox="0 0 ${M5C.w} ${M5C.h}" role="img" aria-label="${esc(`${M5C_TYPE_LABEL[type]}：${vis.map((s) => s.name).join('、') || '沒有顯示任何系列'}`)}">${body}</svg>`;
      $('.m5c-note', el).innerHTML = props.notes && props.notes[type] ? md(props.notes[type]) : '';
      tip();
    }
    function tip() {
      const vis = visible();
      const out = $('.m5c-tip', el);
      if (focus === null || !vis.length) { out.textContent = '滑鼠移到圖上，或點一下圖再按 ← →，看每個點的數值。'; return; }
      if (type === 'bar') {
        const s = vis[focus];
        out.textContent = s ? `${s.name}｜全年合計 ${s.values.reduce((a, b) => a + b, 0).toLocaleString('en-US')} ${unit}` : '';
        return;
      }
      const parts = vis.map((s) => `${s.name} ${s.values[focus]}`);
      const total = vis.reduce((a, s) => a + s.values[focus], 0);
      out.textContent = `${props.labels[focus]}${props.xName || ''}｜${parts.join('、')}${type === 'stack' ? `｜合計 ${total}` : ''}（${unit}）`;
    }
    function setFocus(k) {
      const n = categories().length;
      focus = n ? Math.max(0, Math.min(n - 1, k)) : null;
      draw();
    }
    fig.addEventListener('pointermove', (e) => {
      const box = fig.getBoundingClientRect();
      const x = ((e.clientX - box.left) / box.width) * M5C.w;
      const n = categories().length;
      const k = Math.floor(((x - M5C.l) / (M5C.w - M5C.l - M5C.r)) * n);
      if (k >= 0 && k < n && k !== focus) setFocus(k);
    });
    el.addEventListener('keydown', (e) => {
      if (!e.target.matches('[tabindex="0"]') || e.target.closest('.widget') !== el) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); setFocus(focus === null ? 0 : focus + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); setFocus(focus === null ? 0 : focus - 1); }
    });
    $$('[data-type]', el).forEach((b) => b.addEventListener('click', () => {
      type = b.dataset.type;
      $$('[data-type]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      focus = null;
      draw();
    }));
    $$('button[data-series]', el).forEach((b) => b.addEventListener('click', () => {
      const i = Number(b.dataset.series);
      if (hidden.has(i)) hidden.delete(i); else hidden.add(i);
      b.setAttribute('aria-pressed', String(!hidden.has(i)));
      focus = null;
      draw();
    }));
    draw();
  },
};

/* ---------- 逐步動畫的共用控制：上一步、播放／暫停、下一步、重設，方向鍵 ---------- */
function m6Player(el, { last, go, getStep, interval }) {
  let timer = null;
  const isReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const playBtn = $('[data-play]', el);
  function stop() {
    clearInterval(timer);
    timer = null;
    playBtn.textContent = '▶ 播放';
    playBtn.setAttribute('aria-pressed', 'false');
  }
  $('[data-prev]', el).addEventListener('click', () => { stop(); go(getStep() - 1); });
  $('[data-next]', el).addEventListener('click', () => { stop(); go(getStep() + 1); });
  $('[data-reset]', el).addEventListener('click', () => { stop(); go(0); });
  playBtn.addEventListener('click', () => {
    if (timer) { stop(); return; }
    if (getStep() >= last()) go(0);
    playBtn.textContent = '❚❚ 暫停';
    playBtn.setAttribute('aria-pressed', 'true');
    timer = setInterval(() => { if (getStep() >= last()) stop(); else go(getStep() + 1); }, isReduced ? 1600 : interval || 700);
  });
  el.addEventListener('keydown', (e) => {
    if (!e.target.matches('[tabindex="0"]') || e.target.closest('.widget') !== el) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); stop(); go(getStep() + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); stop(); go(getStep() - 1); }
  });
  return { stop, isReduced };
}
const M6_CONTROLS = `<div class="jw-row">
  <button type="button" class="btn small nb-press" data-prev>← 上一步</button>
  <button type="button" class="btn small primary nb-press" data-play aria-pressed="false">▶ 播放</button>
  <button type="button" class="btn small nb-press" data-next>下一步 →</button>
  <button type="button" class="btn small nb-press" data-reset>重設</button>
</div>`;
const M6_WEEKDAY = ['一', '二', '三', '四', '五', '六', '日'];
function m6Date(startISO, offset) {
  const d = new Date(`${startISO}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d;
}
const m6Md = (d) => `${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
const m6Dow = (d) => (d.getUTCDay() + 6) % 7; // pandas 的星期：一 = 0，日 = 6

/* ---------- m6resample：每天的資料點一個一個裝進「週」的時間桶（resample('W')） ---------- */
// props: { title?, startISO: '2026-11-01', values: [...], unit? }
Widgets.m6resample = {
  render(props) {
    return `<div class="jw m6rs">
      <div class="jw-head"><span class="label" style="--chip:var(--m6)">動畫</span><span class="grow">${esc(props.title || 'resample：把每天的點裝進時間桶')}</span></div>
      <div class="jw-row" role="group" aria-label="每一桶怎麼彙總">
        <button type="button" class="btn small nb-press" data-agg="sum" aria-pressed="true">.sum()</button>
        <button type="button" class="btn small nb-press" data-agg="mean" aria-pressed="false">.mean()</button>
        <button type="button" class="btn small nb-press" data-agg="count" aria-pressed="false">.count()</button>
      </div>
      <div class="m6-fig" tabindex="0" role="group" aria-label="重取樣動畫：按左右方向鍵一步一步移動"></div>
      ${M6_CONTROLS}
      <p class="jw-note m6-note" aria-live="polite"></p>
      <pre class="m6-out" aria-label="目前的 resample 結果"></pre>
    </div>`;
  },
  hydrate(el, props) {
    const n = props.values.length;
    const days = props.values.map((v, i) => {
      const d = m6Date(props.startISO, i);
      const dow = m6Dow(d);
      return { v, d, dow, binEnd: i + (6 - dow) };
    });
    const binEnds = [...new Set(days.map((x) => x.binEnd))];
    const bins = binEnds.map((end) => ({ end, label: m6Md(m6Date(props.startISO, end)), members: days.map((x, i) => (x.binEnd === end ? i : -1)).filter((i) => i >= 0) }));
    days.forEach((x) => { x.bin = binEnds.indexOf(x.binEnd); x.slot = bins[x.bin].members.indexOf(days.indexOf(x)); });
    let step = 0;
    let agg = 'sum';
    const W = 640;
    const stripX = (i) => 20 + i * (600 / n) + 600 / n / 2;
    const barW = Math.max(6, 600 / n - 6);
    const barH = (v) => (v / Math.max(...props.values)) * 90;
    const boxW = (W - 24 - (bins.length - 1) * 8) / bins.length;
    const boxX = (b) => 12 + b * (boxW + 8);
    const slotPos = (b, s) => ({ x: boxX(b) + 8 + (s % 7) * ((boxW - 16) / 7) + (boxW - 16) / 14, y: 270 + Math.floor(s / 7) * 16 });
    const fig = $('.m6-fig', el);
    function aggValue(vals) {
      if (!vals.length) return '';
      if (agg === 'count') return String(vals.length);
      const sum = vals.reduce((a, b) => a + b, 0);
      return agg === 'sum' ? String(sum) : (sum / vals.length).toFixed(1);
    }
    function draw(isFly) {
      let s = '<text x="12" y="24" font-size="20" font-weight="900">每天的資料點</text><text x="628" y="24" text-anchor="end" font-size="20">橘色 = 週末</text>';
      days.forEach((x, i) => {
        const h = barH(x.v);
        const state = i < step - 1 ? 'done' : i === step - 1 ? 'now' : 'wait';
        const fill = state === 'now' ? 'style="fill:var(--m0)"' : `style="fill:var(--${x.dow >= 5 ? 'm4' : 'm2'})"`;
        s += `<rect x="${stripX(i) - barW / 2}" y="${140 - h}" width="${barW}" height="${h}" ${fill} class="stroke-ink" stroke-width="${state === 'now' ? 3 : 1.5}" opacity="${state === 'done' ? 0.3 : 1}"/>`;
        if (x.dow === 6 && i < n - 1) s += `<line x1="${stripX(i) + 600 / n / 2}" x2="${stripX(i) + 600 / n / 2}" y1="34" y2="150" class="stroke-ink" stroke-width="2" stroke-dasharray="5 4"/>`;
        if (x.dow === 6 || i === 0) s += `<text x="${stripX(i)}" y="172" text-anchor="middle" font-size="18">${x.d.getUTCDate()}</text>`;
      });
      s += '<text x="12" y="204" font-size="20" font-weight="900">時間桶：每週日收一次（標籤是桶的右端）</text>';
      bins.forEach((b, k) => {
        const got = b.members.filter((i) => i < step);
        const isOpen = got.length > 0 && got.length < b.members.length;
        s += `<rect x="${boxX(k)}" y="214" width="${boxW}" height="130" class="${got.length ? '' : 'fill-surface '}stroke-ink" ${got.length ? 'style="fill:var(--m6)"' : ''} stroke-width="${isOpen ? 4 : 2.5}"/>`
          + `<text x="${boxX(k) + boxW / 2}" y="244" text-anchor="middle" font-size="20" font-weight="900"${got.length ? ' class="on-color"' : ''}>${b.label}</text>`;
        b.members.forEach((i, slot) => {
          const p = slotPos(k, slot);
          s += i < step ? `<rect x="${p.x - 5}" y="${p.y - 5}" width="10" height="10" class="fill-ink"/>` : `<rect x="${p.x - 5}" y="${p.y - 5}" width="10" height="10" fill="none" class="stroke-ink" stroke-width="1" opacity=".4"/>`;
        });
        s += `<text x="${boxX(k) + boxW / 2}" y="326" text-anchor="middle" font-size="22" font-weight="900"${got.length ? ' class="on-color"' : ''}>${aggValue(got.map((i) => props.values[i]))}</text>`;
      });
      if (step > 0) {
        const x = days[step - 1];
        const to = slotPos(x.bin, x.slot);
        s += `<circle class="m6-flyer fill-ink" r="7" cx="0" cy="0" style="transform:translate(${isFly ? `${stripX(step - 1)}px,${140 - barH(x.v)}px` : `${to.x}px,${to.y}px`})"/>`;
      }
      fig.innerHTML = `<svg viewBox="0 0 ${W} 356" role="img" aria-label="上方是 ${n} 天的長條，虛線是每週日的分界；下方是 ${bins.length} 個以週日為標籤的時間桶，已裝入 ${step} 天">${s}</svg>`;
      if (isFly) {
        const fly = $('.m6-flyer', fig);
        const x = days[step - 1];
        const to = slotPos(x.bin, x.slot);
        requestAnimationFrame(() => requestAnimationFrame(() => { fly.style.transform = `translate(${to.x}px,${to.y}px)`; }));
      }
      const note = $('.m6-note', el);
      if (step === 0) note.textContent = '按「下一步」或「播放」，看每一天被裝進哪一個時間桶。';
      else {
        const x = days[step - 1];
        const b = bins[x.bin];
        const first = m6Md(m6Date(props.startISO, b.members[0]));
        note.textContent = `${m6Md(x.d)}（${M6_WEEKDAY[x.dow]}）${x.v} → 裝進 ${b.label} 這一桶（這桶收 ${first}～${b.label} 範圍內的資料）。${step === n ? ' 全部裝完：第一桶與最後一桶各只有 1 天。' : ''}`;
      }
      const rows = bins.filter((b) => b.members.some((i) => i < step)).map((b) => {
        const got = b.members.filter((i) => i < step);
        const flag = got.length < b.members.length ? '   ← 還在裝' : '';
        return `${m6Date(props.startISO, b.end).toISOString().slice(0, 10)}  ${aggValue(got.map((i) => props.values[i])).padStart(6)}${flag}`;
      });
      $('.m6-out', el).textContent = `s.resample('W').${agg}()\n${rows.join('\n') || '（還沒有資料）'}`;
      $('[data-prev]', el).disabled = step === 0;
      $('[data-next]', el).disabled = step === n;
    }
    const player = m6Player(el, { last: () => n, getStep: () => step, interval: 650, go: (k) => { const next = Math.max(0, Math.min(n, k)); const isFly = next === step + 1 && !player.isReduced; step = next; draw(isFly); } });
    $$('[data-agg]', el).forEach((b) => b.addEventListener('click', () => {
      agg = b.dataset.agg;
      $$('[data-agg]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      draw(false);
    }));
    draw(false);
  },
};

/* ---------- m6rolling：移動平均的視窗一格一格往右滑 ---------- */
// props: { title?, startISO, values: [...], windows: [3, 7], yMin, yMax, unit? }
Widgets.m6rolling = {
  render(props) {
    const wins = props.windows || [3, 7];
    return `<div class="jw m6rl">
      <div class="jw-head"><span class="label" style="--chip:var(--m6)">動畫</span><span class="grow">${esc(props.title || 'rolling：視窗滑過去，每一格算一次平均')}</span></div>
      <div class="jw-row" role="group" aria-label="視窗大小">${wins.map((w, i) => `<button type="button" class="btn small nb-press" data-win="${w}" aria-pressed="${i === wins.length - 1}">rolling(${w})</button>`).join('')}
        <button type="button" class="btn small nb-press" data-center aria-pressed="false">center=True</button>
      </div>
      <div class="m6-fig" tabindex="0" role="group" aria-label="移動平均動畫：按左右方向鍵一步一步移動視窗"></div>
      ${M6_CONTROLS}
      <p class="jw-note m6-note" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    const vals = props.values;
    const n = vals.length;
    const wins = props.windows || [3, 7];
    let win = wins[wins.length - 1];
    let isCenter = false;
    let step = 0;
    const L = 64;
    const R = 624;
    const T = 40;
    const B = 280;
    const x = (i) => L + 14 + (i * (R - L - 28)) / (n - 1);
    const y = (v) => B - ((v - props.yMin) / (props.yMax - props.yMin)) * (B - T);
    const fig = $('.m6-fig', el);
    function range(j) {
      const h = Math.floor(win / 2);
      return isCenter ? [j - h, j + h] : [j - win + 1, j];
    }
    function mean(j) {
      const [a, b] = range(j);
      if (a < 0 || b > n - 1) return null;
      return vals.slice(a, b + 1).reduce((s, v) => s + v, 0) / win;
    }
    function draw() {
      let s = '';
      for (let v = props.yMin; v <= props.yMax; v += 30) {
        s += `<line x1="${L}" x2="${R}" y1="${y(v)}" y2="${y(v)}" class="stroke-ink" stroke-width="1" opacity=".25"/><text x="${L - 8}" y="${y(v) + 7}" text-anchor="end" font-size="20">${v}</text>`;
      }
      s += `<text x="${L - 8}" y="24" text-anchor="end" font-size="20">${esc(props.unit || '')}</text>`;
      const j = step - 1;
      if (j >= 0) {
        const [a, b] = range(j);
        const lo = Math.max(0, a);
        const hi = Math.min(n - 1, b);
        const half = (R - L - 28) / (n - 1) / 2;
        s += `<rect x="${x(lo) - half}" y="${T - 8}" width="${x(hi) - x(lo) + 2 * half}" height="${B - T + 16}" style="fill:var(--m0)" opacity=".45" class="stroke-ink" stroke-width="3"${a < 0 || b > n - 1 ? ' stroke-dasharray="8 6"' : ''}/>`;
      }
      s += `<path d="${vals.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ')}" fill="none" class="stroke-ink" stroke-width="1.5" opacity=".5"/>`;
      vals.forEach((v, i) => {
        const d = m6Date(props.startISO, i);
        s += m6Dow(d) >= 5
          ? `<rect x="${x(i) - 6}" y="${y(v) - 6}" width="12" height="12" style="fill:var(--m4)" class="stroke-ink" stroke-width="2"/>`
          : `<circle cx="${x(i)}" cy="${y(v)}" r="6" style="fill:var(--m2)" class="stroke-ink" stroke-width="2"/>`;
        if (i % 7 === 0 || i === n - 1) s += `<text x="${x(i)}" y="${B + 30}" text-anchor="middle" font-size="20">${d.getUTCMonth() + 1}/${d.getUTCDate()}</text>`;
      });
      const pts = [];
      for (let k = 0; k < step; k += 1) { const m = mean(k); if (m !== null) pts.push([x(k), y(m)]); }
      if (pts.length) {
        const d = pts.map(([px, py], k) => `${k ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`).join(' ');
        s += `<path d="${d}" fill="none" class="stroke-ink" stroke-width="5" stroke-linejoin="round"/>`;
        s += pts.map(([px, py]) => `<path d="M${px} ${py - 7} L${px + 7} ${py} L${px} ${py + 7} L${px - 7} ${py} Z" class="fill-ink"/>`).join('');
      }
      fig.innerHTML = `<svg viewBox="0 0 640 330" role="img" aria-label="${n} 天的每日數值（藍圓點平日、橘方塊週末），黃色視窗是 rolling(${win}) 正在平均的範圍，黑色粗線是已經算出來的移動平均">${s}</svg>`;
      const note = $('.m6-note', el);
      if (j < 0) note.textContent = `按「下一步」或「播放」，看 ${win} 天的視窗怎麼一格一格往右滑。`;
      else {
        const [a, b] = range(j);
        const d = m6Md(m6Date(props.startISO, j));
        if (a < 0 || b > n - 1) note.textContent = `${d}：視窗需要 ${win} 天，這裡${a < 0 ? '前面' : '後面'}不夠 → NaN（min_periods 預設等於視窗大小）。`;
        else {
          const part = vals.slice(a, b + 1);
          note.textContent = `${d}：(${part.join(' + ')}) ÷ ${win} = ${mean(j).toFixed(1)}`;
        }
      }
      $('[data-prev]', el).disabled = step === 0;
      $('[data-next]', el).disabled = step === n;
    }
    const player = m6Player(el, { last: () => n, getStep: () => step, interval: 800, go: (k) => { step = Math.max(0, Math.min(n, k)); draw(); } });
    $$('[data-win]', el).forEach((b) => b.addEventListener('click', () => {
      player.stop();
      win = Number(b.dataset.win);
      $$('[data-win]', el).forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
      step = 0;
      draw();
    }));
    $('[data-center]', el).addEventListener('click', (e) => {
      player.stop();
      isCenter = !isCenter;
      e.currentTarget.setAttribute('aria-pressed', String(isCenter));
      step = 0;
      draw();
    });
    draw();
  },
};


/* ---------- m1frame：點選 DataFrame 的部位（欄、列、索引、Series、值），看它在表格的哪裡 ---------- */
// props: { title?, columns: [...], index: [...], rows: [[...]], indexName?, parts: [{ label, cells?: 'all' | { rows?: [i], cols?: [j] }, header?: bool, index?: bool, code, out, note }] }
function m1TableHtml(props, extraHead) {
  const head = props.columns.map((c, j) => `<th scope="col" data-h="${j}">${esc(c)}</th>`).join('');
  const body = props.rows.map((r, i) => `<tr><th scope="row" data-ix="${i}">${esc(props.index[i])}</th>${r.map((v, j) => `<td data-r="${i}" data-c="${j}">${esc(String(v))}</td>`).join('')}${extraHead ? `<td class="m1-mask" data-mask="${i}"></td>` : ''}</tr>`).join('');
  return `<div class="m1-wrap" tabindex="0" role="region" aria-label="範例 DataFrame"><table class="m1-table">
    <thead><tr><th scope="col" class="m1-corner">${esc(props.indexName || '')}</th>${head}${extraHead ? `<th scope="col" class="m1-mask" data-mask-head>${esc(extraHead)}</th>` : ''}</tr></thead>
    <tbody>${body}</tbody></table></div>`;
}
function m1Mark(el, pick) {
  $$('td[data-r]', el).forEach((td) => td.classList.toggle('is-on', pick(Number(td.dataset.r), Number(td.dataset.c))));
}
Widgets.m1frame = {
  render(props) {
    return `<div class="jw m1f">
      <div class="jw-head"><span class="label" style="--chip:var(--m1)">結構</span><span class="grow">${esc(props.title || '點一個部位，看它在表格的哪裡')}</span></div>
      <div class="chip-row" role="group" aria-label="DataFrame 的部位">${props.parts.map((p, i) => `<button type="button" class="btn small nb-press" data-part="${i}" aria-pressed="${i === 0}">${esc(p.label)}</button>`).join('')}</div>
      ${m1TableHtml(props)}
      <pre class="m1-code" tabindex="0" aria-label="對應的程式碼與輸出"><code></code></pre>
      <p class="jw-note m1-note" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    function show(i) {
      const p = props.parts[i];
      const cells = p.cells === 'all' ? { rows: null, cols: null } : p.cells;
      m1Mark(el, (r, c) => !!cells && (!cells.rows || cells.rows.includes(r)) && (!cells.cols || cells.cols.includes(c)));
      $$('th[data-h]', el).forEach((th) => th.classList.toggle('is-on', !!p.header));
      $$('th[data-ix]', el).forEach((th) => th.classList.toggle('is-on', !!p.index));
      $('.m1-corner', el).classList.toggle('is-on', !!p.index);
      $('.m1-code code', el).textContent = `${p.code}${p.out ? `\n\n${p.out}` : ''}`;
      $('.m1-note', el).innerHTML = md(p.note || '');
      $$('[data-part]', el).forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.part) === i)));
    }
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-part]'); if (b && el.contains(b)) show(Number(b.dataset.part)); });
    show(0);
  },
};

/* ---------- m1select：loc、iloc、布林遮罩各選到哪些格 ---------- */
// props: { columns, index, rows, indexName?, presets: [{ code, rows: [i], cols: [j], mask?: [bool], shape, note }] }
// 下半部的切片產生器：選 loc 或 iloc 與起訖，比較「包含結尾」與「不含結尾」
Widgets.m1select = {
  render(props, id) {
    const rowOpts = (useLabel) => props.index.map((lab, i) => `<option value="${i}">${esc(useLabel ? `'${lab}'` : String(i))}</option>`).join('');
    const colOpts = (useLabel) => props.columns.map((c, j) => `<option value="${j}">${esc(useLabel ? `'${c}'` : String(j))}</option>`).join('');
    return `<div class="jw m1s">
      <div class="jw-head"><span class="label" style="--chip:var(--m2)">選取</span><span class="grow">${esc(props.title || '點一行程式碼，看它選到哪些格')}</span></div>
      <div class="m1s-presets" role="group" aria-label="選取的寫法">${props.presets.map((p, i) => `<button type="button" class="btn small nb-press mono" data-pre="${i}" aria-pressed="${i === 0}">${esc(p.code)}</button>`).join('')}</div>
      <div class="m1s-pos" aria-hidden="true">灰色小字是位置編號（iloc 用），粗體是標籤（loc 用）</div>
      ${m1TableHtml(props, 'mask')}
      <p class="jw-note m1s-shape" aria-live="polite"></p>
      <fieldset class="m1s-build">
        <legend>自己組一個切片</legend>
        <div class="jw-row" role="group" aria-label="選 loc 或 iloc">
          <button type="button" class="btn small nb-press" data-mode="loc" aria-pressed="true">loc（標籤）</button>
          <button type="button" class="btn small nb-press" data-mode="iloc" aria-pressed="false">iloc（位置）</button>
        </div>
        <div class="m1s-grid">
          <label for="${id}-r0">列從</label><select id="${id}-r0" data-sel="r0"></select>
          <label for="${id}-r1">列到</label><select id="${id}-r1" data-sel="r1"></select>
          <label for="${id}-c0">欄從</label><select id="${id}-c0" data-sel="c0"></select>
          <label for="${id}-c1">欄到</label><select id="${id}-c1" data-sel="c1"></select>
        </div>
        <template data-opts="loc-r">${rowOpts(true)}</template><template data-opts="iloc-r">${rowOpts(false)}<option value="${props.index.length}">${props.index.length}</option></template>
        <template data-opts="loc-c">${colOpts(true)}</template><template data-opts="iloc-c">${colOpts(false)}<option value="${props.columns.length}">${props.columns.length}</option></template>
        <button type="button" class="btn small primary nb-press" data-build>選這個範圍</button>
      </fieldset>
    </div>`;
  },
  hydrate(el, props) {
    const shapeEl = $('.m1s-shape', el);
    const nRows = props.index.length;
    const nCols = props.columns.length;
    let mode = 'loc';
    // 位置編號：表頭與索引旁的小字
    $$('th[data-h]', el).forEach((th) => th.insertAdjacentHTML('afterbegin', `<small class="m1-pos">${th.dataset.h}</small>`));
    $$('th[data-ix]', el).forEach((th) => th.insertAdjacentHTML('afterbegin', `<small class="m1-pos">${th.dataset.ix}</small>`));
    function paint(rows, cols, mask) {
      m1Mark(el, (r, c) => rows.includes(r) && cols.includes(c));
      $$('th[data-ix]', el).forEach((th) => th.classList.toggle('is-on', rows.includes(Number(th.dataset.ix))));
      $$('th[data-h]', el).forEach((th) => th.classList.toggle('is-on', cols.includes(Number(th.dataset.h))));
      el.classList.toggle('show-mask', !!mask);
      $$('td[data-mask]', el).forEach((td) => {
        const v = mask ? mask[Number(td.dataset.mask)] : null;
        td.textContent = v == null ? '' : (v ? 'True' : 'False');
        td.classList.toggle('is-true', v === true);
      });
    }
    function showPreset(i) {
      const p = props.presets[i];
      paint(p.rows, p.cols, p.mask);
      shapeEl.innerHTML = md(`${p.shape ? `**結果：${p.shape}**　` : ''}${p.note || ''}`);
      $$('[data-pre]', el).forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.pre) === i)));
    }
    function fillSelects() {
      const r = $(`template[data-opts="${mode}-r"]`, el).innerHTML;
      const c = $(`template[data-opts="${mode}-c"]`, el).innerHTML;
      const sel = (k) => $(`[data-sel="${k}"]`, el);
      sel('r0').innerHTML = r; sel('r1').innerHTML = r; sel('c0').innerHTML = c; sel('c1').innerHTML = c;
      // 預設選同一塊：loc 'S02':'S04' 對應 iloc 1:4
      sel('r0').value = '1'; sel('r1').value = mode === 'loc' ? '3' : '4'; sel('c0').value = '0'; sel('c1').value = mode === 'loc' ? '2' : '3';
      $$('[data-mode]', el).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
    }
    const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, k) => a + k);
    function build() {
      const v = (k) => Number($(`[data-sel="${k}"]`, el).value);
      const [r0, r1, c0, c1] = [v('r0'), v('r1'), v('c0'), v('c1')];
      const isLoc = mode === 'loc';
      const rows = range(r0, isLoc ? r1 + 1 : Math.min(r1, nRows));
      const cols = range(c0, isLoc ? c1 + 1 : Math.min(c1, nCols));
      const code = isLoc
        ? `df.loc['${props.index[r0]}':'${props.index[r1]}', '${props.columns[c0]}':'${props.columns[c1]}']`
        : `df.iloc[${r0}:${r1}, ${c0}:${c1}]`;
      paint(rows, cols, null);
      $$('[data-pre]', el).forEach((b) => b.setAttribute('aria-pressed', 'false'));
      const tail = isLoc ? '標籤切片包含結尾那一格。' : '位置切片不含結尾，和 Python 的 list 切片一樣。';
      shapeEl.innerHTML = rows.length && cols.length
        ? md(`\`${code}\`　**結果：${rows.length} 列 × ${cols.length} 欄**　${tail}`)
        : md(`\`${code}\`　**結果：空的 DataFrame**　起點在終點後面，選不到任何格。`);
    }
    el.addEventListener('click', (e) => {
      const pre = e.target.closest('[data-pre]');
      if (pre && el.contains(pre)) { showPreset(Number(pre.dataset.pre)); return; }
      const m = e.target.closest('[data-mode]');
      if (m && el.contains(m)) { mode = m.dataset.mode; fillSelects(); build(); return; }
      if (e.target.closest('[data-build]')) build();
    });
    el.addEventListener('change', (e) => { if (e.target.closest('[data-sel]')) build(); });
    fillSelects();
    showPreset(0);
  },
};

/* ==========================================================================
   模組 4 的互動元件（m4meanmed、m4corr、m4sampdist、m4ciwalk）
   ========================================================================== */

/* 固定種子的亂數：同一個種子每次畫出同一組資料 */
function m4Rng(seed) {
  let a = seed >>> 0;
  const uniform = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const normal = () => {
    const u = Math.max(uniform(), 1e-12);
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * uniform());
  };
  return { uniform, normal };
}
const m4Mean = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;
function m4Median(xs) {
  const s = [...xs].sort((p, q) => p - q);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}
function m4Sd(xs, ddof = 1) {
  const m = m4Mean(xs);
  return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - ddof));
}
function m4Corr(xs, ys) {
  const mx = m4Mean(xs);
  const my = m4Mean(ys);
  let sxy = 0; let sxx = 0; let syy = 0;
  xs.forEach((x, i) => { sxy += (x - mx) * (ys[i] - my); sxx += (x - mx) ** 2; syy += (ys[i] - my) ** 2; });
  return sxy / Math.sqrt(sxx * syy);
}
const m4Fmt = (x, digits = 0) => Number(x).toLocaleString('zh-TW', { minimumFractionDigits: digits, maximumFractionDigits: digits });

/* 虛構母體：5,000 戶的月電費（右偏），兩個抽樣元件共用 */
let m4PopCache = null;
function m4Population() {
  if (m4PopCache) return m4PopCache;
  const rng = m4Rng(2026);
  const bills = Array.from({ length: 5000 }, () => Math.round(300 + 900 * Math.exp(0.6 * rng.normal())));
  m4PopCache = { bills, mu: m4Mean(bills), sigma: m4Sd(bills, 0) };
  return m4PopCache;
}
function m4Sample(rng, bills, n) {
  return Array.from({ length: n }, () => bills[Math.floor(rng.uniform() * bills.length)]);
}

/* ---------- m4meanmed：拉高一個人的薪水，看平均數與中位數 ---------- */
// props: { base: [員工月薪…], owner: { min, max, value }, unit, axisMax }
Widgets.m4meanmed = {
  render(props, id) {
    const o = props.owner;
    return `<div class="jw m4mm">
      <div class="jw-head"><span class="label" style="--chip:var(--m4)">拉桿</span><span class="grow">${esc(props.title || '老闆的月薪拉高，誰會跟著動？')}</span></div>
      <div class="lv-row">
        <label for="${id}-owner">老闆的月薪：<output data-m4-out></output> ${esc(props.unit)}</label>
        <input type="range" id="${id}-owner" min="${o.min}" max="${o.max}" step="${o.step || 1}" value="${o.value}">
      </div>
      <div class="m4-plot"></div>
      <div class="m4-stats" aria-live="polite"></div>
      ${props.note ? `<p class="jw-note">${md(props.note)}</p>` : ''}
    </div>`;
  },
  hydrate(el, props) {
    const slider = $('input[type="range"]', el);
    const W = 420; const L = 24; const R = 400; const AXIS_Y = 190;
    const xOf = (v) => L + (Math.min(v, props.axisMax) / props.axisMax) * (R - L);
    function dots(values) {
      const placed = [];
      return values.map((v, i) => {
        const x = xOf(v);
        let level = 0;
        while (placed.some((p) => p.level === level && Math.abs(p.x - x) < 15)) level += 1;
        placed.push({ x, level });
        const owner = i === values.length - 1;
        return `<circle cx="${x.toFixed(1)}" cy="${AXIS_Y - 12 - level * 15}" r="7" ${owner ? 'style="fill:var(--m7)" class="stroke-ink"' : 'class="fill-surface stroke-ink"'} stroke-width="2"/>`;
      }).join('');
    }
    function marker(x, label, y, dashed) {
      const tx = Math.min(Math.max(x, L + 30), R - 30);
      return `<line x1="${x.toFixed(1)}" y1="${y + 6}" x2="${x.toFixed(1)}" y2="${AXIS_Y}" class="stroke-ink" stroke-width="3"${dashed ? ' stroke-dasharray="6 5"' : ''}/>`
        + `<text x="${tx.toFixed(1)}" y="${y}" text-anchor="middle" font-size="18" font-weight="900">${label}</text>`;
    }
    function draw() {
      const owner = Number(slider.value);
      const values = [...props.base, owner];
      const mean = m4Mean(values);
      const median = m4Median(values);
      const below = props.base.filter((v) => v < mean).length + (owner < mean ? 1 : 0);
      $('[data-m4-out]', el).textContent = owner;
      const ticks = [0, 10, 20, 30, 40].filter((t) => t <= props.axisMax);
      $('.m4-plot', el).innerHTML = `<svg viewBox="0 0 ${W} 236" role="img" aria-label="點狀圖：${values.length} 個人的月薪，平均數 ${mean.toFixed(1)} 萬，中位數 ${median.toFixed(1)} 萬">
        <line x1="${L}" y1="${AXIS_Y}" x2="${R}" y2="${AXIS_Y}" class="stroke-ink" stroke-width="3"/>
        ${ticks.map((t) => `<line x1="${xOf(t)}" y1="${AXIS_Y}" x2="${xOf(t)}" y2="${AXIS_Y + 8}" class="stroke-ink" stroke-width="2"/><text x="${xOf(t)}" y="${AXIS_Y + 30}" text-anchor="middle" font-size="18">${t}</text>`).join('')}
        ${marker(xOf(median), '中位數', 26, true)}
        ${marker(xOf(mean), '平均數', 56, false)}
        ${dots(values)}
      </svg>`;
      $('.m4-stats', el).innerHTML = `<div class="m4-chips">
        <span><b>平均數</b> ${mean.toFixed(1)} 萬</span>
        <span><b>中位數</b> ${median.toFixed(1)} 萬</span>
        <span><b>標準差</b> ${m4Sd(values).toFixed(1)} 萬</span>
        <span><b>低於平均</b> ${below}／${values.length} 人</span>
      </div>`;
    }
    slider.addEventListener('input', draw);
    draw();
  },
};

/* ---------- m4corr：散布圖與相關係數 ---------- */
// props: { n, rho }
Widgets.m4corr = {
  render(props, id) {
    return `<div class="jw m4co">
      <div class="jw-head"><span class="label" style="--chip:var(--m4)">散布圖</span><span class="grow">${esc(props.title || '改變關聯強度，看 r 怎麼跟著變')}</span></div>
      <div class="lv-row">
        <label for="${id}-rho">產生資料時設定的關聯強度：<output data-m4-rho></output></label>
        <input type="range" id="${id}-rho" min="-1" max="1" step="0.1" value="${props.rho}">
      </div>
      <div class="jw-row">
        <button type="button" class="btn small nb-press" data-m4="outlier" aria-pressed="false">加一個極端點</button>
        <button type="button" class="btn small nb-press" data-m4="curve" aria-pressed="false">改成 U 形關係</button>
        <button type="button" class="btn small nb-press" data-m4="reseed">重抽一組</button>
      </div>
      <div class="m4-plot"></div>
      <p class="jw-note m4-read" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    const slider = $('input[type="range"]', el);
    const state = { outlier: false, curve: false, seed: 11 };
    const S = 400; const PAD = 40; const SPAN = 4.8;
    const px = (v) => PAD + ((Math.max(-SPAN, Math.min(SPAN, v)) + SPAN) / (2 * SPAN)) * (S - 2 * PAD);
    const py = (v) => S - px(v);
    function data() {
      const rng = m4Rng(state.seed);
      const rho = Number(slider.value);
      const xs = []; const ys = [];
      for (let i = 0; i < props.n; i += 1) {
        const drawn = rng.normal();
        const noise = rng.normal();
        const x = state.curve ? -2 + (4 * i) / (props.n - 1) : drawn;
        xs.push(x);
        ys.push(state.curve ? x * x - 1 + 0.35 * noise : rho * x + Math.sqrt(Math.max(0, 1 - rho * rho)) * noise);
      }
      if (state.outlier) { xs.push(4.2); ys.push(4.2); }
      return { xs, ys };
    }
    function reading(r) {
      const a = Math.abs(r);
      const strength = a >= 0.7 ? '強' : a >= 0.4 ? '中等' : a >= 0.2 ? '弱' : '幾乎沒有';
      const dir = a < 0.2 ? '' : r > 0 ? '正' : '負';
      let text = `算出來的 r = **${r.toFixed(2)}**：${strength}${dir ? `的${dir}` : ''}線性關聯。`;
      if (state.curve) text += ' 但點明明排成一條 U 形曲線：r 只量「直線」關係，彎的關係它看不到。';
      else if (state.outlier) text += ' 右上角那一個點把 r 拉動了多少？把它關掉比一比。';
      else text += ' 算出來的 r 和設定值不會剛好相等，因為只抽了 ' + props.n + ' 個點，每次抽樣都有誤差。';
      return text;
    }
    function draw() {
      const { xs, ys } = data();
      const r = m4Corr(xs, ys);
      slider.disabled = state.curve;
      $('[data-m4-rho]', el).textContent = state.curve ? '（U 形時不使用）' : Number(slider.value).toFixed(1);
      $('.m4-plot', el).innerHTML = `<svg viewBox="0 0 ${S} ${S}" role="img" aria-label="散布圖，${xs.length} 個點，相關係數 r 等於 ${r.toFixed(2)}">
        <rect x="${PAD}" y="${PAD}" width="${S - 2 * PAD}" height="${S - 2 * PAD}" class="fill-bg stroke-ink" stroke-width="2"/>
        <line x1="${PAD}" y1="${S / 2}" x2="${S - PAD}" y2="${S / 2}" class="stroke-ink" stroke-width="1" stroke-dasharray="4 4"/>
        <line x1="${S / 2}" y1="${PAD}" x2="${S / 2}" y2="${S - PAD}" class="stroke-ink" stroke-width="1" stroke-dasharray="4 4"/>
        ${xs.map((x, i) => {
          const extreme = state.outlier && i === xs.length - 1;
          return `<circle cx="${px(x).toFixed(1)}" cy="${py(ys[i]).toFixed(1)}" r="${extreme ? 9 : 6}" ${extreme ? 'style="fill:var(--m7)"' : 'style="fill:var(--m4)"'} class="stroke-ink" stroke-width="1.5"/>`;
        }).join('')}
        <text x="${S - PAD}" y="${S - 12}" text-anchor="end" font-size="18">x →</text>
        <text x="${PAD}" y="28" font-size="18">↑ y</text>
        <text x="${S - PAD}" y="28" text-anchor="end" font-size="20" font-weight="900">r = ${r.toFixed(2)}</text>
      </svg>`;
      $('.m4-read', el).innerHTML = md(reading(r));
    }
    slider.addEventListener('input', draw);
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-m4]');
      if (!b || !el.contains(b)) return;
      const act = b.dataset.m4;
      if (act === 'reseed') state.seed += 1;
      else {
        state[act] = !state[act];
        b.setAttribute('aria-pressed', String(state[act]));
      }
      draw();
    });
    draw();
  },
};

/* ---------- m4sampdist：抽樣分布隨樣本數變窄（逐步動畫） ---------- */
// props: { sizes: [4, 25, 100], perStep, steps }
Widgets.m4sampdist = {
  render(props) {
    return `<div class="jw m4sd">
      <div class="jw-head"><span class="label" style="--chip:var(--m4)">動畫</span><span class="grow">${esc(props.title || '一次又一次抽樣，把每次的平均數疊起來')}</span></div>
      <div class="jw-row" role="group" aria-label="每次抽幾戶">
        <span class="jw-note">每次抽幾戶（n）：</span>
        ${props.sizes.map((n, i) => `<button type="button" class="btn small nb-press" data-m4n="${n}" aria-pressed="${i === 0}">n = ${n}</button>`).join('')}
      </div>
      <div class="m4-plot"></div>
      ${stepperControls('抽樣動畫控制')}
      <p class="jw-note m4-read" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    const pop = m4Population();
    const W = 420; const L = 14; const R = 406; const MAX = 4000;
    const BIN = 50;
    const nb = MAX / BIN;
    const xOf = (v) => L + (Math.min(v, MAX - 1) / MAX) * (R - L);
    const means = {};
    props.sizes.forEach((n) => {
      const rng = m4Rng(1000 + n);
      means[n] = Array.from({ length: props.perStep * props.steps }, () => m4Mean(m4Sample(rng, pop.bills, n)));
    });
    let n = props.sizes[0];
    let current = 0;
    function bars(values, top, height, color) {
      const counts = new Array(nb).fill(0);
      values.forEach((v) => { counts[Math.min(nb - 1, Math.floor(v / BIN))] += 1; });
      const peak = Math.max(1, ...counts);
      const w = (R - L) / nb;
      return counts.map((c, i) => (c ? `<rect x="${(L + i * w).toFixed(1)}" y="${(top + height - (c / peak) * height).toFixed(1)}" width="${w.toFixed(1)}" height="${((c / peak) * height).toFixed(1)}" style="fill:var(--${color})" class="stroke-ink" stroke-width="0.8"/>` : '')).join('');
    }
    const popBars = bars(pop.bills, 40, 100, 'm2');
    function draw(step) {
      current = step;
      const shown = means[n].slice(0, step * props.perStep);
      const last = shown[shown.length - 1];
      const muX = xOf(pop.mu);
      $('.m4-plot', el).innerHTML = `<svg viewBox="0 0 ${W} 360" role="img" aria-label="上方是母體 5000 戶電費的直方圖；下方是已抽出的 ${shown.length} 個樣本平均數的直方圖，每個樣本 ${n} 戶">
        <text x="${L}" y="26" font-size="18" font-weight="900">母體：5,000 戶的月電費（虛構）</text>
        ${popBars}
        <line x1="${L}" y1="140" x2="${R}" y2="140" class="stroke-ink" stroke-width="2"/>
        <text x="${L}" y="196" font-size="18" font-weight="900">已抽 ${shown.length} 次，每次 ${n} 戶的平均</text>
        ${bars(shown, 210, 100, 'm4')}
        ${last !== undefined ? `<path d="M${xOf(last).toFixed(1)} 318 l-7 12 h14 z" style="fill:var(--m7)" class="stroke-ink" stroke-width="1.5"/>` : ''}
        <line x1="${L}" y1="310" x2="${R}" y2="310" class="stroke-ink" stroke-width="2"/>
        <line x1="${muX.toFixed(1)}" y1="36" x2="${muX.toFixed(1)}" y2="310" class="stroke-ink" stroke-width="2" stroke-dasharray="5 5"/>
        ${[0, 1000, 2000, 3000, 4000].map((t) => `<text x="${Math.min(Math.max(xOf(t), L + 16), R - 22).toFixed(1)}" y="352" text-anchor="middle" font-size="18">${t}</text>`).join('')}
      </svg>`;
      const se = pop.sigma / Math.sqrt(n);
      $('.m4-read', el).innerHTML = shown.length < 2
        ? md(`母體平均 μ ≈ ${m4Fmt(pop.mu)} 元（虛線），標準差 σ ≈ ${m4Fmt(pop.sigma)} 元。按「播放」或「下一步」，每一步抽 ${props.perStep} 次樣本。`)
        : md(`已抽 ${shown.length} 次。樣本平均數的標準差 = **${m4Fmt(m4Sd(shown))} 元**；理論值 σ/√n = ${m4Fmt(pop.sigma)}/√${n} ≈ ${m4Fmt(se)} 元。最新一次的平均（三角形）是 ${m4Fmt(last)} 元。`);
    }
    const stepper = makeStepper(el, props.steps + 1, draw, { interval: 900 });
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-m4n]');
      if (!b || !el.contains(b)) return;
      n = Number(b.dataset.m4n);
      $$('[data-m4n]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      stepper.go(current, false);
    });
  },
};

/* ---------- m4ciwalk：20 個信賴區間，有幾個蓋到真值 ---------- */
// props: { n, t, rows }
Widgets.m4ciwalk = {
  render(props) {
    return `<div class="jw m4ci">
      <div class="jw-head"><span class="label" style="--chip:var(--m4)">模擬</span><span class="grow">${esc(props.title || '同一個母體，抽 20 次，算 20 個 95% 信賴區間')}</span></div>
      <div class="jw-row">
        <button type="button" class="btn small primary nb-press" data-m4="more">再抽 ${props.rows} 次</button>
        <button type="button" class="btn small nb-press" data-m4="reset">重設</button>
      </div>
      <div class="m4-plot"></div>
      <p class="jw-note m4-read" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    const pop = m4Population();
    let rng = m4Rng(77);
    let hits = 0;
    let total = 0;
    const W = 420; const L = 14; const R = 406; const ROW = 16; const TOP = 40;
    const lo = Math.floor((pop.mu - 400) / 100) * 100;
    const hi = lo + 900;
    const xOf = (v) => L + ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * (R - L);
    function draw() {
      const rows = Array.from({ length: props.rows }, () => {
        const s = m4Sample(rng, pop.bills, props.n);
        const m = m4Mean(s);
        const half = props.t * m4Sd(s) / Math.sqrt(props.n);
        return { m, a: m - half, b: m + half, hit: m - half <= pop.mu && pop.mu <= m + half };
      });
      const roundHits = rows.filter((r) => r.hit).length;
      hits += roundHits;
      total += rows.length;
      const H = TOP + rows.length * ROW + 50;
      const muX = xOf(pop.mu);
      $('.m4-plot', el).innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${rows.length} 個 95% 信賴區間，其中 ${roundHits} 個蓋到母體平均，${rows.length - roundHits} 個沒蓋到">
        <text x="${Math.min(Math.max(muX, L + 95), R - 95).toFixed(1)}" y="24" text-anchor="middle" font-size="18" font-weight="900">真正的 μ（固定不動）</text>
        ${rows.map((r, i) => {
          const y = TOP + 8 + i * ROW;
          const look = r.hit ? 'class="stroke-ink" stroke-width="3"' : 'style="stroke:var(--danger)" stroke-width="5"';
          return `<line x1="${xOf(r.a).toFixed(1)}" y1="${y}" x2="${xOf(r.b).toFixed(1)}" y2="${y}" ${look}/><circle cx="${xOf(r.m).toFixed(1)}" cy="${y}" r="4" class="fill-ink"/>`
            + (r.hit ? '' : `<text x="${Math.min(xOf(r.b) + 8, R - 14).toFixed(1)}" y="${y + 6}" font-size="16" font-weight="900" style="fill:var(--danger)">✕</text>`);
        }).join('')}
        <line x1="${muX.toFixed(1)}" y1="32" x2="${muX.toFixed(1)}" y2="${TOP + rows.length * ROW + 4}" class="stroke-ink" stroke-width="2" stroke-dasharray="5 5"/>
        <line x1="${L}" y1="${H - 34}" x2="${R}" y2="${H - 34}" class="stroke-ink" stroke-width="2"/>
        ${[lo, lo + 300, lo + 600, hi].map((t) => `<text x="${Math.min(Math.max(xOf(t), L + 22), R - 22).toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="18">${t}</text>`).join('')}
      </svg>`;
      $('.m4-read', el).innerHTML = md(`這一輪：**${roundHits}／${rows.length}** 個區間蓋到 μ（✕ 是沒蓋到的）。累計 ${hits}／${total} 個，${(100 * hits / total).toFixed(1)}%。每個樣本 ${props.n} 戶，μ ≈ ${m4Fmt(pop.mu)} 元。`);
    }
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-m4]');
      if (!b || !el.contains(b)) return;
      if (b.dataset.m4 === 'reset') { rng = m4Rng(77); hits = 0; total = 0; }
      draw();
    });
    draw();
  },
};

/* ---------- 模組 7 的互動元件 ---------- */

/* m7declutter：同一張折線圖，逐項套用改圖原則，看非資料元素怎麼減少
   props: { months: [1..12], series: [{ name, values }], focus, unit, yMin, yMax, yStep,
            titles: { before, after }, event: { at, label, y } } */
const M7D_FIXES = [
  ['grid', '去掉格線外框', '格線與外框拿掉後，線條本身變成畫面裡最深的東西。需要讀精確數字時，留淡淡的水平格線就好。'],
  ['markers', '去掉圓點', '每個月都已經是一個轉折點，圓點只是把同一件事再畫一次。'],
  ['legend', '圖例改直接標註', '名字寫在線的尾端，眼睛不用在圖例和線之間來回對顏色。'],
  ['focus', '其他線改灰', '灰色退到背景當比較基準，一個顏色只留給要說的那條線；再加一條「7 月改裝」的標記，讓讀者知道轉折從哪裡開始。'],
  ['title', '標題寫結論', '標題從「這是什麼圖」改成「這張圖要說什麼」，讀者先知道答案，再用圖確認。'],
];
const M7D_COLORS = ['var(--m1)', 'var(--m3)', 'var(--m5)', 'var(--m6)'];
Widgets.m7declutter = {
  render(props) {
    return `<div class="jw m7d">
      <div class="jw-head"><span class="label" style="--chip:var(--m7)">改圖</span><span class="grow">逐項套用，看同一張圖的變化</span></div>
      <div class="chip-row" role="group" aria-label="改圖原則">${M7D_FIXES.map(([key, label]) => `<button type="button" class="btn small nb-press" data-fix="${key}" aria-pressed="false">${esc(label)}</button>`).join('')}</div>
      <div class="jw-row">
        <button type="button" class="btn small primary nb-press" data-all="on">全部套用</button>
        <button type="button" class="btn small nb-press" data-all="off">全部還原</button>
      </div>
      <div class="m7d-fig"></div>
      <p class="tw-note m7d-note" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    const on = Object.fromEntries(M7D_FIXES.map(([key]) => [key, false]));
    let last = null;
    const W = 480;
    const X0 = 56;
    const X1 = 392;
    const Y0 = 96;
    const Y1 = 276;
    const n = props.months.length;
    const xAt = (i) => X0 + ((X1 - X0) * i) / (n - 1);
    const yAt = (v) => Y1 - ((Y1 - Y0) * (v - props.yMin)) / (props.yMax - props.yMin);
    const ticks = [];
    for (let v = props.yMin; v <= props.yMax; v += props.yStep) ticks.push(v);
    function chart() {
      const parts = [];
      let junk = 0;
      const junkList = [];
      if (!on.grid) {
        parts.push(`<rect x="${X0}" y="${Y0 - 8}" width="${X1 - X0}" height="${Y1 - Y0 + 8}" fill="none" class="stroke-ink" stroke-width="2"/>`);
        ticks.forEach((v) => parts.push(`<path d="M${X0} ${yAt(v)} H${X1}" class="m7d-grid" data-free-ends="格線"/>`));
        props.months.forEach((m, i) => parts.push(`<path d="M${xAt(i)} ${Y0 - 8} V${Y1}" class="m7d-grid" data-free-ends="格線"/>`));
        junk += ticks.length + n + 1;
        junkList.push(`格線 ${ticks.length + n} 條、外框 1 個`);
      } else {
        parts.push(`<path d="M${X0} ${Y1} H${X1}" class="stroke-ink" stroke-width="2" data-free-ends="x 軸"/>`);
      }
      ticks.forEach((v) => parts.push(`<text x="${X0 - 8}" y="${yAt(v) + 6}" text-anchor="end" font-size="18">${v}</text>`));
      props.months.forEach((m, i) => { if ([0, 3, 6, 9, n - 1].includes(i)) parts.push(`<text x="${xAt(i)}" y="${Y1 + 24}" text-anchor="middle" font-size="18">${m} 月</text>`); });
      if (on.focus && props.event) {
        const ex = xAt(props.event.at);
        parts.push(`<path d="M${ex} ${Y0 - 2} V${Y1}" class="m7d-event" data-free-ends="事件標記"/><text x="${ex + 6}" y="${yAt(props.event.y) + 6}" font-size="18" font-weight="700">${esc(props.event.label)}</text>`);
      }
      props.series.forEach((s, k) => {
        const isFocus = s.name === props.focus;
        const color = on.focus && !isFocus ? 'var(--ink-muted)' : M7D_COLORS[k % M7D_COLORS.length];
        const width = on.focus ? (isFocus ? 5 : 2.5) : 3.5;
        const pts = s.values.map((v, i) => `${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(' ');
        parts.push(`<polyline points="${pts}" fill="none" style="stroke:${color}" stroke-width="${width}" stroke-linejoin="round"/>`);
        if (!on.markers) s.values.forEach((v, i) => parts.push(`<circle cx="${xAt(i).toFixed(1)}" cy="${yAt(v).toFixed(1)}" r="4" style="fill:${color}"/>`));
        if (on.legend) {
          const lastY = yAt(s.values[s.values.length - 1]);
          parts.push(`<text x="${X1 + 8}" y="${lastY + 6}" font-size="18" font-weight="${isFocus ? 900 : 400}" style="fill:${on.focus && !isFocus ? 'var(--ink-muted)' : 'var(--ink)'}">${esc(s.name)}</text>`);
        }
      });
      if (!on.markers) { junk += props.series.length * n; junkList.push(`重複的圓點 ${props.series.length * n} 個`); }
      if (!on.legend) {
        props.series.forEach((s, k) => {
          const lx = X0 + k * 84;
          parts.push(`<rect x="${lx}" y="44" width="16" height="16" style="fill:${M7D_COLORS[k % M7D_COLORS.length]}" class="stroke-ink" stroke-width="1.5"/><text x="${lx + 22}" y="59" font-size="18">${esc(s.name)}</text>`);
        });
        junk += 1;
        junkList.push('圖例 1 組');
      }
      const title = on.title ? props.titles.after : props.titles.before;
      parts.push(`<text x="8" y="26" font-size="20" font-weight="900">${esc(title)}</text>`);
      const unitY = on.legend ? 54 : 82;
      parts.push(`<text x="8" y="${unitY}" font-size="18" class="m7d-unit">${esc(props.unit)}</text>`);
      const label = `折線圖：${title}。${props.series.map((s) => `${s.name}從 ${s.values[0]} 到 ${s.values[s.values.length - 1]}`).join('，')}。${on.focus ? `只有${props.focus}用顏色，其他是灰色。` : ''}`;
      return { svg: `<svg viewBox="0 0 ${W} 310" role="img" aria-label="${esc(label)}">${parts.join('')}</svg>`, junk, junkList };
    }
    function draw() {
      const { svg, junk, junkList } = chart();
      $('.m7d-fig', el).innerHTML = svg;
      const fix = M7D_FIXES.find(([key]) => key === last);
      const count = junk ? `畫面上的非資料元素還有：${junkList.join('、')}。` : '非資料元素已經清掉，剩下的每一筆墨水都在說資料或結論。';
      $('.m7d-note', el).innerHTML = `<span class="step">已套用 ${Object.values(on).filter(Boolean).length} / ${M7D_FIXES.length} 項</span>${fix ? `${esc(fix[2])} ` : ''}${count}`;
      $$('[data-fix]', el).forEach((b) => b.setAttribute('aria-pressed', String(on[b.dataset.fix])));
    }
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-fix], [data-all]');
      if (!b || !el.contains(b)) return;
      if (b.dataset.fix) { on[b.dataset.fix] = !on[b.dataset.fix]; last = on[b.dataset.fix] ? b.dataset.fix : null; }
      if (b.dataset.all) { M7D_FIXES.forEach(([key]) => { on[key] = b.dataset.all === 'on'; }); last = null; }
      draw();
    });
    draw();
  },
};

/* m7lazy：同一個查詢，pandas 每行立刻執行，Polars 先記成計畫、collect 時最佳化再執行
   props: { steps: [{ code, pandas: { text, rows }, polars: { plan: [{ label, kind }], text, rows } , note }] } */
Widgets.m7lazy = {
  render(props) {
    return `<div class="jw m7lz">
      <div class="jw-head"><span class="label" style="--chip:var(--m7)">逐步</span><span class="grow">${esc(props.title || '立刻執行 vs 先寫計畫')}</span></div>
      <pre class="m7lz-code" aria-live="polite"><code></code></pre>
      <div class="m7lz-cols">
        <section class="m7lz-col" aria-label="pandas 立刻執行">
          <span class="label" style="--chip:var(--m1)">pandas：立刻做</span>
          <ol class="m7lz-plan" data-side="pandas"></ol>
          <p class="m7lz-rows" data-rows="pandas"></p>
        </section>
        <section class="m7lz-col" aria-label="Polars 惰性求值">
          <span class="label" style="--chip:var(--m7)">Polars lazy：先寫計畫</span>
          <ol class="m7lz-plan" data-side="polars"></ol>
          <p class="m7lz-rows" data-rows="polars"></p>
        </section>
      </div>
      ${stepperControls('惰性求值播放控制')}
      <p class="tw-note" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    function planHtml(items) {
      return items.map((it) => `<li class="m7lz-node is-${it.kind}">${md(it.label)}</li>`).join('');
    }
    function draw(step, animate) {
      const s = props.steps[step];
      el.classList.toggle('m7lz-anim', !!animate);
      $('.m7lz-code code', el).textContent = s.code;
      $('[data-side="pandas"]', el).innerHTML = planHtml(s.pandas.plan);
      $('[data-side="polars"]', el).innerHTML = planHtml(s.polars.plan);
      $('[data-rows="pandas"]', el).innerHTML = md(s.pandas.rows);
      $('[data-rows="polars"]', el).innerHTML = md(s.polars.rows);
      $('.tw-note', el).innerHTML = `<span class="step">第 ${step + 1} / ${props.steps.length} 步</span>${md(s.note)}`;
    }
    makeStepper(el, props.steps.length, draw, { interval: 2600 });
  },
};

/* ==========================================================================
   模組 2、3 的互動元件（m2fence、m3split、m3merge、m3melt）
   ========================================================================== */

/* 共用：方向鍵切換步驟（焦點在元件自己的舞台上才處理） */
function m3ArrowKeys(el) {
  el.addEventListener('keydown', (e) => {
    if (!e.target.matches('[tabindex="0"]') || e.target.closest('.widget') !== el) return;
    const dir = { ArrowRight: 'next', ArrowLeft: 'prev' }[e.key];
    if (!dir) return;
    e.preventDefault();
    const btn = $(`[data-step="${dir}"]`, el);
    if (btn && !btn.disabled) btn.click();
  });
}
/* 共用：把 SVG 裡的 <g> 移到 (x, y)，並設定透明度 */
function m3Place(node, x, y, opacity = 1) {
  node.style.transform = `translate(${x}px, ${y}px)`;
  node.style.opacity = String(opacity);
}
/* 共用：步驟說明，標題保留 HTML、內文跑 md */
function m3NoteHtml(note) {
  const m = /^<span class="step">([\s\S]*?)<\/span>([\s\S]*)$/.exec(note);
  return m ? `<span class="step">${m[1]}</span>${md(m[2])}` : md(note);
}
/* 共用：和 pandas 一樣的線性內插分位數 */
function m2Quantile(sorted, p) {
  const pos = (sorted.length - 1) * p;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

/* ---------- m2fence：IQR 圍欄，拉 k 看哪些點被標成異常值 ---------- */
// props: { title, values: [數字], labels: [每個值的說明], unit, max, k }
const M2F_W = 520;
const M2F_X0 = 30;
const M2F_X1 = 500;
Widgets.m2fence = {
  render(props, id) {
    return `<div class="jw m2f">
      <div class="jw-head"><span class="label" style="--chip:var(--m2)">拉桿</span><span class="grow">${esc(props.title || '拉動 k，看圍欄怎麼移動')}</span></div>
      <div class="lv-row">
        <label for="${id}-k">圍欄倍數 k：<output data-out="k">${props.k || 1.5}</output></label>
        <input type="range" id="${id}-k" data-k min="0.5" max="3" step="0.5" value="${props.k || 1.5}">
        <div class="lv-ends"><span>0.5（很嚴，標很多）</span><span>3（很鬆，標很少）</span></div>
      </div>
      <div class="m2f-stage"></div>
      <p class="jw-note m2f-sum" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    const values = props.values;
    const sorted = [...values].sort((a, b) => a - b);
    const q1 = m2Quantile(sorted, 0.25);
    const q3 = m2Quantile(sorted, 0.75);
    const med = m2Quantile(sorted, 0.5);
    const iqr = q3 - q1;
    const max = props.max || 100;
    const sx = (v) => M2F_X0 + (Math.min(Math.max(v, 0), max) / max) * (M2F_X1 - M2F_X0);
    const unit = props.unit || '';
    function draw(k) {
      const low = q1 - k * iqr;
      const high = q3 + k * iqr;
      const flagged = values.map((v, i) => ({ v, i })).filter(({ v }) => v < low || v > high);
      const ticks = values.map((v) => {
        const out = v < low || v > high;
        return out
          ? `<path d="M${sx(v) - 8} 84 L${sx(v) + 8} 100 M${sx(v) + 8} 84 L${sx(v) - 8} 100" class="stroke-ink" stroke-width="4"/>`
          : `<path d="M${sx(v)} 80 V104" class="stroke-ink" stroke-width="2" data-free-ends="資料點刻度"/>`;
      }).join('');
      const marks = [0, 20, 40, 60, 80, 100].filter((m) => m <= max).map((m) => `<path d="M${sx(m)} 150 V158" class="stroke-ink" stroke-width="2" data-free-ends="刻度"/><text x="${sx(m)}" y="180" text-anchor="middle" font-size="22">${m}</text>`).join('');
      const fenceText = (v, anchorLeft) => {
        const x = sx(v);
        const anchor = x < 110 ? 'start' : x > 410 ? 'end' : 'middle';
        return `<text x="${x}" y="${anchorLeft ? 30 : 52}" text-anchor="${anchor}" font-size="22" font-weight="900">${anchorLeft ? '下界' : '上界'} ${v.toFixed(1)}</text>`;
      };
      $('.m2f-stage', el).innerHTML = `<svg viewBox="0 0 ${M2F_W} 190" role="img" aria-label="一條數線上的 ${values.length} 個資料點、四分位距的箱子與兩條圍欄；k 等於 ${k} 時下界 ${low.toFixed(1)}、上界 ${high.toFixed(1)}，有 ${flagged.length} 個點落在圍欄外，用叉號標示">
        <rect x="${sx(q1)}" y="112" width="${sx(q3) - sx(q1)}" height="26" style="fill:var(--m2)" class="stroke-ink" stroke-width="3"/>
        <path d="M${sx(med)} 112 V138" class="stroke-ink" stroke-width="4"/>
        <path d="M${sx(low)} 60 V146 M${sx(high)} 60 V146" class="stroke-ink m2f-fence" stroke-width="3" stroke-dasharray="6 5" data-free-ends="圍欄線"/>
        ${fenceText(low, true)}${fenceText(high, false)}
        ${ticks}
        <path d="M${M2F_X0} 150 H${M2F_X1}" class="stroke-ink" stroke-width="2" data-free-ends="數線"/>
        ${marks}
      </svg>`;
      $('[data-out="k"]', el).textContent = k;
      $('.m2f-sum', el).innerHTML = `Q1 = ${q1.toFixed(2)}、Q3 = ${q3.toFixed(2)}、IQR = ${iqr.toFixed(2)}。k = ${k} 時正常範圍是 ${low.toFixed(1)}～${high.toFixed(1)}${esc(unit)}，標出 ${flagged.length} 個：${flagged.length ? flagged.map(({ v, i }) => `${esc(props.labels[i])}（${v}）`).join('、') : '沒有'}。`;
    }
    $('[data-k]', el).addEventListener('input', (e) => draw(Number(e.target.value)));
    draw(Number(props.k || 1.5));
  },
};

/* ---------- m3split：groupby 的拆分—套用—合併，一步一步播放 ---------- */
// props: { rows: [{ key, val }], keyName, valName }
const M3S_ROW_H = 30;
const M3S_PITCH = 34;
const M3S_GAP = 18;
const M3S_TOP = 44;
const M3S_COLS = [8, 162, 316];
const M3S_W = 136;
const M3S_COLORS = ['m2', 'm4', 'm3', 'm5', 'm1'];
const M3S_FUNCS = {
  sum: { label: 'sum', calc: (vs) => vs.reduce((a, b) => a + b, 0), show: (vs) => `${vs.join(' + ')} = ${vs.reduce((a, b) => a + b, 0)}` },
  mean: { label: 'mean', calc: (vs) => Math.round((vs.reduce((a, b) => a + b, 0) / vs.length) * 10) / 10, show: (vs) => `(${vs.join(' + ')}) ÷ ${vs.length} = ${(vs.reduce((a, b) => a + b, 0) / vs.length).toFixed(1)}` },
  size: { label: 'size', calc: (vs) => vs.length, show: (vs) => `${vs.length} 列` },
  max: { label: 'max', calc: (vs) => Math.max(...vs), show: (vs) => `max(${vs.join(', ')}) = ${Math.max(...vs)}` },
};
function m3sCell(x, w, color, left, right) {
  const look = color ? `style="fill:var(--${color})" class="stroke-ink"` : 'class="fill-surface stroke-ink"';
  const ink = color ? ' class="on-color"' : '';
  return `<rect x="0" y="0" width="${w}" height="${M3S_ROW_H}" ${look} stroke-width="2"/>`
    + `<text x="10" y="21" font-size="19" font-weight="700"${ink}>${esc(left)}</text>`
    + `<text x="${w - 10}" y="21" font-size="19" text-anchor="end"${ink}>${esc(right)}</text>`;
}
Widgets.m3split = {
  render(props) {
    return `<div class="jw m3s">
      <div class="jw-head"><span class="label" style="--chip:var(--m3)">動畫</span><span class="grow">df.groupby('${esc(props.keyName)}')['${esc(props.valName)}'].<span data-fn-label>sum</span>()</span></div>
      <div class="chip-row" role="group" aria-label="彙總函式">
        ${Object.keys(M3S_FUNCS).map((f, i) => `<button type="button" class="btn small nb-press" data-fn="${f}" aria-pressed="${i === 0}">${f}</button>`).join('')}
      </div>
      <div class="m3-stage" tabindex="0" aria-label="拆分—套用—合併動畫；用左右方向鍵切換步驟"></div>
      ${stepperControls('groupby 動畫控制')}
      <p class="tw-note" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    const rows = props.rows;
    const keys = [...new Set(rows.map((r) => r.key))].sort();
    const color = (key) => M3S_COLORS[keys.indexOf(key) % M3S_COLORS.length];
    const members = keys.map((k) => rows.map((r, i) => ({ ...r, i })).filter((r) => r.key === k));
    // 拆分後每一列的位置：組內保留原本順序
    const groupTop = [];
    let y = M3S_TOP;
    members.forEach((list, g) => { groupTop[g] = y; y += list.length * M3S_PITCH + M3S_GAP; });
    const height = y + 4;
    const splitY = {};
    members.forEach((list, g) => list.forEach((r, j) => { splitY[r.i] = groupTop[g] + j * M3S_PITCH; }));
    let fn = 'sum';
    const stage = $('.m3-stage', el);
    stage.innerHTML = `<svg viewBox="0 0 460 ${height}" role="img" aria-label="groupby 動畫：左欄是原始表 ${rows.length} 列，中間是依 ${esc(props.keyName)} 拆開的 ${keys.length} 組，右欄是每組彙總後合併的結果">
      <text x="${M3S_COLS[0]}" y="26" font-size="19" font-weight="900">原始表</text>
      <text x="${M3S_COLS[1]}" y="26" font-size="19" font-weight="900" class="m3s-h1">拆分</text>
      <text x="${M3S_COLS[2]}" y="26" font-size="19" font-weight="900" class="m3s-h2">套用 → 合併</text>
      ${rows.map((r, i) => `<g class="m3-mv" data-row="${i}"></g>`).join('')}
      ${keys.map((k, g) => `<g class="m3-mv" data-agg="${g}"></g>`).join('')}
    </svg>`;
    const rowNodes = $$('[data-row]', stage);
    const aggNodes = $$('[data-agg]', stage);
    function paint(step) {
      rowNodes.forEach((node, i) => {
        node.innerHTML = m3sCell(0, M3S_W, step >= 1 ? color(rows[i].key) : '', rows[i].key, rows[i].val);
      });
      aggNodes.forEach((node, g) => {
        const vs = members[g].map((r) => r.val);
        node.innerHTML = m3sCell(0, M3S_W, color(keys[g]), keys[g], M3S_FUNCS[fn].calc(vs));
      });
    }
    let current = 0;
    function draw(step, animate) {
      current = step;
      el.classList.toggle('m3-still', !animate);
      paint(step);
      rowNodes.forEach((node, i) => {
        if (step <= 1) m3Place(node, M3S_COLS[0], M3S_TOP + i * M3S_PITCH);
        else m3Place(node, M3S_COLS[1], splitY[i], step >= 4 ? 0.35 : 1);
      });
      aggNodes.forEach((node, g) => {
        const mid = groupTop[g] + ((members[g].length - 1) * M3S_PITCH) / 2;
        if (step < 3) m3Place(node, M3S_COLS[1], mid, 0);
        else if (step === 3) m3Place(node, M3S_COLS[2], mid);
        else m3Place(node, M3S_COLS[2], M3S_TOP + g * M3S_PITCH);
      });
      const detail = members.map((list, g) => `${esc(keys[g])}：${M3S_FUNCS[fn].show(list.map((r) => r.val))}`).join('；');
      const notes = [
        `<span class="step">0／4　原始表</span>${rows.length} 列，${keys.length} 家門市的資料混在一起。`,
        `<span class="step">1／4　拆分：找出每一列屬於哪一組</span>依 \`${esc(props.keyName)}\` 的值替每一列上色。相同的值就是同一組。`,
        `<span class="step">2／4　拆分：同組的列聚在一起</span>變成 ${keys.length} 個小表。組內保留原本的先後順序；pandas 預設把組依鍵值排序。`,
        `<span class="step">3／4　套用：每一組各自算 ${fn}</span>${detail}。每一組彼此獨立，算的時候看不到別組。`,
        `<span class="step">4／4　合併：把每組的結果拼成一張表</span>${rows.length} 列變成 ${keys.length} 列；\`${esc(props.keyName)}\` 變成結果的索引。`,
      ];
      $('.tw-note', el).innerHTML = m3NoteHtml(notes[step]);
    }
    const stepper = makeStepper(el, 5, draw, { interval: 2200 });
    // 換彙總函式：停在「套用」之後，直接看新的結果
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-fn]');
      if (!b) return;
      fn = b.dataset.fn;
      $$('[data-fn]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      $('[data-fn-label]', el).textContent = fn;
      stepper.stop();
      stepper.go(Math.max(current, 3), false);
    });
    m3ArrowKeys(el);
  },
};

/* ---------- m3merge：merge 的配對，inner／left／outer 一列一列看 ---------- */
// props: { left: { name, cols, rows }, right: { name, cols, rows }, on }
const M3M_SQL = { inner: 'INNER JOIN', left: 'LEFT JOIN', outer: 'FULL OUTER JOIN' };
Widgets.m3merge = {
  render(props) {
    return `<div class="jw m3m">
      <div class="jw-head"><span class="label" style="--chip:var(--m3)">動畫</span><span class="grow">${esc(props.left.name)}.merge(${esc(props.right.name)}, on='${esc(props.on)}', how='<span data-how-label>inner</span>')</span></div>
      <div class="chip-row" role="group" aria-label="合併方式 how">
        ${Object.keys(M3M_SQL).map((h, i) => `<button type="button" class="btn small nb-press" data-how="${h}" aria-pressed="${i === 0}">how='${h}'</button>`).join('')}
      </div>
      <p class="jw-note m3m-sql"></p>
      <div class="m3m-box"></div>
    </div>`;
  },
  hydrate(el, props) {
    const { left, right, on } = props;
    const lk = left.cols.indexOf(on);
    const rk = right.cols.indexOf(on);
    const rightExtra = right.cols.filter((c) => c !== on);
    const outCols = [...left.cols, ...rightExtra, '_merge'];
    let how = 'inner';
    const table = (cols, rows, cls) => `<div class="m3m-tw"><table class="m3m-t">
      <thead><tr>${cols.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead>
      <tbody>${rows.map((r) => `<tr class="${r.cls || ''}">${r.cells.map((c) => `<td class="${c === 'NaN' ? 'is-nan' : ''}">${esc(String(c))}</td>`).join('')}</tr>`).join('')}</tbody>
    </table></div>`;
    /** 依 how 算出每一步：掃左表每一列，outer 再補右表沒配到的列並排序 */
    function plan() {
      const steps = [{ result: [], note: `<span class="step">開始</span>結果是空的。接下來一列一列拿 ${esc(left.name)} 的 \`${esc(on)}\` 去 ${esc(right.name)} 找相同的值。`, lNow: -1, rNow: [] }];
      const result = [];
      const used = new Set();
      left.rows.forEach((lr, i) => {
        const matches = right.rows.map((rr, j) => (rr[rk] === lr[lk] ? j : -1)).filter((j) => j >= 0);
        matches.forEach((j) => used.add(j));
        let note;
        if (matches.length) {
          matches.forEach((j) => result.push({ key: lr[lk], cells: [...lr, ...right.rows[j].filter((_, c) => c !== rk), 'both'], fresh: true }));
          note = `\`${esc(lr[lk])}\` 在右表找到 ${matches.length} 列，接成 ${matches.length} 列結果。`;
        } else if (how === 'inner') {
          note = `\`${esc(lr[lk])}\` 在右表找不到。inner 只留兩邊都有的鍵，這一列丟掉。`;
        } else {
          result.push({ key: lr[lk], cells: [...lr, ...rightExtra.map(() => 'NaN'), 'left_only'], fresh: true });
          note = `\`${esc(lr[lk])}\` 在右表找不到。${how} 保留左表每一列，右表的欄位補 NaN。`;
        }
        steps.push({ result: result.map((r) => ({ ...r })), note: `<span class="step">第 ${i + 1} 列</span>${note}`, lNow: i, rNow: matches });
        result.forEach((r) => { r.fresh = false; });
      });
      if (how === 'outer') {
        const rest = right.rows.map((rr, j) => ({ rr, j })).filter(({ j }) => !used.has(j));
        rest.forEach(({ rr }) => {
          const cells = left.cols.map((c, ci) => (ci === lk ? rr[rk] : 'NaN'));
          result.push({ key: rr[rk], cells: [...cells, ...rr.filter((_, c) => c !== rk), 'right_only'], fresh: true });
        });
        steps.push({ result: result.map((r) => ({ ...r })), note: `<span class="step">補右表</span>右表有 ${rest.length} 列從頭到尾沒被配到（${rest.map(({ rr }) => `\`${esc(rr[rk])}\``).join('、') || '無'}）。outer 也要保留它們，左表的欄位補 NaN。`, lNow: -1, rNow: rest.map(({ j }) => j) });
        result.forEach((r) => { r.fresh = false; });
        const sortedRows = [...result].sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
        const asFloat = (r) => ({ ...r, cells: r.cells.map((c, ci) => (ci < left.cols.length && ci !== lk && typeof c === 'number' ? c.toFixed(1) : c)) });
        steps.push({ result: sortedRows.map(asFloat), note: '<span class="step">排序</span>outer 最後依鍵值排序（官方文件：sort keys lexicographically）。數字欄出現 NaN，整欄從 int64 變成 float64，所以 1001 變成 1001.0。', lNow: -1, rNow: [], sorted: true });
      } else {
        const last = steps[steps.length - 1];
        steps.push({ result: last.result.map((r) => ({ ...r, fresh: false })), note: `<span class="step">完成</span>結果 ${last.result.length} 列。${how === 'inner' ? '順序跟著左表；沒配到的鍵兩邊都不出現。' : `左表每一列都在，順序跟著左表；配不到的列，右表的欄位（${rightExtra.map((c) => `\`${esc(c)}\``).join('、')}）是 NaN。`}`, lNow: -1, rNow: [] });
      }
      return steps;
    }
    let steps = plan();
    function draw(step, animate) {
      el.classList.toggle('m3-still', !animate);
      const s = steps[step];
      $('.m3m-stage', el).innerHTML = `<div class="m3m-src">
          <div><p class="m3m-cap">左表 ${esc(left.name)}</p>${table(left.cols, left.rows.map((r, i) => ({ cells: r, cls: i === s.lNow ? 'is-now' : '' })))}</div>
          <div><p class="m3m-cap">右表 ${esc(right.name)}</p>${table(right.cols, right.rows.map((r, j) => ({ cells: r, cls: s.rNow.includes(j) ? 'is-match' : '' })))}</div>
        </div>
        <p class="m3m-cap">結果（${s.result.length} 列）</p>
        ${table(outCols, s.result.map((r) => ({ cells: r.cells, cls: r.fresh ? 'is-new' : '' })))}`;
      $('.tw-note', el).innerHTML = m3NoteHtml(s.note);
    }
    let stepper = null;
    function build() {
      steps = plan();
      $('.m3m-sql', el).innerHTML = md(`SQL 的寫法：\`${M3M_SQL[how]}\`（見《資料庫與 SQL》2-2）。`);
      if (stepper) stepper.stop();
      // 每種 how 的步數不同：整組舞台與控制鈕重建
      const box = document.createElement('div');
      box.className = 'm3m-box';
      box.innerHTML = `<div class="m3m-stage" tabindex="0" aria-label="merge 配對動畫；用左右方向鍵切換步驟"></div>${stepperControls('merge 動畫控制')}<p class="tw-note" aria-live="polite"></p>`;
      $('.m3m-box', el).replaceWith(box);
      stepper = makeStepper(box, steps.length, draw, { interval: 2000 });
    }
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-how]');
      if (!b) return;
      how = b.dataset.how;
      $$('[data-how]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      $('[data-how-label]', el).textContent = how;
      build();
    });
    m3ArrowKeys(el);
    build();
  },
};

/* ---------- m3melt：寬格式 → 長格式（melt），格子一格一格搬 ---------- */
// props: { id: 'month', ids: ['2026-10', …], cols: ['台北', …], values: [[…], …], varName, valueName }
const M3W_H = 34;
const M3W_ROW = 30;
const M3W_WIDE_X = [10, 130, 220, 310];
const M3W_WIDE_W = [120, 90, 90, 90];
const M3W_LONG_X = [10, 130, 230];
const M3W_LONG_W = [120, 100, 100];
const M3W_WIDE_TOP = 40;
const M3W_LONG_TOP = 180;
function m3wCell(w, color, text, bold) {
  const look = color ? `style="fill:var(--${color})" class="stroke-ink"` : 'class="fill-surface stroke-ink"';
  return `<rect x="0" y="0" width="${w}" height="${M3W_ROW}" ${look} stroke-width="2"/><text x="${w / 2}" y="21" text-anchor="middle" font-size="19"${bold ? ' font-weight="900"' : ''}${color ? ' class="on-color"' : ''}>${esc(text)}</text>`;
}
Widgets.m3melt = {
  render(props) {
    return `<div class="jw m3w">
      <div class="jw-head"><span class="label" style="--chip:var(--m3)">動畫</span><span class="grow">wide.melt(id_vars='${esc(props.id)}', var_name='${esc(props.varName)}', value_name='${esc(props.valueName)}')</span></div>
      <div class="m3-stage" tabindex="0" aria-label="melt 動畫；用左右方向鍵切換步驟"></div>
      ${stepperControls('melt 動畫控制')}
      <p class="tw-note" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    const { ids, cols, values } = props;
    const colors = ['m2', 'm4', 'm3', 'm5'];
    const n = ids.length;
    const total = n * cols.length;
    const height = M3W_LONG_TOP + (total + 1) * M3W_H + 6;
    const stage = $('.m3-stage', el);
    // 固定的格子：寬表外框與表頭、長表表頭；會移動的：值、表頭複本、id 複本
    const wideHead = [props.id, ...cols].map((c, k) => `<g transform="translate(${M3W_WIDE_X[k]} ${M3W_WIDE_TOP})">${m3wCell(M3W_WIDE_W[k], k ? colors[k - 1] : '', c, true)}</g>`).join('');
    const wideIds = ids.map((m, r) => `<g transform="translate(${M3W_WIDE_X[0]} ${M3W_WIDE_TOP + (r + 1) * M3W_H})" class="m3w-id">${m3wCell(M3W_WIDE_W[0], '', m)}</g>`).join('');
    const wideSlots = cols.map((_, c) => ids.map((__, r) => `<rect x="${M3W_WIDE_X[c + 1]}" y="${M3W_WIDE_TOP + (r + 1) * M3W_H}" width="${M3W_WIDE_W[c + 1]}" height="${M3W_ROW}" class="fill-bg stroke-ink" stroke-width="1" stroke-dasharray="4 4"/>`).join('')).join('');
    const longHead = [props.id, props.varName, props.valueName].map((c, k) => `<g transform="translate(${M3W_LONG_X[k]} ${M3W_LONG_TOP})" class="m3w-lh">${m3wCell(M3W_LONG_W[k], '', c, true)}</g>`).join('');
    const movers = [];
    cols.forEach((c, ci) => ids.forEach((m, r) => {
      movers.push({ kind: 'id', ci, r, html: m3wCell(M3W_LONG_W[0], '', m) });
      movers.push({ kind: 'var', ci, r, html: m3wCell(M3W_LONG_W[1], colors[ci], c) });
      movers.push({ kind: 'val', ci, r, html: m3wCell(M3W_LONG_W[2], '', values[r][ci]) });
    }));
    stage.innerHTML = `<svg viewBox="0 0 410 ${height}" role="img" aria-label="melt 動畫：上方是寬格式，${n} 列 × ${cols.length} 個門市欄；下方是長格式，${total} 列，欄位是 ${esc(props.id)}、${esc(props.varName)}、${esc(props.valueName)}">
      <text x="10" y="28" font-size="19" font-weight="900">寬格式（${n} 列）</text>
      ${wideSlots}${wideHead}${wideIds}
      <text x="10" y="${M3W_LONG_TOP - 12}" font-size="19" font-weight="900" class="m3w-lt">長格式（${total} 列）</text>
      ${longHead}
      ${movers.map((m, i) => `<g class="m3-mv" data-mv="${i}">${m.html}</g>`).join('')}
    </svg>`;
    const nodes = $$('[data-mv]', stage);
    function draw(step, animate) {
      el.classList.toggle('m3-still', !animate);
      const moved = step - 1; // 已經搬完的欄數
      $$('.m3w-lh, .m3w-lt', stage).forEach((g) => { g.style.opacity = step >= 1 ? '1' : '0.25'; });
      $$('.m3w-id', stage).forEach((g) => g.classList.toggle('m3w-hl', step === 1));
      movers.forEach((m, i) => {
        const done = m.ci < moved;
        const longY = M3W_LONG_TOP + (m.ci * n + m.r + 1) * M3W_H;
        const wideY = M3W_WIDE_TOP + (m.r + 1) * M3W_H;
        if (m.kind === 'val') m3Place(nodes[i], done ? M3W_LONG_X[2] : M3W_WIDE_X[m.ci + 1] - (M3W_LONG_W[2] - M3W_WIDE_W[m.ci + 1]) / 2, done ? longY : wideY);
        if (m.kind === 'id') m3Place(nodes[i], done ? M3W_LONG_X[0] : M3W_WIDE_X[0], done ? longY : wideY, done ? 1 : 0);
        if (m.kind === 'var') m3Place(nodes[i], done ? M3W_LONG_X[1] : M3W_WIDE_X[m.ci + 1] - (M3W_LONG_W[1] - M3W_WIDE_W[m.ci + 1]) / 2, done ? longY : M3W_WIDE_TOP, done ? 1 : 0);
      });
      const last = cols.length + 1;
      let note;
      if (step === 0) note = `<span class="step">0／${last}　寬格式</span>每個門市一欄，一列是一個月。人看起來很方便：橫著比門市、直著比月份。`;
      else if (step === 1) note = `<span class="step">1／${last}　id_vars：留下來當識別的欄</span>\`${esc(props.id)}\` 不搬，它會在每一列重複出現。其他欄都會被「溶化」成兩欄：欄名放進 \`${esc(props.varName)}\`，格子裡的值放進 \`${esc(props.valueName)}\`。`;
      else {
        const c = cols[step - 2];
        note = `<span class="step">${step}／${last}　搬「${esc(c)}」這一欄</span>${n} 個值往下搬；欄名「${esc(c)}」複製 ${n} 次放進 \`${esc(props.varName)}\`，\`${esc(props.id)}\` 也跟著複製。${step === last ? `完成：${n} 列 × ${cols.length} 欄的值，變成 ${total} 列。用 \`pivot\` 可以原樣變回去。` : ''}`;
      }
      $('.tw-note', el).innerHTML = m3NoteHtml(note);
    }
    makeStepper(el, cols.length + 2, draw, { interval: 2000 });
    m3ArrowKeys(el);
  },
};
