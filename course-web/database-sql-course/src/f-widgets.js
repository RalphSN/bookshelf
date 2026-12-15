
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


/* ---------- sqlrun：在瀏覽器裡用 SQLite（sql.js）執行查詢 ---------- */
// props: { title?, setup: 建表與資料的 SQL, query: 預設查詢, note?, rows?: textarea 行數 }
const SQLJS_VERSION = '1.13.0';
const SQLJS_BASE = `https://cdn.jsdelivr.net/npm/sql.js@${SQLJS_VERSION}/dist/`;
let sqlJsPromise = null;
function loadSqlJs() {
  if (sqlJsPromise) return sqlJsPromise;
  sqlJsPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `${SQLJS_BASE}sql-wasm.js`;
    script.onload = () => window.initSqlJs({ locateFile: (f) => SQLJS_BASE + f }).then(resolve, reject);
    script.onerror = () => reject(new Error('sql.js 載入失敗'));
    document.head.appendChild(script);
  }).catch((e) => { sqlJsPromise = null; throw e; });
  return sqlJsPromise;
}
function sqlResultHtml(results) {
  if (!results.length) return '<p class="jw-note">執行成功，沒有回傳資料列。</p>';
  return results.map((r) => `<div class="table-wrap"><table><thead><tr>${r.columns.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${
    r.values.map((row) => `<tr>${row.map((v) => `<td>${v === null ? '<span class="sql-null">NULL</span>' : esc(String(v))}</td>`).join('')}</tr>`).join('')
  }</tbody></table></div><p class="jw-note">${r.values.length} 列</p>`).join('');
}
Widgets.sqlrun = {
  render(props, id) {
    const lines = String(props.query).split('\n').length;
    return `<div class="jw sqlrun">
      <div class="jw-head"><span class="label" style="--chip:var(--m2)">SQL</span><span class="grow">${esc(props.title || '執行看看（可以修改查詢）')}</span></div>
      ${props.setup ? `<details class="reveal"><summary>這個範例的資料表</summary><pre class="sql-setup"><code>${esc(props.setup)}</code></pre></details>` : ''}
      <label class="visually-hidden" for="${id}-q">SQL 查詢（可以修改）</label>
      <textarea class="run-code" id="${id}-q" spellcheck="false" rows="${props.rows || Math.min(Math.max(lines, 3), 14)}">${esc(props.query)}</textarea>
      <div class="jw-row">
        <button type="button" class="btn small primary nb-press" data-run>▶ 執行</button>
        <button type="button" class="btn small nb-press" data-reset>還原查詢</button>
      </div>
      <div class="sql-out" aria-live="polite"><p class="jw-note">按「執行」看結果。</p></div>
      ${props.note ? `<p class="jw-note">${md(props.note)}</p>` : ''}
    </div>`;
  },
  hydrate(el, props) {
    const box = $('textarea', el);
    const out = $('.sql-out', el);
    async function run() {
      out.innerHTML = '<p class="jw-note">載入 SQLite 中…</p>';
      try {
        const SQL = await loadSqlJs();
        const db = new SQL.Database();
        try {
          if (props.setup) db.run(props.setup);
          out.innerHTML = sqlResultHtml(db.exec(box.value));
        } finally { db.close(); }
      } catch (e) {
        out.innerHTML = /載入失敗/.test(e.message)
          ? '<p class="jw-note">連不到 CDN，無法在頁面裡執行。可以把查詢貼到本機的 sqlite3 執行（見 0-3）。</p>'
          : `<p class="jw-note"><strong>錯誤：</strong>${esc(e.message)}</p>`;
      }
    }
    $('[data-run]', el).addEventListener('click', run);
    $('[data-reset]', el).addEventListener('click', () => { box.value = props.query; out.innerHTML = '<p class="jw-note">按「執行」看結果。</p>'; });
    box.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); run(); } });
  },
};

/* ---------- m3tx：轉帳交易的逐步動畫（COMMIT、ROLLBACK、沒有交易） ---------- */
// props: { amount? }；三種情境都是 5 步，切換情境時回到第 0 步
const M3TX_NAMES = ['阿明', '小華'];
const M3TX_START = { 阿明: 1000, 小華: 200 };
function m3txScenarios(amount) {
  const start = M3TX_START;
  const debited = { 阿明: start.阿明 - amount, 小華: start.小華 };
  const moved = { 阿明: start.阿明 - amount, 小華: start.小華 + amount };
  const upd1 = `UPDATE accounts SET balance = balance - ${amount} WHERE name = '阿明';`;
  const upd2 = `UPDATE accounts SET balance = balance + ${amount} WHERE name = '小華';`;
  return {
    commit: { label: '成功：COMMIT', lines: ['BEGIN;', upd1, upd2, 'COMMIT;'], steps: [
      { line: -1, disk: start, tx: null, note: `起點：阿明 ${start.阿明}、小華 ${start.小華}，合計 ${start.阿明 + start.小華} 元。要從阿明轉 ${amount} 元給小華。` },
      { line: 0, disk: start, tx: start, flash: ['tx'], note: 'BEGIN 開始交易。之後的修改先記在交易裡，別的連線還看不到。' },
      { line: 1, disk: start, tx: debited, flash: ['tx.阿明'], note: `扣掉阿明 ${amount} 元。交易裡的阿明變成 ${debited.阿明}，資料庫檔案裡仍是 ${start.阿明}。` },
      { line: 2, disk: start, tx: moved, flash: ['tx.小華'], note: `小華加 ${amount} 元。兩句都做完了，但還沒有任何人看得到。` },
      { line: 3, disk: moved, tx: null, flash: ['disk.阿明', 'disk.小華'], ok: true, note: `COMMIT：兩筆修改一起寫進檔案。合計仍是 ${moved.阿明 + moved.小華} 元。` },
    ] },
    rollback: { label: '中途失敗：ROLLBACK', lines: ['BEGIN;', upd1, `${upd2}`, 'ROLLBACK;'], fail: 2, steps: [
      { line: -1, disk: start, tx: null, note: `起點：阿明 ${start.阿明}、小華 ${start.小華}，合計 ${start.阿明 + start.小華} 元。` },
      { line: 0, disk: start, tx: start, flash: ['tx'], note: 'BEGIN 開始交易。' },
      { line: 1, disk: start, tx: debited, flash: ['tx.阿明'], note: `扣掉阿明 ${amount} 元，只記在交易裡。` },
      { line: 2, disk: start, tx: debited, err: true, note: '第二句失敗了（例如程式丟出例外、網路斷線）。交易裡只有「扣款」，沒有「入帳」。' },
      { line: 3, disk: start, tx: null, flash: ['disk.阿明', 'disk.小華'], ok: true, note: `ROLLBACK：交易裡的修改全部丟掉，檔案回到阿明 ${start.阿明}、小華 ${start.小華}。錢沒有不見，修好問題再轉一次就好。` },
    ] },
    none: { label: '沒有交易：錢不見', lines: [upd1, `${upd2}`], fail: 1, steps: [
      { line: -1, disk: start, tx: null, note: `起點：阿明 ${start.阿明}、小華 ${start.小華}，合計 ${start.阿明 + start.小華} 元。這次沒有寫 BEGIN。` },
      { line: 0, disk: debited, tx: null, flash: ['disk.阿明'], note: '沒有 BEGIN 時，每一句自己就是一個交易，做完立刻寫進檔案（自動提交）。阿明的錢已經扣了。' },
      { line: 1, disk: debited, tx: null, err: true, note: '第二句失敗。第一句已經提交，收不回來。' },
      { line: 1, disk: debited, tx: null, err: true, note: '程式重開，看到的就是檔案裡的狀態：阿明少了錢，小華沒有多。' },
      { line: -1, disk: debited, tx: null, bad: true, flash: ['total'], note: `對帳：合計只剩 ${debited.阿明 + debited.小華} 元，${amount} 元憑空消失。只能人工查紀錄補回來。` },
    ] },
  };
}
function m3txTable(balances, flash, prefix) {
  if (!balances) return '<p class="m3tx-empty">（沒有進行中的交易）</p>';
  return `<table class="m3tx-tbl"><thead><tr><th scope="col">name</th><th scope="col">balance</th></tr></thead><tbody>${M3TX_NAMES.map((n) => {
    const hot = flash.includes(`${prefix}.${n}`) || flash.includes(prefix);
    return `<tr><th scope="row">${esc(n)}</th><td><span class="m3tx-val${hot ? ' is-hot' : ''}">${balances[n]}</span></td></tr>`;
  }).join('')}</tbody></table>`;
}
Widgets.m3tx = {
  render(props) {
    const sc = m3txScenarios(props.amount || 500);
    return `<div class="jw m3tx">
      <div class="jw-head"><span class="label" style="--chip:var(--m3)">動畫</span><span class="grow">${esc(props.title || '轉帳：一起成功或一起失敗')}</span></div>
      <div class="chip-row" role="group" aria-label="選情境">${Object.entries(sc).map(([k, s], i) => `<button type="button" class="btn small nb-press" data-sc="${k}" aria-pressed="${i === 0}">${esc(s.label)}</button>`).join('')}</div>
      <ol class="m3tx-sql" aria-label="這個情境執行的 SQL"></ol>
      <div class="m3tx-grid">
        <div class="m3tx-card"><span class="label" style="--chip:var(--m2)">資料庫檔案（別人看得到）</span><div data-panel="disk"></div><p class="m3tx-total"></p></div>
        <div class="m3tx-card is-tx"><span class="label" style="--chip:var(--m6)">交易暫存（只有自己看得到）</span><div data-panel="tx"></div></div>
      </div>
      <p class="m3tx-note" aria-live="polite"></p>
      ${stepperControls('轉帳動畫控制')}
      <p class="jw-note m3tx-pos"></p>
    </div>`;
  },
  hydrate(el, props) {
    const amount = props.amount || 500;
    const all = m3txScenarios(amount);
    let key = 'commit';
    function draw(i, animate) {
      const sc = all[key];
      const s = sc.steps[i];
      const flash = animate ? (s.flash || []) : [];
      $('.m3tx-sql', el).innerHTML = sc.lines.map((line, n) => {
        const state = n === s.line ? (s.err && n === sc.fail ? ' is-err' : ' is-now') : (n < s.line || (s.line === -1 && i > 0) ? ' is-done' : '');
        return `<li class="m3tx-line${state}"><code>${esc(line)}</code></li>`;
      }).join('');
      $('[data-panel="disk"]', el).innerHTML = m3txTable(s.disk, flash, 'disk');
      $('[data-panel="tx"]', el).innerHTML = m3txTable(s.tx, flash, 'tx');
      const total = s.disk.阿明 + s.disk.小華;
      const ok = total === M3TX_START.阿明 + M3TX_START.小華;
      $('.m3tx-total', el).innerHTML = `<span class="${flash.includes('total') ? 'm3tx-val is-hot' : ''}">合計 ${total} 元 ${ok ? '✓ 帳平' : '✗ 帳不平'}</span>`;
      $('.m3tx-note', el).textContent = s.note;
      $('.m3tx-pos', el).textContent = `第 ${i + 1} / ${sc.steps.length} 步；方向鍵也可以切換`;
    }
    const stepper = makeStepper(el, 5, draw);
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-sc]');
      if (!b) return;
      key = b.dataset.sc;
      $$('[data-sc]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      stepper.stop();
      stepper.go(0, false);
    });
  },
};

/* ---------- m4mig：migration 檔案、Git 與兩台資料庫的版本，逐步看 ---------- */
const M4MIG_FILES = ['001_init.sql', '002_add_phone.sql', '003_create_orders.sql'];
const M4MIG_STEPS = [
  { repo: ['committed'], dev: 1, prodFiles: 1, prod: 1, note: '起點：儲存庫裡只有 001，開發機與正式機的 user_version 都是 1。' },
  { repo: ['committed', 'local'], dev: 2, prodFiles: 1, prod: 1, hot: 'dev', note: '寫好 002_add_phone.sql，在開發機跑 migrate：只套用比 1 新的檔案，開發機變成 2。檔案還沒 commit。' },
  { repo: ['committed', 'committed'], dev: 2, prodFiles: 1, prod: 1, hot: 'repo', note: 'git commit：002 和用到 phone 欄位的程式碼放在同一個 commit，之後誰拉下來都拿到一致的一組。' },
  { repo: ['committed', 'committed', 'committed'], dev: 3, prodFiles: 1, prod: 1, hot: 'dev', note: '再寫 003、在開發機套用、commit。正式機還停在 1，完全沒受影響。' },
  { repo: ['committed', 'committed', 'committed'], dev: 3, prodFiles: 3, prod: 1, hot: 'prod', backup: true, note: '部署：新程式碼（含 002、003）送到正式機。先備份 prod.db，再做任何 schema 變更。' },
  { repo: ['committed', 'committed', 'committed'], dev: 3, prodFiles: 3, prod: 2, hot: 'prod', backup: true, note: '正式機跑 migrate：user_version 是 1，所以從 002 開始，在交易裡套用，成功後版本變 2。' },
  { repo: ['committed', 'committed', 'committed'], dev: 3, prodFiles: 3, prod: 3, hot: 'prod', backup: true, note: '套用 003，版本變 3，和開發機一致；這時才啟動新版程式。' },
];
const M4MIG_REPO_LABEL = { committed: '已 commit', local: '未 commit' };
function m4migDbList(fileCount, version) {
  return M4MIG_FILES.slice(0, fileCount).map((f, i) => {
    const done = i + 1 <= version;
    return `<li class="${done ? 'is-done' : 'is-todo'}"><code>${f}</code><span class="m4mig-chip">${done ? '✓ 已套用' : '… 待套用'}</span></li>`;
  }).join('');
}
Widgets.m4mig = {
  render(props) {
    return `<div class="jw m4mig">
      <div class="jw-head"><span class="label" style="--chip:var(--m4)">動畫</span><span class="grow">${esc(props.title || 'migration 從開發機走到正式機')}</span></div>
      <div class="m4mig-grid">
        <div class="m4mig-col" data-col="repo"><span class="label" style="--chip:var(--m1)">Git 儲存庫 migrations/</span><ul></ul></div>
        <div class="m4mig-col" data-col="dev"><span class="label" style="--chip:var(--m3)">開發機 dev.db</span><p class="m4mig-ver"></p><ul></ul></div>
        <div class="m4mig-col" data-col="prod"><span class="label" style="--chip:var(--m7)">正式機 prod.db</span><p class="m4mig-ver"></p><ul></ul></div>
      </div>
      <p class="m3tx-note m4mig-note" aria-live="polite"></p>
      ${stepperControls('migration 動畫控制')}
      <p class="jw-note m4mig-pos"></p>
    </div>`;
  },
  hydrate(el) {
    function draw(i, animate) {
      const s = M4MIG_STEPS[i];
      const col = (name) => $(`[data-col="${name}"]`, el);
      $('ul', col('repo')).innerHTML = s.repo.map((st, n) => `<li class="${st === 'local' ? 'is-todo' : 'is-done'}"><code>${M4MIG_FILES[n]}</code><span class="m4mig-chip">${M4MIG_REPO_LABEL[st]}</span></li>`).join('');
      $('.m4mig-ver', col('dev')).textContent = `user_version = ${s.dev}`;
      $('ul', col('dev')).innerHTML = m4migDbList(s.repo.length, s.dev);
      $('.m4mig-ver', col('prod')).textContent = `user_version = ${s.prod}${s.backup ? '（已備份）' : ''}`;
      $('ul', col('prod')).innerHTML = m4migDbList(s.prodFiles, s.prod);
      ['repo', 'dev', 'prod'].forEach((n) => col(n).classList.toggle('is-hot', Boolean(animate) && s.hot === n));
      $('.m4mig-note', el).textContent = s.note;
      $('.m4mig-pos', el).textContent = `第 ${i + 1} / ${M4MIG_STEPS.length} 步；方向鍵也可以切換`;
    }
    makeStepper(el, M4MIG_STEPS.length, draw);
  },
};

/* ---------- m0race：兩個人同時改同一份檔案，逐步看值怎麼變（0-1） ---------- */
// props: { title, cols: [{ key, label }], steps: [{ vals: { key: 值 }, hot: [key], note }] }
Widgets.m0race = {
  render(props) {
    return `<div class="jw m0race">
      <div class="jw-head"><span class="label" style="--chip:var(--m0)">逐步</span><span class="grow">${esc(props.title || '逐步看資料怎麼變')}</span></div>
      <div class="m0race-cols">${props.cols.map((c) => `<div class="m0race-col" data-col="${esc(c.key)}"><span class="m0race-lbl">${esc(c.label)}</span><strong class="m0race-val"></strong></div>`).join('')}</div>
      ${stepperControls('逐步播放控制')}
      <p class="tw-note" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    const note = $('.tw-note', el);
    function draw(step, animate) {
      const s = props.steps[step];
      props.cols.forEach((c) => {
        const col = $(`[data-col="${c.key}"]`, el);
        const isHot = (s.hot || []).includes(c.key);
        col.classList.toggle('is-hot', isHot);
        const val = $('.m0race-val', col);
        const text = s.vals[c.key] == null ? '—' : String(s.vals[c.key]);
        if (val.textContent === text) return;
        val.textContent = text;
        if (!animate || !isHot) return;
        val.classList.toggle('pop', false);
        void val.offsetWidth;
        val.classList.toggle('pop', true);
      });
      note.innerHTML = `<span class="step">第 ${step + 1} 步 / 共 ${props.steps.length} 步</span>${md(s.note || '')}`;
    }
    makeStepper(el, props.steps.length, draw, { interval: 2600 });
  },
};

/* ---------- m1group：GROUP BY 把列一筆筆放進桶子，再彙總、再用 HAVING 篩桶（1-2） ---------- */
// props: { title, rows: [{ id, key, value }], keys: [桶名], having: { min, text } }
Widgets.m1group = {
  render(props) {
    return `<div class="jw m1group">
      <div class="jw-head"><span class="label" style="--chip:var(--m1)">逐步</span><span class="grow">${esc(props.title || 'GROUP BY 怎麼分桶')}</span></div>
      <div class="m1g-grid">
        <div class="m1g-src"><span class="m1g-h">還沒分組的列</span><ul class="m1g-list" data-src></ul></div>
        <div class="m1g-buckets">${props.keys.map((k) => `<div class="m1g-bucket" data-key="${esc(k)}"><span class="m1g-h">${esc(k)}</span><ul class="m1g-list"></ul><p class="m1g-agg"></p></div>`).join('')}</div>
      </div>
      ${stepperControls('分組動畫控制')}
      <p class="tw-note" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    const note = $('.tw-note', el);
    const rows = props.rows;
    const total = rows.length + 4;
    const chip = (r, isNew) => `<li class="${isNew ? 'is-new' : ''}">#${esc(String(r.id))}・${esc(String(r.value))}</li>`;
    const sum = Object.fromEntries(props.keys.map((k) => [k, rows.filter((r) => r.key === k).reduce((a, r) => a + r.value, 0)]));
    const cnt = Object.fromEntries(props.keys.map((k) => [k, rows.filter((r) => r.key === k).length]));
    function stepText(step) {
      if (step === 0) return 'FROM 拿到所有列，還沒分組。按「下一步」把第一列放進它的桶子。';
      if (step <= rows.length) {
        const r = rows[step - 1];
        return `第 ${r.id} 列的分組欄位是「${r.key}」，放進「${r.key}」桶。每一列只會進一個桶。`;
      }
      if (step === rows.length + 1) return `分完了。彙總函式在**每個桶裡**各算一次：${props.keys.map((k) => `${k} ${sum[k]}`).join('、')}。`;
      if (step === rows.length + 2) return `\`${props.having.text}\`：HAVING 看的是整桶的彙總值，沒超過門檻的桶整桶拿掉（標「刪除」）。`;
      return '剩下的每個桶變成結果裡的一列。原本的列不見了，只留下分組欄位和彙總值。';
    }
    function draw(step, animate) {
      const placed = Math.min(step, rows.length);
      $('[data-src]', el).innerHTML = rows.slice(placed).map((r) => `<li>#${esc(String(r.id))}・${esc(r.key)}・${esc(String(r.value))}</li>`).join('');
      props.keys.forEach((k) => {
        const b = $(`[data-key="${k}"]`, el);
        $('.m1g-list', b).innerHTML = rows.slice(0, placed).filter((r) => r.key === k)
          .map((r) => chip(r, animate && step <= rows.length && r === rows[placed - 1])).join('');
        $('.m1g-agg', b).textContent = step > rows.length ? `COUNT = ${cnt[k]}・SUM = ${sum[k]}` : '';
        const isOut = step > rows.length + 1 && sum[k] <= props.having.min;
        b.classList.toggle('is-out', isOut);
        b.classList.toggle('is-in', step > rows.length + 1 && !isOut);
      });
      note.innerHTML = `<span class="step">第 ${step + 1} 步 / 共 ${total} 步</span>${md(stepText(step))}`;
    }
    makeStepper(el, total, draw, { interval: 1500 });
  },
};

/* ---------- m1tvl：每一列的條件算出 TRUE、FALSE 還是 UNKNOWN（1-3） ---------- */
// props: { title, col, rows: [{ name, v }], conds: [{ sql, test: (v) => true|false|null, note }] }
const TVL_TEXT = { true: 'TRUE', false: 'FALSE', null: 'UNKNOWN' };
Widgets.m1tvl = {
  render(props) {
    return `<div class="jw m1tvl">
      <div class="jw-head"><span class="label" style="--chip:var(--m1)">切換</span><span class="grow">${esc(props.title || '選一個 WHERE 條件')}</span></div>
      <div class="chip-row" role="group" aria-label="WHERE 條件">${props.conds.map((c, i) => `<button type="button" class="btn small nb-press" data-cond="${i}" aria-pressed="${i === 0}">${esc(c.sql)}</button>`).join('')}</div>
      <div class="table-wrap"><table><thead><tr><th scope="col">name</th><th scope="col">${esc(props.col)}</th><th scope="col">結果</th></tr></thead><tbody></tbody></table></div>
      <p class="jw-note" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    function show(i) {
      const c = props.conds[i];
      $('tbody', el).innerHTML = props.rows.map((r) => {
        const res = c.test(r.v);
        const key = res === null ? 'null' : String(res);
        return `<tr class="tvl-${key}"><th scope="row">${esc(r.name)}</th><td>${r.v === null ? '<span class="sql-null">NULL</span>' : esc(String(r.v))}</td><td><span class="tvl-tag">${TVL_TEXT[key]}</span> <span class="tvl-keep">${res === true ? '留下' : '丟掉'}</span></td></tr>`;
      }).join('');
      const kept = props.rows.filter((r) => c.test(r.v) === true).length;
      $('.jw-note', el).innerHTML = `留下 ${kept} 列，共 ${props.rows.length} 列。${md(c.note || '')}`;
      $$('[data-cond]', el).forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.cond) === i)));
    }
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-cond]'); if (b) show(Number(b.dataset.cond)); });
    show(0);
  },
};

/* ---------- m2join：JOIN 逐列配對動畫（模組 2-2） ---------- */
// props: { left: { name, alias, cols, key, rows }, right: { name, alias, cols, key, rows },
//          pick: [[side 'l'|'r', 欄位索引, 結果欄名]], mode?: 'inner'|'left' }
const M2JOIN_MODES = { inner: 'INNER JOIN', left: 'LEFT JOIN' };
const M2JOIN_MS = 1100;
function m2jCell(v) { return v === null ? '<span class="sql-null">NULL</span>' : esc(String(v)); }
function m2jResultRow(props, li, ri) {
  return props.pick.map(([side, col]) => {
    if (side === 'l') return props.left.rows[li][col];
    return ri === null ? null : props.right.rows[ri][col];
  });
}
/* 依模式展開每一步：比較一對列、補 NULL、結束 */
function m2jBuildSteps(props, mode) {
  const { left, right } = props;
  const L = left.alias || left.name;
  const R = right.alias || right.name;
  const steps = [{ l: null, r: null, kind: 'start', result: [], note: `外層迴圈走 ${left.name}，每一列都拿去和 ${right.name} 的每一列比對 \`${R}.${right.cols[right.key]} = ${L}.${left.cols[left.key]}\`。` }];
  const result = [];
  left.rows.forEach((lrow, li) => {
    let matched = 0;
    right.rows.forEach((rrow, ri) => {
      const lv = lrow[left.key];
      const rv = rrow[right.key];
      const hit = lv === rv;
      if (hit) { matched += 1; result.push(m2jResultRow(props, li, ri)); }
      steps.push({ l: li, r: ri, kind: hit ? 'hit' : 'miss', result: result.slice(), fresh: hit,
        note: hit ? `${R}.${right.cols[right.key]} = ${rv}，${L}.${left.cols[left.key]} = ${lv}：**相等**，接成一列放進結果。`
          : `${R}.${right.cols[right.key]} = ${rv}，${L}.${left.cols[left.key]} = ${lv}：不相等，跳過。` });
    });
    if (matched) return;
    if (mode === 'left') {
      result.push(m2jResultRow(props, li, null));
      steps.push({ l: li, r: null, kind: 'null', result: result.slice(), fresh: true, note: `「${lrow[1]}」比完一輪都沒配到。LEFT JOIN 仍然保留左表這一列，右表的欄位**補 NULL**。` });
    } else {
      steps.push({ l: li, r: null, kind: 'drop', result: result.slice(), fresh: false, note: `「${lrow[1]}」比完一輪都沒配到。INNER JOIN 只留配對成功的列，這一列**不會出現**在結果裡。` });
    }
  });
  steps.push({ l: null, r: null, kind: 'end', result: result.slice(), note: `完成：比對了 ${left.rows.length} × ${right.rows.length} = ${left.rows.length * right.rows.length} 次，結果 ${result.length} 列。${mode === 'left' ? '左表每一列至少出現一次。' : '沒配到的左表列消失了。'}` });
  return steps;
}
function m2jTable(t, cls) {
  return `<div class="m2j-t ${cls}"><div class="m2j-cap mono">${esc(t.name)}${t.alias ? ` AS ${esc(t.alias)}` : ''}</div>
    <table><thead><tr><th scope="col" class="m2j-mark"><span class="visually-hidden">狀態</span></th>${t.cols.map((c, i) => `<th scope="col"${i === t.key ? ' class="m2j-key"' : ''}>${esc(c)}</th>`).join('')}</tr></thead>
    <tbody>${t.rows.map((r) => `<tr><td class="m2j-mark"></td>${r.map((v, i) => `<td${i === t.key ? ' class="m2j-key"' : ''}>${m2jCell(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
Widgets.m2join = {
  render(props) {
    const mode = props.mode || 'inner';
    return `<div class="jw m2j">
      <div class="jw-head"><span class="label" style="--chip:var(--m2)">動畫</span><span class="grow">${esc(props.title || 'JOIN 怎麼一列一列配對')}</span></div>
      <div class="jw-row" role="group" aria-label="JOIN 種類">${Object.entries(M2JOIN_MODES).map(([k, v]) => `<button type="button" class="btn small nb-press" data-mode="${k}" aria-pressed="${k === mode}">${v}</button>`).join('')}</div>
      <pre class="m2j-sql mono"></pre>
      <div class="m2j-tables">${m2jTable(props.left, 'is-left')}${m2jTable(props.right, 'is-right')}</div>
      <div class="m2j-t is-result"><div class="m2j-cap">結果</div>
        <table><thead><tr>${props.pick.map(([, , label]) => `<th scope="col">${esc(label)}</th>`).join('')}</tr></thead><tbody></tbody></table></div>
      <div class="m2j-ctl">${stepperControls('JOIN 動畫控制')}</div>
      <p class="tw-note" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    let mode = props.mode || 'inner';
    const leftRows = $$('.is-left tbody tr', el);
    const rightRows = $$('.is-right tbody tr', el);
    const out = $('.is-result tbody', el);
    const note = $('.tw-note', el);
    const L = props.left.alias || props.left.name;
    const R = props.right.alias || props.right.name;
    let steps = [];
    function sqlText() {
      const cols = props.pick.map(([side, col, label]) => {
        const t = side === 'l' ? props.left : props.right;
        const name = `${side === 'l' ? L : R}.${t.cols[col]}`;
        return t.cols[col] === label ? name : `${name} AS ${label}`;
      }).join(', ');
      return `SELECT ${cols}\nFROM ${props.left.name} AS ${L}\n${M2JOIN_MODES[mode]} ${props.right.name} AS ${R}\n  ON ${R}.${props.right.cols[props.right.key]} = ${L}.${props.left.cols[props.left.key]};`;
    }
    function draw(i, animate) {
      const s = steps[i];
      leftRows.forEach((tr, k) => {
        const cur = s.l === k;
        tr.className = cur ? `is-cur${s.kind === 'drop' ? ' is-drop' : ''}` : '';
        tr.firstElementChild.textContent = cur ? '→' : '';
      });
      rightRows.forEach((tr, k) => {
        const cur = s.r === k;
        tr.className = cur ? (s.kind === 'hit' ? 'is-hit' : 'is-miss') : '';
        tr.firstElementChild.textContent = cur ? (s.kind === 'hit' ? '＝' : '≠') : '';
      });
      out.innerHTML = s.result.length ? s.result.map((row, k) => {
        const isNew = s.fresh && k === s.result.length - 1;
        return `<tr class="${isNew ? 'is-new' : ''}${isNew && animate ? ' enter' : ''}">${row.map((v) => `<td>${m2jCell(v)}</td>`).join('')}</tr>`;
      }).join('') : `<tr><td colspan="${props.pick.length}" class="m2j-empty">（還沒有列）</td></tr>`;
      note.innerHTML = `<span class="step">第 ${i} / ${steps.length - 1} 步</span>${md(s.note)}`;
    }
    let stepper = null;
    let ctl = $('.m2j-ctl', el);
    /* 換模式時步數會變：換一組新的控制按鈕重新綁定 */
    function setMode(m) {
      if (stepper) stepper.stop();
      mode = m;
      $$('[data-mode]', el).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
      $('.m2j-sql', el).textContent = sqlText();
      steps = m2jBuildSteps(props, m);
      const fresh = ctl.cloneNode(true);
      ctl.replaceWith(fresh);
      ctl = fresh;
      stepper = makeStepper(ctl, steps.length, draw, { interval: M2JOIN_MS });
    }
    $$('[data-mode]', el).forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
    setMode(mode);
  },
};

/* ---------- m2window：視窗函式的視窗滑動動畫（模組 2-4） ---------- */
// props: { rows: [[分店, 日期, 金額]], mode?: 'running'|'avg3', partition?: true }
const M2WIN_MODES = {
  running: { label: '累計 SUM', frame: 'ROWS BETWEEN UNBOUNDED PRECEDING\n         AND CURRENT ROW', fn: 'SUM(amount)', col: 'running_total' },
  avg3: { label: '3 日移動平均 AVG', frame: 'ROWS BETWEEN 2 PRECEDING\n         AND CURRENT ROW', fn: 'AVG(amount)', col: 'avg_3d' },
};
const M2WIN_MS = 1500;
/* 第 i 列的視窗範圍 [from, to]（含） */
function m2wFrame(rows, i, mode, partition) {
  let start = 0;
  if (partition) { start = i; while (start > 0 && rows[start - 1][0] === rows[i][0]) start -= 1; }
  const from = mode === 'avg3' ? Math.max(start, i - 2) : start;
  return [from, i];
}
function m2wValue(rows, frame, mode) {
  const vals = rows.slice(frame[0], frame[1] + 1).map((r) => r[2]);
  const sum = vals.reduce((a, b) => a + b, 0);
  return mode === 'avg3' ? Math.round((sum / vals.length) * 10) / 10 : sum;
}
function m2wNote(rows, i, frame, mode, value) {
  const vals = rows.slice(frame[0], frame[1] + 1).map((r) => r[2]);
  const calc = mode === 'avg3' ? `(${vals.join(' + ')}) ÷ ${vals.length} ≈ ${value}` : `${vals.join(' + ')} = ${value}`;
  const reset = frame[0] === i && i > 0 && rows[i - 1][0] !== rows[i][0] ? '換了分店，視窗從這一列重新開始。' : '';
  return `目前這列：${rows[i][0]} ${rows[i][1].slice(5)}。視窗涵蓋 ${vals.length} 列，${calc}。${reset}`;
}
Widgets.m2window = {
  render(props) {
    const mode = props.mode || 'running';
    return `<div class="jw m2w">
      <div class="jw-head"><span class="label" style="--chip:var(--m2)">動畫</span><span class="grow">${esc(props.title || '視窗怎麼跟著目前這一列移動')}</span></div>
      <div class="jw-row" role="group" aria-label="視窗函式">${Object.entries(M2WIN_MODES).map(([k, v]) => `<button type="button" class="btn small nb-press" data-mode="${k}" aria-pressed="${k === mode}">${v.label}</button>`).join('')}
        <label class="m2w-part"><input type="checkbox" data-part ${props.partition === false ? '' : 'checked'}> PARTITION BY store</label></div>
      <pre class="m2j-sql mono"></pre>
      <div class="m2j-t"><table><thead><tr><th scope="col" class="m2j-mark"><span class="visually-hidden">狀態</span></th><th scope="col">store</th><th scope="col">day</th><th scope="col">amount</th><th scope="col" class="m2w-out-h"></th></tr></thead>
        <tbody>${props.rows.map((r) => `<tr><td class="m2j-mark"></td><td>${esc(r[0])}</td><td class="mono">${esc(r[1].slice(5))}</td><td class="num">${r[2]}</td><td class="num m2w-out"></td></tr>`).join('')}</tbody></table></div>
      ${stepperControls('視窗動畫控制')}
      <p class="tw-note" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    const rows = props.rows;
    const trs = $$('tbody tr', el);
    const note = $('.tw-note', el);
    const partBox = $('[data-part]', el);
    let mode = props.mode || 'running';
    function sqlText() {
      const m = M2WIN_MODES[mode];
      const over = partBox.checked ? 'PARTITION BY store\n    ORDER BY day' : 'ORDER BY store, day';
      const call = `${m.fn} OVER (\n    ${over}\n    ${m.frame})`;
      const fn = mode === 'avg3' ? `ROUND(${call}, 1)` : call;
      return `SELECT store, day, amount,\n  ${fn}\n  AS ${m.col}\nFROM daily_sales\nORDER BY store, day;`;
    }
    function draw(i, animate) {
      const part = partBox.checked;
      const frame = m2wFrame(rows, i, mode, part);
      trs.forEach((tr, k) => {
        const inFrame = k >= frame[0] && k <= frame[1];
        tr.className = `${inFrame ? 'in-frame' : ''}${k === frame[0] ? ' f-top' : ''}${k === frame[1] ? ' f-bottom' : ''}${k === i ? ' is-cur' : ''}${inFrame && animate ? ' slide' : ''}`;
        tr.firstElementChild.textContent = k === i ? '→' : (inFrame ? '│' : '');
        const cell = $('.m2w-out', tr);
        cell.textContent = k <= i ? String(m2wValue(rows, m2wFrame(rows, k, mode, part), mode)) : '';
        cell.classList.toggle('is-new', k === i);
      });
      note.innerHTML = `<span class="step">第 ${i + 1} / ${rows.length} 列</span>${esc(m2wNote(rows, i, frame, mode, m2wValue(rows, frame, mode)))}`;
    }
    const stepper = makeStepper(el, rows.length, draw, { interval: M2WIN_MS });
    function refresh() {
      $('.m2j-sql', el).textContent = sqlText();
      $('.m2w-out-h', el).textContent = M2WIN_MODES[mode].col;
      stepper.stop();
      stepper.go(0, false);
    }
    $$('[data-mode]', el).forEach((b) => b.addEventListener('click', () => {
      mode = b.dataset.mode;
      $$('[data-mode]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      refresh();
    }));
    partBox.addEventListener('change', refresh);
    refresh();
  },
};

/* ==========================================================================
   模組 5、6 的互動元件（m5btree、m6inject、m6resume）
   ========================================================================== */

/* ---------- m5btree：B-tree 一層層找 vs 全表掃描 ---------- */
// props: { targets: [會員編號…], pages?: { 會員編號: 資料在表的第幾頁 } }
const M5BT_ROOT = [30, 60];
const M5BT_MID = [[10, 20], [40, 50], [70, 80]];
const M5BT_LEAF = [[1, 9], [10, 19], [20, 29], [30, 39], [40, 49], [50, 59], [60, 69], [70, 79], [80, 90]];
const M5BT_PAGES = { 7: 6, 45: 2, 88: 8 };
const M5BT_MID_X = [117, 350, 583];
const m5btLeafX = (i) => 4 + i * 77.5;
function m5btChild(keys, t) { return keys.filter((k) => t >= k).length; }
function m5btNode(key, x, y, w, h, label) {
  return `<g class="m5bt-node" data-k="${key}"><rect x="${x}" y="${y}" width="${w}" height="${h}" class="stroke-ink" stroke-width="3"/>`
    + `<text x="${x + w / 2}" y="${y + h / 2 + 8}" text-anchor="middle" font-size="22" font-weight="900">${label}</text></g>`;
}
function m5btSvg() {
  const edges = [];
  [290, 350, 410].forEach((x, i) => edges.push(`M${x} 72 L${M5BT_MID_X[i]} 130`));
  M5BT_MID_X.forEach((cx, j) => [-60, 0, 60].forEach((dx, k) => edges.push(`M${cx + dx} 182 L${m5btLeafX(j * 3 + k) + 36} 240`)));
  return `<svg viewBox="0 0 700 430" role="img" aria-label="三層的 B-tree 索引：根頁存 30 和 60，三個中間頁各存兩個鍵，九個葉頁存會員編號 1 到 90；下方是表的九個資料頁，依 rowid 存放，會員編號沒有順序">
    ${edges.map((d) => `<path d="${d}" class="stroke-ink" stroke-width="3" fill="none"/>`).join('')}
    ${m5btNode('root', 270, 20, 160, 52, '30 │ 60')}
    ${M5BT_MID.map((keys, j) => m5btNode(`m${j}`, M5BT_MID_X[j] - 85, 130, 170, 52, `${keys[0]} │ ${keys[1]}`)).join('')}
    ${M5BT_LEAF.map(([lo, hi], i) => m5btNode(`l${i}`, m5btLeafX(i), 240, 72, 52, `${lo}–${hi}`)).join('')}
    <text x="4" y="340" font-size="22" font-weight="900">表的資料頁（依 rowid 存放）</text>
    ${M5BT_LEAF.map((_, i) => m5btNode(`p${i}`, m5btLeafX(i), 360, 72, 52, `頁${i + 1}`)).join('')}
  </svg>`;
}
function m5btSteps(mode, t, page) {
  if (mode === 'scan') {
    let found = false;
    return M5BT_LEAF.map((_, i) => {
      const n = i + 1;
      const hit = n === page;
      if (hit) found = true;
      const base = { on: [`p${i}`], seen: Array.from({ length: i }, (_, k) => `p${k}`), hit: found ? [`p${page - 1}`] : [], count: `全表掃描：讀了 ${n} 頁` };
      if (hit && n === M5BT_LEAF.length) return { ...base, note: `讀第 ${n} 頁：找到會員 ${t} 的訂單，也到最後一頁了。全表掃描一共讀了 ${n} 頁。` };
      if (hit) return { ...base, note: `讀第 ${n} 頁：找到會員 ${t} 的訂單！但還不能停：表不是依會員編號排序，後面的頁也可能有同一位會員的訂單。` };
      if (n === M5BT_LEAF.length) return { ...base, note: `讀完第 ${n} 頁才能確定沒有漏掉。全表掃描一共讀了 ${n} 頁；表有 100 萬列時大約是 3,600 頁。` };
      return { ...base, note: found ? `讀第 ${n} 頁：繼續逐列檢查，沒有其他會員 ${t} 的訂單。` : `讀第 ${n} 頁：逐列檢查會員編號，沒有 ${t}。` };
    });
  }
  const r = m5btChild(M5BT_ROOT, t);
  const mid = M5BT_MID[r];
  const m = m5btChild(mid, t);
  const leaf = r * 3 + m;
  const [lo, hi] = M5BT_LEAF[leaf];
  const side = (keys, c) => (c === 0 ? `比 ${keys[0]} 小` : c === 1 ? `介於 ${keys[0]} 和 ${keys[1]} 之間` : `大於等於 ${keys[1]}`);
  return [
    { on: ['root'], seen: [], hit: [], count: '索引讀了 1 頁', note: `讀第 1 頁（根頁）：${t} 和 30、60 比，${side(M5BT_ROOT, r)}，往第 ${r + 1} 個子頁走。` },
    { on: [`m${r}`], seen: ['root'], hit: [], count: '索引讀了 2 頁', note: `讀第 2 頁（中間頁）：${t} 和 ${mid[0]}、${mid[1]} 比，${side(mid, m)}，往下走。` },
    { on: [`l${leaf}`], seen: ['root', `m${r}`], hit: [], count: '索引讀了 3 頁', note: `讀第 3 頁（葉頁）：這頁存 ${lo} 到 ${hi} 的鍵，找到 ${t}，旁邊記著它的 rowid。` },
    { on: [], seen: ['root', `m${r}`], hit: [`l${leaf}`, `p${page - 1}`], count: '索引 3 頁＋回表 1 次', note: `用 rowid 回表：這筆訂單在表的第 ${page} 頁，拿到整列。表本身也是 B-tree，回表是一次同樣幾層的查找；查詢只要索引裡的欄位時可以省掉（覆蓋索引，見 5-2）。` },
  ];
}
Widgets.m5btree = {
  render(props) {
    return `<div class="jw m5bt">
      <div class="jw-head"><span class="label" style="--chip:var(--m5)">動畫</span><span class="grow">${esc(props.title || '找一位會員的訂單：讀了幾頁？')}</span></div>
      <div class="chip-row" role="group" aria-label="選讀取方式">
        <button type="button" class="btn small nb-press" data-mode="seek" aria-pressed="true">索引查找</button>
        <button type="button" class="btn small nb-press" data-mode="scan" aria-pressed="false">全表掃描</button>
      </div>
      <div class="chip-row" role="group" aria-label="選要找的會員編號">${props.targets.map((t, i) => `<button type="button" class="btn small nb-press" data-target="${t}" aria-pressed="${i === 0}">會員 ${t}</button>`).join('')}</div>
      <div class="m5bt-stage"></div>
    </div>`;
  },
  hydrate(el, props) {
    const pages = { ...M5BT_PAGES, ...(props.pages || {}) };
    const stage = $('.m5bt-stage', el);
    let mode = 'seek';
    let target = props.targets[0];
    function mount() {
      stage.innerHTML = `${m5btSvg()}
        <p class="m5bt-count" aria-live="polite"></p>
        <p class="tw-note m5bt-note" aria-live="polite"></p>
        ${stepperControls('B-tree 查找動畫控制')}`;
      const steps = m5btSteps(mode, target, pages[target] || 1);
      const nodes = $$('.m5bt-node', stage);
      makeStepper(stage, steps.length, (i) => {
        const s = steps[i];
        nodes.forEach((n) => {
          const k = n.dataset.k;
          n.classList.toggle('is-on', s.on.includes(k));
          n.classList.toggle('is-seen', s.seen.includes(k) && !s.hit.includes(k));
          n.classList.toggle('is-hit', s.hit.includes(k));
        });
        $('.m5bt-count', stage).textContent = s.count;
        $('.m5bt-note', stage).innerHTML = `<span class="step">步驟 ${i + 1} / ${steps.length}</span>${esc(s.note)}`;
      }, { interval: 1800 });
    }
    el.addEventListener('click', (e) => {
      const m = e.target.closest('[data-mode]');
      const t = e.target.closest('[data-target]');
      if (m) { mode = m.dataset.mode; $$('[data-mode]', el).forEach((b) => b.setAttribute('aria-pressed', String(b === m))); mount(); }
      if (t) { target = Number(t.dataset.target); $$('[data-target]', el).forEach((b) => b.setAttribute('aria-pressed', String(b === t))); mount(); }
    });
    mount();
  },
};

/* ---------- m6inject：字串拼接 vs 參數化查詢，實際在 SQLite 執行 ---------- */
// props: { setup, presets: [{ label, value }] }；查詢固定為依姓名找會員
const M6INJ_SQL = 'SELECT id, name, phone FROM members WHERE name = ';
function m6injStatementCount(db, sql) {
  let count = 0;
  for (const st of db.iterateStatements(sql)) { count += 1; st.free(); }
  return count;
}
function m6injRows(results) {
  if (!results.length || !results[0].values.length) return '<p class="jw-note">0 列</p>';
  return sqlResultHtml(results);
}
Widgets.m6inject = {
  render(props, id) {
    return `<div class="jw m6inj">
      <div class="jw-head"><span class="label" style="--chip:var(--m6)">實驗</span><span class="grow">${esc(props.title || '同一個輸入，兩種寫法')}</span></div>
      <div class="chip-row" role="group" aria-label="範例輸入">${props.presets.map((p, i) => `<button type="button" class="btn small nb-press" data-preset="${i}" aria-pressed="${i === 0}">${esc(p.label)}</button>`).join('')}</div>
      <div class="jw-row"><label for="${id}-in">使用者在搜尋框輸入：</label><input id="${id}-in" class="m6inj-in" type="text" autocomplete="off" spellcheck="false"><button type="button" class="btn small primary nb-press" data-go>送出</button></div>
      <div class="m6inj-grid">
        <div class="m6inj-card is-bad"><span class="label" style="--chip:var(--danger)">字串拼接</span><pre class="m6inj-sql" data-sql="bad"></pre><div data-out="bad" aria-live="polite"></div></div>
        <div class="m6inj-card"><span class="label" style="--chip:var(--success)">參數化查詢</span><pre class="m6inj-sql" data-sql="good"></pre><div data-out="good" aria-live="polite"></div></div>
      </div>
    </div>`;
  },
  hydrate(el, props) {
    const input = $('.m6inj-in', el);
    async function run() {
      const value = input.value;
      $('[data-sql="bad"]', el).innerHTML = `${esc(M6INJ_SQL)}'<mark>${esc(value)}</mark>'`;
      $('[data-sql="good"]', el).innerHTML = `${esc(M6INJ_SQL)}?\n<span class="m6inj-param">參數：[<mark>${esc(JSON.stringify(value))}</mark>]</span>`;
      const badOut = $('[data-out="bad"]', el);
      const goodOut = $('[data-out="good"]', el);
      badOut.innerHTML = '<p class="jw-note">載入 SQLite 中…</p>';
      goodOut.innerHTML = '';
      let SQL;
      try { SQL = await loadSqlJs(); } catch (e) {
        badOut.innerHTML = '<p class="jw-note">連不到 CDN，無法在頁面裡執行；可以改用課文裡的 Python 範例在本機跑。</p>';
        return;
      }
      const sql = `${M6INJ_SQL}'${value}'`;
      const bad = new SQL.Database();
      try {
        bad.run(props.setup);
        let count = 0;
        try { count = m6injStatementCount(bad, sql); } catch (e) { count = 1; }
        if (count > 1) {
          bad.exec(sql);
          let left;
          try { left = `members 表還剩 ${bad.exec('SELECT COUNT(*) FROM members')[0].values[0][0]} 列。`; } catch (e) { left = `再查 members：<strong>${esc(e.message)}</strong>，整張表被刪了。`; }
          badOut.innerHTML = `<p class="jw-note">拼出來的是 <strong>${count} 句</strong> SQL。Python sqlite3 的 <code>execute()</code> 會拒絕：<code>You can only execute one statement at a time.</code> 但允許多句的工具（<code>executescript()</code>、這頁用的 sql.js <code>exec()</code>、部分其他語言的驅動程式）會照跑：${left}</p>`;
        } else {
          badOut.innerHTML = m6injRows(bad.exec(sql));
        }
      } catch (e) {
        badOut.innerHTML = `<p class="jw-note"><strong>SQL 語法錯誤：</strong>${esc(e.message)}。輸入裡的引號把字串提早結束了。</p>`;
      } finally { bad.close(); }
      const good = new SQL.Database();
      try {
        good.run(props.setup);
        goodOut.innerHTML = m6injRows(good.exec(`${M6INJ_SQL}?`, [value]));
      } catch (e) {
        goodOut.innerHTML = `<p class="jw-note"><strong>錯誤：</strong>${esc(e.message)}</p>`;
      } finally { good.close(); }
    }
    el.addEventListener('click', (e) => {
      const p = e.target.closest('[data-preset]');
      if (p) {
        input.value = props.presets[Number(p.dataset.preset)].value;
        $$('[data-preset]', el).forEach((b) => b.setAttribute('aria-pressed', String(b === p)));
        run();
        return;
      }
      if (e.target.closest('[data-go]')) { $$('[data-preset]', el).forEach((b) => b.setAttribute('aria-pressed', 'false')); run(); }
    });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); run(); } });
    input.value = props.presets[0].value;
    $('[data-sql="bad"]', el).innerHTML = `${esc(M6INJ_SQL)}'<mark>${esc(input.value)}</mark>'`;
    $('[data-sql="good"]', el).innerHTML = `${esc(M6INJ_SQL)}?\n<span class="m6inj-param">參數：[<mark>${esc(JSON.stringify(input.value))}</mark>]</span>`;
    $('[data-out="bad"]', el).innerHTML = '<p class="jw-note">按「送出」或選一個範例輸入，兩邊會在 SQLite 裡實際執行。</p>';
  },
};

/* ---------- m6resume：排程跑到一半當掉，重跑時會不會重寄 ---------- */
// props: { orders: [訂單編號×5], crashAt: 第幾筆當掉（0 起算） }
function m6resumeSteps(mode, orders, crashAt) {
  const sent = orders.map(() => 0);
  const rec = orders.map(() => false);
  const runs = [];
  const steps = [];
  const snap = (cur, note) => steps.push({ sent: [...sent], rec: [...rec], runs: runs.map((r) => ({ ...r })), cur, note });
  const useDb = mode === 'db';
  const send = (i) => { sent[i] += 1; if (useDb) rec[i] = true; };
  snap(-1, useDb ? '起點：狀態庫 state.db 的 processed 表是空的。' : '起點：腳本每次都從頭處理抓回來的 5 筆訂單，沒有記錄。');
  runs.push({ n: 1, end: '' });
  for (let i = 0; i < crashAt; i += 1) {
    send(i);
    snap(i, useDb ? `第 1 次執行：寄出 ${orders[i]} 的確認信，立刻在同一個交易裡寫進 processed 並 commit。` : `第 1 次執行：寄出 ${orders[i]} 的確認信。`);
  }
  runs[0].end = '當掉';
  snap(crashAt, `寄 ${orders[crashAt]} 時網路斷線，程式當掉。${useDb ? `${orders[crashAt]} 沒有寫進 processed；runs 表這次的 finished_at 是 NULL，事後查得到。` : '沒有任何紀錄留下來。'}`);
  runs.push({ n: 2, end: '' });
  if (useDb) {
    snap(-1, `第 2 次執行：先讀 processed，${orders.slice(0, crashAt).join('、')} 已經寄過，略過。`);
  } else {
    for (let i = 0; i < crashAt; i += 1) send(i);
    snap(-1, `第 2 次執行：從頭開始，${orders.slice(0, crashAt).join('、')} 又各寄了一次。客人收到重複的信。`);
  }
  for (let i = crashAt; i < orders.length; i += 1) {
    send(i);
    snap(i, `第 2 次執行：寄出 ${orders[i]}${useDb ? '，寫進 processed。' : '。'}`);
  }
  runs[1].end = '完成';
  runs.push({ n: 3, end: '完成' });
  if (useDb) snap(-1, '排程器又多觸發一次（第 3 次執行）：5 筆都在 processed 裡，0 封信。這就是「至少一次＋冪等」。');
  else { orders.forEach((_, i) => send(i)); snap(-1, '排程器又多觸發一次（第 3 次執行）：5 封全部再寄一次。'); }
  return steps;
}
Widgets.m6resume = {
  render(props) {
    return `<div class="jw m6res">
      <div class="jw-head"><span class="label" style="--chip:var(--m6)">動畫</span><span class="grow">${esc(props.title || '跑到一半當掉，再跑一次')}</span></div>
      <div class="chip-row" role="group" aria-label="選做法">
        <button type="button" class="btn small nb-press" data-mode="db" aria-pressed="true">有狀態庫</button>
        <button type="button" class="btn small nb-press" data-mode="none" aria-pressed="false">沒有狀態庫</button>
      </div>
      <div class="table-wrap"><table class="m6res-table"><thead><tr><th scope="col">訂單</th><th scope="col">寄出次數</th><th scope="col">processed</th></tr></thead><tbody></tbody></table></div>
      <p class="m6res-runs"></p>
      <p class="tw-note m6res-note" aria-live="polite"></p>
      ${stepperControls('重跑動畫控制')}
    </div>`;
  },
  hydrate(el, props) {
    const all = { db: m6resumeSteps('db', props.orders, props.crashAt), none: m6resumeSteps('none', props.orders, props.crashAt) };
    let mode = 'db';
    function draw(i) {
      const s = all[mode][i];
      $('tbody', el).innerHTML = props.orders.map((o, k) => {
        const dup = s.sent[k] > 1;
        const cls = [k === s.cur ? 'is-now' : '', dup ? 'is-dup' : ''].join(' ').trim();
        return `<tr class="${cls}"><th scope="row"><code>${esc(o)}</code></th><td>${s.sent[k]} 封${dup ? ' <strong>重複</strong>' : ''}</td><td>${mode === 'db' ? (s.rec[k] ? '✓ 已記錄' : '—') : '（沒有）'}</td></tr>`;
      }).join('');
      $('.m6res-runs', el).textContent = s.runs.length ? `執行紀錄：${s.runs.map((r) => `第 ${r.n} 次${r.end ? `（${r.end}）` : '（進行中）'}`).join('、')}` : '執行紀錄：還沒跑';
      $('.m6res-note', el).innerHTML = `<span class="step">步驟 ${i + 1} / ${all[mode].length}</span>${esc(s.note)}`;
    }
    const stepper = makeStepper(el, all.db.length, draw, { interval: 2200 });
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-mode]');
      if (!b) return;
      mode = b.dataset.mode;
      $$('[data-mode]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      stepper.stop();
      stepper.go(0, false);
    });
  },
};

/* ---------- m7pair：SQLite 與 PostgreSQL 寫法對照（模組 7、8 用） ---------- */
// props: { title?, leftLabel?, rightLabel?, items: [{ label, left, right, note? }] }
Widgets.m7pair = {
  render(props) {
    return `<div class="jw m7x">
      <div class="jw-head"><span class="label" style="--chip:var(--m7)">對照</span><span class="grow">${esc(props.title || '同一件事，兩種寫法')}</span></div>
      <div class="chip-row" role="group" aria-label="選一個主題">${props.items.map((t, i) => `<button type="button" class="btn small nb-press" data-pair="${i}" aria-pressed="${i === 0}">${esc(t.label)}</button>`).join('')}</div>
      <div class="m7x-grid" aria-live="polite"></div>
      <p class="jw-note m7x-note"></p>
    </div>`;
  },
  hydrate(el, props) {
    const left = props.leftLabel || 'SQLite';
    const right = props.rightLabel || 'PostgreSQL';
    function show(i) {
      const t = props.items[i];
      $('.m7x-grid', el).innerHTML = [[left, t.left, 'var(--m0)'], [right, t.right, 'var(--m2)']].map(([name, code, chip]) => `<section class="m7x-card"><header><span class="label" style="--chip:${chip}">${esc(name)}</span></header><pre tabindex="0">${esc(code)}</pre></section>`).join('');
      $('.m7x-note', el).innerHTML = t.note ? md(t.note) : '';
      $$('[data-pair]', el).forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.pair) === i)));
    }
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-pair]'); if (b) show(Number(b.dataset.pair)); });
    show(0);
  },
};

/* ---------- m7fts：倒排索引一篇篇建起來，再用它查詢 ---------- */
// props: { docs: [{ text, words }], presets: [查詢字串] }；words 是「有中文斷詞」時的切法
const M7_ASCII_SEP = /[\x00-\x2F\x3A-\x40\x5B-\x60\x7B-\x7F]+/;
const M7_CJK_PUNCT = /^[　-〿＀-／：-＠]$/;
function m7SimpleTokens(text) {
  return String(text).toLowerCase().split(M7_ASCII_SEP).filter(Boolean);
}
function m7SegTokens(text, vocab) {
  const out = [];
  m7SimpleTokens(text).forEach((chunk) => {
    let i = 0;
    while (i < chunk.length) {
      let hit = '';
      vocab.forEach((w) => { if (w.length > hit.length && chunk.startsWith(w, i)) hit = w; });
      if (!hit) hit = chunk[i];
      if (!M7_CJK_PUNCT.test(hit)) out.push(hit);
      i += hit.length;
    }
  });
  return out;
}
Widgets.m7fts = {
  render(props, id) {
    return `<div class="jw m7f">
      <div class="jw-head"><span class="label" style="--chip:var(--m7)">模擬</span><span class="grow">建立倒排索引：一篇文件切成詞，再記下「詞 → 出現在哪幾篇」</span></div>
      <div class="chip-row" role="group" aria-label="切詞方式">
        <button type="button" class="btn small nb-press" data-tok="simple" aria-pressed="true">只用空白與標點切（預設）</button>
        <button type="button" class="btn small nb-press" data-tok="seg" aria-pressed="false">加上中文斷詞</button>
      </div>
      <div class="m7f-stage"></div>
      <div class="m7f-query">
        <label for="${id}-q">查詢：</label>
        <input type="search" id="${id}-q" class="m7f-input" value="${esc(props.presets[0])}" spellcheck="false">
        <div class="chip-row" role="group" aria-label="常用查詢">${props.presets.map((p) => `<button type="button" class="btn small nb-press" data-q="${esc(p)}">${esc(p)}</button>`).join('')}</div>
        <p class="jw-note m7f-result" aria-live="polite"></p>
      </div>
    </div>`;
  },
  hydrate(el, props) {
    const vocab = [...new Set(props.docs.flatMap((d) => d.words.map((w) => w.toLowerCase())))];
    let mode = 'simple';
    let shown = props.docs.length;
    const tokensOf = (text) => (mode === 'simple' ? m7SimpleTokens(text) : m7SegTokens(text, vocab));
    function indexUpTo(n) {
      const index = new Map();
      props.docs.slice(0, n).forEach((d, k) => {
        tokensOf(d.text).forEach((t) => { if (!index.has(t)) index.set(t, new Set()); index.get(t).add(k + 1); });
      });
      return index;
    }
    function search() {
      const q = $('.m7f-input', el).value.trim();
      const index = indexUpTo(shown);
      const terms = tokensOf(q);
      if (!terms.length) { $('.m7f-result', el).textContent = '輸入一個詞看看。'; return; }
      let hits = null;
      terms.forEach((t) => { const s = index.get(t) || new Set(); hits = hits ? new Set([...hits].filter((x) => s.has(x))) : new Set(s); });
      const list = [...hits].sort((a, b) => a - b);
      $('.m7f-result', el).innerHTML = `查詢切成：${terms.map((t) => `<code>${esc(t)}</code>`).join(' ')}　→　${list.length ? `找到文件 ${list.map((n) => `#${n}`).join('、')}` : '<strong>0 篇</strong>（索引裡沒有完全相同的詞）'}`;
    }
    function build() {
      const stage = document.createElement('div');
      stage.className = 'm7f-stage';
      stage.innerHTML = `<ol class="m7f-docs">${props.docs.map((d, k) => `<li data-doc="${k}"><span class="m7f-no">#${k + 1}</span><span>${esc(d.text)}</span></li>`).join('')}</ol>
        <div class="m7f-index" aria-live="polite"></div>
        ${stepperControls('索引建立播放控制')}
        <p class="tw-note"></p>`;
      $('.m7f-stage', el).replaceWith(stage);
      const draw = (step) => {
        shown = step;
        const before = indexUpTo(Math.max(0, step - 1));
        const index = indexUpTo(step);
        $$('[data-doc]', stage).forEach((li, k) => { li.classList.toggle('is-in', k < step); li.classList.toggle('is-now', k === step - 1); });
        const rows = [...index.entries()].sort((a, b) => a[0].localeCompare(b[0], 'zh-Hant'));
        $('.m7f-index', stage).innerHTML = rows.length
          ? `<table><thead><tr><th scope="col">詞</th><th scope="col">出現在</th></tr></thead><tbody>${rows.map(([t, s]) => `<tr class="${before.has(t) && before.get(t).size === s.size ? '' : 'is-new'}"><td><code>${esc(t)}</code></td><td>${[...s].map((n) => `#${n}`).join('、')}</td></tr>`).join('')}</tbody></table>`
          : '<p class="jw-note">索引還是空的。按「下一步」放進第一篇。</p>';
        const doc = props.docs[step - 1];
        $('.tw-note', stage).innerHTML = step === 0
          ? '<span class="step">開始</span>還沒有任何文件進索引。'
          : `<span class="step">第 ${step} 篇</span>切成 ${tokensOf(doc.text).map((t) => `<code>${esc(t)}</code>`).join(' ')}，新的詞加進索引，已有的詞補上 #${step}。`;
        search();
      };
      makeStepper(stage, props.docs.length + 1, draw, { start: shown });
    }
    el.addEventListener('click', (e) => {
      const tok = e.target.closest('[data-tok]');
      if (tok) {
        mode = tok.dataset.tok;
        $$('[data-tok]', el).forEach((b) => b.setAttribute('aria-pressed', String(b === tok)));
        build();
        return;
      }
      const q = e.target.closest('[data-q]');
      if (q) { $('.m7f-input', el).value = q.dataset.q; search(); }
    });
    $('.m7f-input', el).addEventListener('input', search);
    build();
  },
};

/* ---------- m7pool：沒有連線池 vs 有連線池，一個時間刻一個時間刻看 ---------- */
// props: { maxConn, poolSize, requests: [{ at, dur }] }；建立一條新連線要花 1 個時間刻
const M7_CONNECT_TICKS = 1;
function m7PoolFrames({ maxConn, poolSize, requests }, usePool) {
  const slots = Array.from({ length: maxConn }, (_, k) => (usePool && k < poolSize ? { state: 'idle' } : { state: 'empty' }));
  const queue = [];
  const frames = [];
  let done = 0; let rejected = 0; let opened = usePool ? poolSize : 0;
  const lastAt = Math.max(...requests.map((r) => r.at));
  for (let t = 0; t < 40; t += 1) {
    const events = [];
    slots.forEach((s) => {
      if (s.state === 'connect' && s.left === 0) { s.state = 'run'; s.left = requests[s.req].dur; }
      if (s.state === 'run' && s.left === 0) {
        events.push(`R${s.req + 1} 完成`);
        done += 1;
        if (usePool) { s.state = 'idle'; delete s.req; } else { s.state = 'empty'; delete s.req; events.push('連線關閉'); }
      }
    });
    requests.forEach((r, i) => {
      if (r.at !== t) return;
      if (usePool) { queue.push(i); return; }
      const free = slots.find((s) => s.state === 'empty');
      if (free) { Object.assign(free, { state: 'connect', req: i, left: M7_CONNECT_TICKS }); opened += 1; events.push(`R${i + 1} 建立新連線`); }
      else { rejected += 1; events.push(`R${i + 1} 被拒：too many clients already`); }
    });
    if (usePool) {
      slots.forEach((s) => {
        if (s.state !== 'idle' || !queue.length) return;
        const i = queue.shift();
        Object.assign(s, { state: 'run', req: i, left: requests[i].dur });
        events.push(`R${i + 1} 借用閒置連線`);
      });
      if (queue.length) events.push(`${queue.length} 個請求排隊`);
    }
    frames.push({ t, slots: slots.map((s) => ({ ...s })), queue: [...queue], done, rejected, opened, events });
    const busy = slots.some((s) => s.state === 'connect' || s.state === 'run') || queue.length;
    if (!busy && t >= lastAt) break;
    slots.forEach((s) => { if (s.state === 'connect' || s.state === 'run') s.left -= 1; });
  }
  return frames;
}
const M7_SLOT_TEXT = { empty: '空', idle: '閒置', connect: '建立中', run: '執行' };
Widgets.m7pool = {
  render(props) {
    return `<div class="jw m7p">
      <div class="jw-head"><span class="label" style="--chip:var(--m7)">模擬</span><span class="grow">${props.requests.length} 個請求湧進來，資料庫最多收 ${props.maxConn} 條連線</span></div>
      <div class="chip-row" role="group" aria-label="連線方式">
        <button type="button" class="btn small nb-press" data-pool="0" aria-pressed="true">每個請求自己開連線</button>
        <button type="button" class="btn small nb-press" data-pool="1" aria-pressed="false">連線池（${props.poolSize} 條）</button>
      </div>
      <div class="m7p-stage"></div>
    </div>`;
  },
  hydrate(el, props) {
    let usePool = false;
    function build() {
      const frames = m7PoolFrames(props, usePool);
      const stage = document.createElement('div');
      stage.className = 'm7p-stage';
      stage.innerHTML = `<div class="m7p-slots" style="--n:${props.maxConn}"></div>
        <div class="m7p-queue"><span class="label" style="--chip:var(--neutral)">排隊</span><span class="m7p-q"></span></div>
        <div class="m7p-stats" aria-live="polite"></div>
        ${stepperControls('連線模擬播放控制')}
        <p class="tw-note"></p>`;
      $('.m7p-stage', el).replaceWith(stage);
      const draw = (step) => {
        const f = frames[step];
        $('.m7p-slots', stage).innerHTML = f.slots.map((s, k) => `<div class="m7p-slot is-${s.state}"><span class="m7p-name">連線 ${k + 1}</span><strong>${M7_SLOT_TEXT[s.state]}</strong><span>${s.req != null ? `R${s.req + 1}` : '—'}</span></div>`).join('');
        $('.m7p-q', stage).textContent = f.queue.length ? f.queue.map((i) => `R${i + 1}`).join('、') : '（沒有）';
        const last = frames[frames.length - 1];
        $('.m7p-stats', stage).innerHTML = `完成 <strong>${f.done}</strong>・被拒 <strong>${f.rejected}</strong>・累計建立連線 <strong>${f.opened}</strong> 次${step === frames.length - 1 ? `；全部結束共 ${last.t + 1} 個時間刻` : ''}`;
        $('.tw-note', stage).innerHTML = `<span class="step">時間刻 ${f.t}</span>${f.events.length ? esc(f.events.join('；')) : '沒有新事件，執行中的請求繼續跑。'}`;
      };
      makeStepper(stage, frames.length, draw, { interval: 1600 });
    }
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-pool]');
      if (!b) return;
      usePool = b.dataset.pool === '1';
      $$('[data-pool]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      build();
    });
    build();
  },
};
