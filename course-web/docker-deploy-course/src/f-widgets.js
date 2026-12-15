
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


/* ==========================================================================
   docker-deploy-course 模組 2、3 的專用元件（m2layers、m2size、m3volume、m3net、m3compose）
   ========================================================================== */

/* 模組 2、3 共用的逐步播放器：上一步、播放／暫停、下一步、重設、方向鍵；reduced-motion 時不自動播放 */
function m2Player(el, getCount, draw, { interval = 1300 } = {}) {
  let step = 0;
  let timer = null;
  const playBtn = $('[data-step="play"]', el);
  const isReduced = prefersReducedMotion();
  if (isReduced) {
    playBtn.disabled = true;
    playBtn.textContent = '自動播放已關閉';
    playBtn.title = '系統開啟了「減少動態效果」，請用「下一步」逐步觀看';
  }
  function sync() {
    $('[data-step="prev"]', el).disabled = step <= 0;
    $('[data-step="next"]', el).disabled = step >= getCount() - 1;
  }
  function stop() {
    window.clearInterval(timer);
    timer = null;
    if (!isReduced) playBtn.textContent = '▶ 播放';
  }
  function go(to) {
    step = Math.min(Math.max(to, 0), getCount() - 1);
    draw(step);
    sync();
  }
  function play() {
    if (timer) { stop(); return; }
    if (step >= getCount() - 1) go(0);
    playBtn.textContent = '❚❚ 暫停';
    timer = window.setInterval(() => {
      if (step >= getCount() - 1 || !document.body.contains(el)) { stop(); return; }
      go(step + 1);
    }, interval);
  }
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-step]');
    if (!b || !el.contains(b)) return;
    if (b.dataset.step === 'play') { play(); return; }
    stop();
    if (b.dataset.step === 'prev') go(step - 1);
    if (b.dataset.step === 'next') go(step + 1);
    if (b.dataset.step === 'reset') go(0);
  });
  el.addEventListener('keydown', (e) => {
    /* el 是外層 .widget；方向鍵只在元件本體（.jw）或播放按鈕取得焦點時接手 */
    const isOwnFocus = e.target.matches('.jw') || e.target.closest('.tw-controls');
    if (!isOwnFocus) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); stop(); go(step + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); stop(); go(step - 1); }
  });
  window.addEventListener('hashchange', stop, { once: true });
  return { go, stop, get step() { return step; } };
}

/* ---------- m2layers：點一行 Dockerfile 當作「這行變了」，看哪幾層沿用快取、哪幾層重建，再逐步播放建置 ---------- */
// props: { title?, variants: [{ label, lines: [{ code, sec, layer: true|false, note }], edits?: [{ label, line }] }], start?: { variant, line } }
// sec：這一步重建時大約要幾秒（示意）；layer=false 代表只改設定、不產生檔案
Widgets.m2layers = {
  render(props) {
    return `<div class="jw m2l" tabindex="0" aria-label="建置快取模擬：選一行當作有變動，左右方向鍵逐步播放建置">
      <div class="jw-head"><span class="label" style="--chip:var(--m2)">快取</span><span class="grow">${esc(props.title || '改了哪一行，哪幾層要重建？')}</span></div>
      <div class="jw-row" role="group" aria-label="Dockerfile 版本">${props.variants.map((v, i) => `<button type="button" class="btn small nb-press" data-var="${i}" aria-pressed="${i === 0}">${esc(v.label)}</button>`).join('')}</div>
      <div class="jw-row m2l-edits" role="group" aria-label="常見的變動"></div>
      <ol class="m2l-lines" aria-label="Dockerfile，點一行代表這一行或它複製的檔案變了"></ol>
      <p class="m2l-sum" aria-live="polite"></p>
      <pre class="m2l-log mono" tabindex="0" aria-label="建置輸出（示意）"></pre>
      ${stepperControls('建置播放控制')}
      <p class="jw-note m2l-note" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    let vi = props.start ? props.start.variant : 0;
    let changed = props.start ? props.start.line : null;
    const lines = () => props.variants[vi].lines;
    const status = (i) => (changed === null || i < changed ? 'cached' : 'rebuild');
    function drawLines(step) {
      $('.m2l-lines', el).innerHTML = lines().map((ln, i) => {
        const st = status(i);
        const shown = i < step;
        const tag = !shown ? '' : st === 'cached' ? '✓ 沿用快取' : `↻ 重建${ln.layer ? ` ${ln.sec} 秒` : ''}`;
        return `<li><button type="button" class="m2l-line mono" data-line="${i}" data-state="${shown ? st : 'idle'}" aria-pressed="${changed === i}"><span class="m2l-num">${i + 1}</span><span class="m2l-code">${esc(ln.code)}</span><span class="m2l-tag">${changed === i ? '<b>變了</b> ' : ''}${tag}</span></button></li>`;
      }).join('');
    }
    function drawSummary() {
      const all = lines();
      const rebuild = all.filter((_, i) => status(i) === 'rebuild');
      const secs = rebuild.reduce((sum, ln) => sum + (ln.layer ? ln.sec : 0), 0);
      const full = all.reduce((sum, ln) => sum + (ln.layer ? ln.sec : 0), 0);
      $('.m2l-sum', el).innerHTML = changed === null
        ? `點一行當作「這一行或它複製的檔案變了」。第一次建置沒有快取，${all.length} 步全部要跑，約 ${full} 秒（示意）。`
        : `第 ${changed + 1} 行變了 → 第 ${changed + 1}～${all.length} 行重建（${rebuild.length} 步），約 <strong>${secs} 秒</strong>；完全沒快取要 ${full} 秒（示意）。`;
    }
    function drawLog(step) {
      const all = lines();
      const out = all.slice(0, step).map((ln, i) => {
        const st = status(i);
        if (!ln.layer) return `#${i + 1} ${ln.code}\n#${i + 1} 只記錄設定，不產生檔案`;
        return `#${i + 1} [${i + 1}/${all.length}] ${ln.code}\n#${i + 1} ${st === 'cached' ? 'CACHED' : `DONE ${ln.sec}.0s`}`;
      });
      $('.m2l-log', el).textContent = out.length ? out.join('\n') : '（按「播放」或「下一步」開始建置）';
      const note = step === 0 ? '' : lines()[step - 1].note || '';
      $('.m2l-note', el).innerHTML = note ? md(note) : '';
    }
    const player = m2Player(el, () => lines().length + 1, (step) => { drawLines(step); drawLog(step); });
    function drawEdits() {
      const edits = props.variants[vi].edits || [];
      $('.m2l-edits', el).innerHTML = edits.map((ed) => `<button type="button" class="btn small nb-press" data-edit="${ed.line}" aria-pressed="${changed === ed.line}">${esc(ed.label)}</button>`).join('');
    }
    function reset() {
      player.stop();
      drawEdits();
      drawSummary();
      player.go(lines().length);
    }
    el.addEventListener('click', (e) => {
      const v = e.target.closest('[data-var]');
      if (v) {
        vi = Number(v.dataset.var);
        changed = null;
        $$('[data-var]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === v)));
        reset();
        return;
      }
      const pick = e.target.closest('[data-line], [data-edit]');
      if (!pick) return;
      const line = Number(pick.dataset.line ?? pick.dataset.edit);
      changed = changed === line ? null : line;
      reset();
    });
    reset();
  },
};

/* ---------- m2size：比較幾種建法的最終 image 大小（堆疊長條），選一個看裡面裝了什麼 ---------- */
// props: { title?, unit?, builds: [{ label, parts: [{ label, mb, color }], inside: [文字], note? }], caption? }
Widgets.m2size = {
  render(props) {
    const max = Math.max(...props.builds.map((b) => b.parts.reduce((s, p) => s + p.mb, 0)));
    return `<div class="jw m2s">
      <div class="jw-head"><span class="label" style="--chip:var(--m3)">大小</span><span class="grow">${esc(props.title || '同一個程式，四種建法')}</span></div>
      <div class="m2s-bars" role="group" aria-label="選一種建法">${props.builds.map((b, i) => {
        const total = b.parts.reduce((s, p) => s + p.mb, 0);
        return `<button type="button" class="m2s-row" data-build="${i}" aria-pressed="${i === 0}">
          <span class="m2s-label">${esc(b.label)}</span>
          <span class="m2s-track" aria-hidden="true">${b.parts.map((p) => `<span class="m2s-seg" style="width:${(p.mb / max) * 100}%;background:var(--${p.color})"></span>`).join('')}</span>
          <span class="m2s-total mono">${total.toFixed(1)} ${esc(props.unit || 'MB')}</span>
        </button>`;
      }).join('')}</div>
      <div class="m2s-detail" aria-live="polite"></div>
      ${props.caption ? `<p class="jw-note">${md(props.caption)}</p>` : ''}
    </div>`;
  },
  hydrate(el, props) {
    function show(i) {
      const b = props.builds[i];
      $$('[data-build]', el).forEach((x) => x.setAttribute('aria-pressed', String(Number(x.dataset.build) === i)));
      $('.m2s-detail', el).innerHTML = `<div class="m2s-parts">${b.parts.map((p) => `<span class="m2s-chip"><i style="background:var(--${p.color})"></i>${esc(p.label)}：${p.mb} ${esc(props.unit || 'MB')}</span>`).join('')}</div>
        <ul class="m2s-inside">${b.inside.map((t) => `<li>${md(t)}</li>`).join('')}</ul>${b.note ? `<p class="jw-note">${md(b.note)}</p>` : ''}`;
    }
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-build]'); if (b) show(Number(b.dataset.build)); });
    show(0);
  },
};

/* ---------- m3volume：資料寫在哪裡？刪掉容器、重建容器、刪掉 volume 之後還在不在 ---------- */
// props: { title?, modes: [{ id: 'none'|'volume'|'bind', label, run }], rmVolume, image }
Widgets.m3volume = {
  render(props) {
    return `<div class="jw m3v">
      <div class="jw-head"><span class="label" style="--chip:var(--m3)">模擬</span><span class="grow">${esc(props.title || '容器刪了，資料還在嗎？')}</span></div>
      <div class="jw-row" role="group" aria-label="資料存放方式">${props.modes.map((m, i) => `<button type="button" class="btn small nb-press" data-mode="${i}" aria-pressed="${i === 0}">${esc(m.label)}</button>`).join('')}</div>
      <div class="m3v-boxes">
        <div class="m3v-box" data-box="container"><strong>容器 <span class="mono">db</span></strong><small class="m3v-state"></small><div class="m3v-items"></div></div>
        <div class="m3v-box" data-box="volume"><strong>volume <span class="mono">pgdata</span></strong><small>Docker 管理的位置</small><div class="m3v-items"></div></div>
        <div class="m3v-box" data-box="host"><strong>主機資料夾 <span class="mono">./pgdata</span></strong><small>你看得到的資料夾</small><div class="m3v-items"></div></div>
      </div>
      <div class="jw-row" role="group" aria-label="操作">
        <button type="button" class="btn small primary nb-press" data-act="write">寫入一筆訂單</button>
        <button type="button" class="btn small nb-press" data-act="rm">刪除容器</button>
        <button type="button" class="btn small nb-press" data-act="run">重新建立容器</button>
        <button type="button" class="btn small nb-press" data-act="rmvol">刪除 volume</button>
      </div>
      <pre class="m3v-log mono" tabindex="0" aria-label="執行過的指令（示意）" aria-live="polite"></pre>
      <p class="jw-note m3v-note" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    let mode = 0;
    let s;
    function fresh() {
      const m = props.modes[mode];
      s = { alive: true, layer: [], volume: [], host: [], hasVolume: m.id === 'volume', next: 1, log: [`$ ${m.run}`] };
    }
    const where = () => props.modes[mode].id === 'none' ? 'layer' : props.modes[mode].id === 'volume' ? 'volume' : 'host';
    function draw(note) {
      const id = props.modes[mode].id;
      const chips = (arr) => arr.length ? arr.map((n) => `<span class="m3v-chip">訂單 #${n}</span>`).join('') : '<span class="m3v-empty">（空）</span>';
      const box = (name) => $(`[data-box="${name}"]`, el);
      box('container').dataset.off = String(!s.alive);
      $('.m3v-state', el).textContent = s.alive ? (id === 'none' ? '資料寫在容器自己的可寫層' : `掛載 ${id === 'volume' ? 'pgdata' : './pgdata'} → /var/lib/postgresql`) : '已刪除';
      $('.m3v-items', box('container')).innerHTML = s.alive ? chips(id === 'none' ? s.layer : s[where()]) : '<span class="m3v-empty">（容器不存在）</span>';
      box('volume').dataset.off = String(id !== 'volume' || !s.hasVolume);
      $('.m3v-items', box('volume')).innerHTML = id === 'volume' && s.hasVolume ? chips(s.volume) : '<span class="m3v-empty">（沒有使用）</span>';
      box('host').dataset.off = String(id !== 'bind');
      $('.m3v-items', box('host')).innerHTML = id === 'bind' ? chips(s.host) : '<span class="m3v-empty">（沒有使用）</span>';
      $('[data-act="write"]', el).disabled = !s.alive;
      $('[data-act="rm"]', el).disabled = !s.alive;
      $('[data-act="run"]', el).disabled = s.alive;
      $('[data-act="rmvol"]', el).disabled = id !== 'volume' || !s.hasVolume;
      $('.m3v-log', el).textContent = s.log.join('\n');
      $('.m3v-log', el).scrollTop = 1e6;
      $('.m3v-note', el).innerHTML = md(note || '');
    }
    function act(a) {
      const m = props.modes[mode];
      if (a === 'write') {
        s[where()].push(s.next);
        s.log.push(`（容器裡的 PostgreSQL 寫入訂單 #${s.next}）`);
        s.next += 1;
        return draw(where() === 'layer' ? '資料寫進容器的可寫層：容器活著時看得到，容器刪掉就跟著消失。' : `資料寫進${where() === 'volume' ? ' volume' : '主機資料夾'}，不在容器裡。`);
      }
      if (a === 'rm') {
        s.alive = false;
        s.layer = [];
        s.log.push('$ docker rm -f db');
        return draw(m.id === 'none' ? '容器刪掉，可寫層跟著刪掉：訂單全部不見。' : `容器刪掉了，但資料在${m.id === 'volume' ? ' volume' : '主機資料夾'}裡，沒有受影響。`);
      }
      if (a === 'run') {
        s.alive = true;
        if (m.id === 'volume' && !s.hasVolume) { s.hasVolume = true; s.volume = []; }
        s.log.push(`$ ${m.run}`);
        const seen = m.id === 'none' ? 0 : s[where()].length;
        return draw(m.id === 'none' ? '新容器從 image 重新開始，可寫層是空的。' : `新容器掛上同一個${m.id === 'volume' ? ' volume' : '資料夾'}，看到原本的 ${seen} 筆訂單。`);
      }
      if (a === 'rmvol') {
        if (s.alive) {
          s.log.push(`$ ${props.rmVolume}`, 'Error：volume 還在被容器 db 使用（示意）');
          return draw('還有容器在用的 volume 刪不掉。要先刪容器，再刪 volume。');
        }
        s.hasVolume = false;
        s.volume = [];
        s.log.push(`$ ${props.rmVolume}`);
        return draw('volume 刪掉，資料才真的沒了。再建立容器時，`-v pgdata:...` 會建立一個新的空 volume。');
      }
      return undefined;
    }
    el.addEventListener('click', (e) => {
      const md0 = e.target.closest('[data-mode]');
      if (md0) {
        mode = Number(md0.dataset.mode);
        $$('[data-mode]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === md0)));
        fresh();
        draw('換了存放方式，重新開始。先寫入幾筆，再刪除容器、重新建立。');
        return;
      }
      const b = e.target.closest('[data-act]');
      if (b) act(b.dataset.act);
    });
    fresh();
    draw('先寫入幾筆，再刪除容器、重新建立，看資料還在不在。');
  },
};

/* ---------- m3net：從哪裡連、連哪個位址，連得到嗎？ ---------- */
// props: { title?, setup, froms: [{ label }], targets: [{ label }], results: [[{ ok, why }]]（froms × targets） }
Widgets.m3net = {
  render(props) {
    return `<div class="jw m3n">
      <div class="jw-head"><span class="label" style="--chip:var(--m6)">連線</span><span class="grow">${esc(props.title || '從哪裡連、連哪個位址？')}</span></div>
      ${props.setup ? `<p class="jw-note">${md(props.setup)}</p>` : ''}
      <div class="m3n-group"><span class="m3n-cap">從哪裡連</span><div class="jw-row" role="group" aria-label="從哪裡連">${props.froms.map((f, i) => `<button type="button" class="btn small nb-press" data-from="${i}" aria-pressed="${i === 0}">${esc(f.label)}</button>`).join('')}</div></div>
      <div class="m3n-group"><span class="m3n-cap">連哪個位址</span><div class="jw-row" role="group" aria-label="連哪個位址">${props.targets.map((t, i) => `<button type="button" class="btn small nb-press mono" data-to="${i}" aria-pressed="${i === 0}">${esc(t.label)}</button>`).join('')}</div></div>
      <div class="m3n-res" aria-live="polite"></div>
    </div>`;
  },
  hydrate(el, props) {
    let from = 0;
    let to = 0;
    function draw() {
      const r = props.results[from][to];
      $$('[data-from]', el).forEach((x) => x.setAttribute('aria-pressed', String(Number(x.dataset.from) === from)));
      $$('[data-to]', el).forEach((x) => x.setAttribute('aria-pressed', String(Number(x.dataset.to) === to)));
      const res = $('.m3n-res', el);
      res.dataset.ok = String(r.ok);
      res.innerHTML = `<strong>${r.ok ? '✓ 連得到' : '✗ 連不到'}</strong><span>${md(r.why)}</span>`;
    }
    el.addEventListener('click', (e) => {
      const f = e.target.closest('[data-from]');
      const t = e.target.closest('[data-to]');
      if (f) from = Number(f.dataset.from);
      if (t) to = Number(t.dataset.to);
      if (f || t) draw();
    });
    draw();
  },
};

/* ---------- m3compose：docker compose up 的啟動順序，逐步看每個服務的狀態 ---------- */
// props: { title?, services: [名稱], scenarios: [{ label, steps: [{ t, states: { 服務: 'created'|'starting'|'healthy'|'running'|'unhealthy'|'exited'|'restarting'|'' }, log, note }] }] }
const M3_STATE_TEXT = { '': '尚未建立', created: '已建立', starting: '啟動中', healthy: '健康', running: '執行中', unhealthy: '不健康', exited: '已結束', restarting: '重啟中' };
Widgets.m3compose = {
  render(props) {
    return `<div class="jw m3c" tabindex="0" aria-label="Compose 啟動順序逐步播放，可用左右方向鍵切換步驟">
      <div class="jw-head"><span class="label" style="--chip:var(--m5)">啟動</span><span class="grow">${esc(props.title || 'docker compose up 的時候發生什麼事')}</span></div>
      <div class="jw-row" role="group" aria-label="設定寫法">${props.scenarios.map((sc, i) => `<button type="button" class="btn small nb-press" data-sc="${i}" aria-pressed="${i === 0}">${esc(sc.label)}</button>`).join('')}</div>
      <div class="m3c-svcs">${props.services.map((name) => `<div class="m3c-svc" data-svc="${esc(name)}"><span class="mono">${esc(name)}</span><strong class="m3c-st"></strong></div>`).join('')}</div>
      <p class="m3c-time mono" aria-live="polite"></p>
      <pre class="m3c-log mono" tabindex="0" aria-label="事件紀錄（示意）"></pre>
      ${stepperControls('啟動順序播放控制')}
      <p class="jw-note m3c-note" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    let sc = 0;
    const steps = () => props.scenarios[sc].steps;
    function draw(step) {
      const cur = steps()[step];
      props.services.forEach((name) => {
        const st = cur.states[name] || '';
        const box = $(`[data-svc="${name}"]`, el);
        box.dataset.state = st || 'none';
        $('.m3c-st', box).textContent = M3_STATE_TEXT[st] || st;
      });
      $('.m3c-time', el).textContent = `步驟 ${step + 1} / ${steps().length}　時間 ${cur.t}`;
      $('.m3c-log', el).textContent = steps().slice(0, step + 1).map((x) => `${x.t.padStart(4)}  ${x.log}`).join('\n');
      $('.m3c-log', el).scrollTop = 1e6;
      $('.m3c-note', el).innerHTML = md(cur.note || '');
    }
    const player = m2Player(el, () => steps().length, draw, { interval: 1500 });
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-sc]');
      if (!b) return;
      sc = Number(b.dataset.sc);
      $$('[data-sc]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      player.stop();
      player.go(0);
    });
    player.go(0);
  },
};

/* ---------- 模組 6、7 共用：可換資料的逐步播放（關卡數會隨選項改變） ---------- */
function m6FrameStepper(el, draw, interval) {
  let frames = 1;
  let step = 0;
  let timer = null;
  const playBtn = $('[data-step="play"]', el);
  const reduced = prefersReducedMotion();
  if (reduced) {
    playBtn.disabled = true;
    playBtn.textContent = '自動播放已關閉';
    playBtn.title = '系統開啟了「減少動態效果」，請用「下一步」逐步觀看';
  }
  function sync() {
    $('[data-step="prev"]', el).disabled = step <= 0;
    $('[data-step="next"]', el).disabled = step >= frames - 1;
  }
  function stop() {
    window.clearInterval(timer);
    timer = null;
    if (!reduced) playBtn.textContent = '▶ 播放';
  }
  function go(to) {
    step = Math.min(Math.max(to, 0), frames - 1);
    draw(step);
    sync();
  }
  function play() {
    if (timer) { stop(); return; }
    if (step >= frames - 1) go(0);
    playBtn.textContent = '❚❚ 暫停';
    timer = window.setInterval(() => {
      if (step >= frames - 1 || !document.body.contains(el)) { stop(); return; }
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
    if (a === 'reset') go(0);
  });
  el.addEventListener('keydown', (e) => {
    if (!e.target.closest('.tw-controls')) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); stop(); go(step + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); stop(); go(step - 1); }
  });
  window.addEventListener('hashchange', stop, { once: true });
  return {
    load(count) { stop(); frames = count; go(0); },
    stop,
  };
}

/* ---------- m6ci：一次 workflow 執行，逐步看每個 step 做了什麼、產生哪些 tag、推了什麼
   props: { steps: [{ id, name }], events: [{ label, trigger, skip: [stepId], tags: [], notes: { stepId: text } }] } ---------- */
Widgets.m6ci = {
  render(props) {
    return `<div class="jw m6ci">
      <div class="jw-head"><span class="label" style="--chip:var(--m6)">模擬</span><span class="grow">選一種觸發事件，逐步看 workflow 跑過每個 step</span></div>
      <div class="chip-row" role="group" aria-label="觸發事件">${props.events.map((ev, i) => `<button type="button" class="btn small nb-press" data-ev="${i}" aria-pressed="${i === 0}">${esc(ev.label)}</button>`).join('')}</div>
      <ol class="m6ci-steps" aria-label="workflow 的 step">${props.steps.map((s) => `<li class="m6ci-step" data-sid="${esc(s.id)}"><span class="m6ci-name">${esc(s.name)}</span><span class="m6ci-st"></span></li>`).join('')}</ol>
      <div class="m6ci-out">
        <div><span class="m6ci-k">產生的 tag</span><div class="m6ci-tags" data-out="tags"></div></div>
        <div><span class="m6ci-k">GHCR 上多了</span><div class="m6ci-tags" data-out="pushed"></div></div>
      </div>
      ${stepperControls('workflow 播放控制')}
      <p class="tw-note" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    let ev = props.events[0];
    const items = $$('.m6ci-step', el);
    const ids = props.steps.map((s) => s.id);
    const tagIdx = ids.indexOf('meta');
    const pushIdx = ids.indexOf('build');
    function chips(list) { return list.length ? list.map((t) => `<code class="m6ci-tag">${esc(t)}</code>`).join('') : '<span class="m6ci-none">（還沒有）</span>'; }
    function draw(step) {
      items.forEach((li, i) => {
        const id = ids[i];
        const skipped = ev.skip.includes(id);
        let state = '等待';
        let cls = '';
        if (i < step) { state = skipped ? '略過' : '完成 ✓'; cls = skipped ? 'is-skip' : 'is-done'; }
        if (i === step) { state = skipped ? '略過' : '執行中…'; cls = skipped ? 'is-skip' : 'is-run'; }
        li.className = `m6ci-step ${cls}`;
        $('.m6ci-st', li).textContent = state;
      });
      $('[data-out="tags"]', el).innerHTML = chips(step >= tagIdx ? ev.tags : []);
      const pushed = step > pushIdx && !ev.skip.includes('push') ? ev.tags.map((t) => `${props.image}:${t}`) : [];
      $('[data-out="pushed"]', el).innerHTML = step > pushIdx && ev.skip.includes('push') ? '<span class="m6ci-none">不推送（只建置，確認建得起來）</span>' : chips(pushed);
      const id = ids[Math.min(step, ids.length - 1)];
      const label = step >= ids.length ? '完成' : props.steps[step].name;
      const note = step >= ids.length ? ev.done : (ev.notes[id] || props.steps[step].note);
      $('.tw-note', el).innerHTML = `<span class="step">${esc(ev.trigger)}｜${esc(label)}</span>${md(note)}`;
    }
    const stepper = m6FrameStepper(el, draw, 1800);
    stepper.load(ids.length + 1);
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ev]');
      if (!b) return;
      ev = props.events[Number(b.dataset.ev)];
      $$('[data-ev]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      stepper.load(ids.length + 1);
    });
  },
};

/* ---------- m6deploy：重建、滾動、藍綠三種部署，新版健康或壞掉時，流量與容器怎麼變
   props: {}（劇本寫在元件裡） ---------- */
const M6_STATE_TEXT = { up: '健康', starting: '啟動中', fail: '健康檢查失敗', stopped: '已停止', idle: '待命' };
function m6Slot(ver, state, name) { return { ver, state, name }; }
function m6Frames(mode, isGood) {
  const f = [];
  const add = (slots, traffic, note) => f.push({ slots, traffic, note });
  if (mode === 'recreate') {
    const names = ['app-1', 'app-2', 'app-3'];
    const all = (ver, state) => names.map((n) => m6Slot(ver, state, n));
    add(all('v1', 'up'), { v1: 100 }, '三個容器都跑 v1，流量全部由 v1 處理。');
    add(all('v1', 'stopped'), { none: 100 }, '先停掉全部舊容器。從這一刻起，使用者只會看到錯誤頁：**停機開始**。');
    add(all('v2', 'starting'), { none: 100 }, '用新 image 建出三個 v2 容器，等它們啟動、通過健康檢查。這段時間仍然停機。');
    if (isGood) {
      add(all('v2', 'up'), { v2: 100 }, 'v2 健康，流量恢復。停機時間＝停舊＋啟新＋健康檢查，通常幾秒到幾十秒。');
    } else {
      add(all('v2', 'fail'), { none: 100 }, 'v2 健康檢查失敗。舊容器已經刪了，服務整個掛著。');
      add(all('v1', 'starting'), { none: 100 }, '回滾：用上一個 tag 重新建 v1 容器。停機時間繼續累加。');
      add(all('v1', 'up'), { v1: 100 }, '回到 v1。整段停機包含「發現壞了」與「回滾」的時間，是三種做法裡最長的。');
    }
    return f;
  }
  if (mode === 'rolling') {
    const s = [m6Slot('v1', 'up', 'app-1'), m6Slot('v1', 'up', 'app-2'), m6Slot('v1', 'up', 'app-3')];
    const snap = () => s.map((x) => ({ ...x }));
    const share = () => {
      const live = s.filter((x) => x.state === 'up');
      const v2 = live.filter((x) => x.ver === 'v2').length;
      return live.length ? { v1: Math.round(((live.length - v2) / live.length) * 100), v2: Math.round((v2 / live.length) * 100) } : { none: 100 };
    };
    add(snap(), share(), '三個容器都跑 v1。滾動部署一次只換一個。');
    if (!isGood) {
      s[0] = m6Slot('v2', 'starting', 'app-1');
      add(snap(), share(), '把 app-1 換成 v2。啟動中的容器不接流量，其他兩個 v1 繼續服務，容量暫時少三分之一。');
      s[0] = m6Slot('v2', 'fail', 'app-1');
      add(snap(), share(), 'app-1 的健康檢查失敗。滾動部署在這裡停下，不再往下換。');
      s[0] = m6Slot('v1', 'up', 'app-1');
      add(snap(), share(), '回滾：app-1 換回 v1。使用者沒有遇到停機，只是有一段時間容量變少。');
      return f;
    }
    for (let i = 0; i < 3; i += 1) {
      s[i] = m6Slot('v2', 'starting', `app-${i + 1}`);
      add(snap(), share(), `把 app-${i + 1} 換成 v2，啟動中不接流量。${i === 0 ? '其他容器繼續服務。' : ''}`);
      s[i] = m6Slot('v2', 'up', `app-${i + 1}`);
      add(snap(), share(), i < 2 ? `app-${i + 1} 通過健康檢查，開始接流量。這段時間 v1 與 v2 同時在線，同一個使用者連續兩個請求可能落在不同版本。` : '全部換成 v2，沒有停機。代價是部署期間新舊版本並存。');
    }
    return f;
  }
  const blue = (ver, state) => m6Slot(ver, state, '藍（blue）');
  const green = (ver, state) => m6Slot(ver, state, '綠（green）');
  add([blue('v1', 'up'), green(null, 'stopped')], { v1: 100 }, '藍色環境跑 v1，反向代理把流量全部送到藍色。');
  add([blue('v1', 'up'), green('v2', 'starting')], { v1: 100 }, '在綠色環境啟動 v2。代理還沒切，使用者完全感覺不到。');
  if (!isGood) {
    add([blue('v1', 'up'), green('v2', 'fail')], { v1: 100 }, '綠色的健康檢查失敗。代理從頭到尾沒切過去，**使用者零影響**。');
    add([blue('v1', 'up'), green(null, 'stopped')], { v1: 100 }, '停掉綠色、通知人去看日誌。這是藍綠最大的好處：壞掉的版本根本沒接過流量。');
    return f;
  }
  add([blue('v1', 'up'), green('v2', 'up')], { v1: 100 }, '綠色通過健康檢查。也可以在這一步用內部網址先手動點一輪。');
  add([blue('v1', 'idle'), green('v2', 'up')], { v2: 100 }, '改代理設定、重新載入：流量一次切到綠色。藍色不刪，保持待命。');
  add([blue('v1', 'idle'), green('v2', 'up')], { v2: 100 }, '上線後發現問題時，回滾＝把代理切回藍色，幾秒內完成。觀察一段時間沒問題，再停掉藍色。');
  return f;
}
Widgets.m6deploy = {
  render() {
    return `<div class="jw m6dp">
      <div class="jw-head"><span class="label" style="--chip:var(--m6)">模擬</span><span class="grow">選部署方式與新版本的狀況，逐步看流量去哪裡</span></div>
      <div class="chip-row" role="group" aria-label="部署方式">
        <button type="button" class="btn small nb-press" data-mode="recreate" aria-pressed="true">重建（先停再啟）</button>
        <button type="button" class="btn small nb-press" data-mode="rolling" aria-pressed="false">滾動</button>
        <button type="button" class="btn small nb-press" data-mode="bluegreen" aria-pressed="false">藍綠</button>
      </div>
      <div class="chip-row" role="group" aria-label="新版本的狀況">
        <button type="button" class="btn small nb-press" data-good="1" aria-pressed="true">v2 正常</button>
        <button type="button" class="btn small nb-press" data-good="0" aria-pressed="false">v2 有 bug</button>
      </div>
      <div class="m6dp-proxy">反向代理：收到的請求送往 ↓</div>
      <div class="m6dp-traffic" aria-hidden="true"><span class="m6dp-bar" data-v="v1"></span><span class="m6dp-bar" data-v="v2"></span><span class="m6dp-bar" data-v="none"></span></div>
      <p class="m6dp-share" aria-live="polite"></p>
      <div class="m6dp-slots"></div>
      ${stepperControls('部署播放控制')}
      <p class="tw-note" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el) {
    let mode = 'recreate';
    let isGood = true;
    let frames = [];
    function draw(step) {
      const fr = frames[step];
      const t = { v1: 0, v2: 0, none: 0, ...fr.traffic };
      ['v1', 'v2', 'none'].forEach((k) => { $(`.m6dp-bar[data-v="${k}"]`, el).style.flexGrow = String(t[k]); });
      const parts = [];
      if (t.v1) parts.push(`v1 ${t.v1}%`);
      if (t.v2) parts.push(`v2 ${t.v2}%`);
      if (t.none) parts.push(`無法服務 ${t.none}%`);
      $('.m6dp-share', el).textContent = `流量：${parts.join('，')}`;
      $('.m6dp-slots', el).innerHTML = fr.slots.map((s) => `<div class="m6dp-slot is-${s.state}${s.ver ? ` ver-${s.ver}` : ''}"><span class="m6dp-name">${esc(s.name)}</span><strong>${s.ver || '（空）'}</strong><span>${M6_STATE_TEXT[s.state]}</span></div>`).join('');
      $('.tw-note', el).innerHTML = `<span class="step">第 ${step + 1} / ${frames.length} 步</span>${md(fr.note)}`;
    }
    const stepper = m6FrameStepper(el, draw, 2000);
    function load() { frames = m6Frames(mode, isGood); stepper.load(frames.length); }
    el.addEventListener('click', (e) => {
      const m = e.target.closest('[data-mode]');
      const g = e.target.closest('[data-good]');
      if (m) { mode = m.dataset.mode; $$('[data-mode]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === m))); load(); }
      if (g) { isGood = g.dataset.good === '1'; $$('[data-good]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === g))); load(); }
    });
    load();
  },
};

/* ---------- m7harden：選基底 image 與執行設定，看「攻擊者拿到程式執行權之後」還能做什麼
   props: { bases: [{ id, label, shell, pkg, tools }] } ---------- */
const M7_HARDEN_OPTS = [
  { id: 'nonroot', label: '非 root 使用者（USER）', on: false },
  { id: 'readonly', label: '唯讀檔案系統（read_only）', on: false },
  { id: 'capdrop', label: '移除全部 capabilities（cap_drop: ALL）', on: false },
  { id: 'nnp', label: '禁止提權（no-new-privileges）', on: false },
  { id: 'sock', label: '掛載 /var/run/docker.sock', on: false },
];
function m7HardenRows(base, o) {
  const rows = [];
  rows.push([!base.shell, '開一個 shell 到處看', base.shell ? `${base.label} 裡有 \`${base.shell}\`` : '最終 image 裡沒有 shell']);
  rows.push([!base.pkg || o.nonroot, '用套件管理器裝工具', !base.pkg ? '沒有套件管理器' : o.nonroot ? `有 \`${base.pkg}\`，但非 root 不能安裝系統套件` : `root ＋ \`${base.pkg}\`：想裝什麼就裝什麼`]);
  rows.push([!base.tools, '用現成工具下載、外傳資料', base.tools ? `內建 ${base.tools}` : '沒有 curl、wget 這類工具']);
  rows.push([o.readonly || o.nonroot, '改寫 /app 裡的程式碼', o.readonly ? '整個檔案系統唯讀' : o.nonroot ? '程式檔屬於 root，非 root 改不動（COPY 時沒有 --chown 的話）' : 'root 可以改寫任何檔案，重啟前都有效']);
  rows.push([o.nnp, '利用 setuid 程式提升權限', o.nnp ? 'no-new-privileges 擋住' : o.nonroot ? '仍有機會：image 裡有 setuid 程式時' : '已經是 root，不用提權']);
  rows.push([o.capdrop || o.nonroot, '用核心能力（例如原始網路封包）', o.capdrop ? '全部 capabilities 已移除' : o.nonroot ? '非 root 行程預設沒有有效的 capabilities' : 'root 保有 Docker 預設給的一組 capabilities']);
  rows.push([!o.sock, '控制整台主機的 Docker', o.sock ? '拿到 docker.sock 就能開特權容器，等於主機 root' : '沒有掛 docker.sock']);
  return rows;
}
Widgets.m7harden = {
  render(props) {
    return `<div class="jw m7hd">
      <div class="jw-head"><span class="label" style="--chip:var(--m7)">檢查器</span><span class="grow">假設程式有漏洞、攻擊者能在容器裡執行指令</span></div>
      <div class="chip-row" role="group" aria-label="最終 image 的基底">${props.bases.map((b, i) => `<button type="button" class="btn small nb-press" data-base="${i}" aria-pressed="${i === 0}">${esc(b.label)}</button>`).join('')}</div>
      <fieldset class="m7hd-opts"><legend>執行設定</legend>${M7_HARDEN_OPTS.map((o) => `<label><input type="checkbox" data-opt="${o.id}"${o.on ? ' checked' : ''}> ${esc(o.label)}</label>`).join('')}</fieldset>
      <p class="m7hd-score" aria-live="polite"></p>
      <ul class="m7hd-rows"></ul>
    </div>`;
  },
  hydrate(el, props) {
    let base = props.bases[0];
    const o = Object.fromEntries(M7_HARDEN_OPTS.map((x) => [x.id, x.on]));
    function draw() {
      const rows = m7HardenRows(base, o);
      const blocked = rows.filter((r) => r[0]).length;
      $('.m7hd-score', el).textContent = `擋住 ${blocked} / ${rows.length} 件事${o.sock ? '；但掛了 docker.sock，其他設定都可能被繞過' : ''}`;
      $('.m7hd-rows', el).innerHTML = rows.map(([ok, what, why]) => `<li class="${ok ? 'is-ok' : 'is-bad'}"><span class="m7hd-mark">${ok ? '✓ 擋住' : '✗ 做得到'}</span><span><strong>${esc(what)}</strong>：${md(why)}</span></li>`).join('');
    }
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-base]');
      if (!b) return;
      base = props.bases[Number(b.dataset.base)];
      $$('[data-base]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      draw();
    });
    el.addEventListener('change', (e) => {
      const c = e.target.closest('[data-opt]');
      if (!c) return;
      o[c.dataset.opt] = c.checked;
      draw();
    });
    draw();
  },
};

/* ---------- m4env：同一個變數在好幾個地方都有設，容器裡最後拿到哪個值（模組 4-1） ---------- */
// props: { name, sources: [{ id, label, code, value, group?, note }]（由高到低排列）, on: [id] }
Widgets.m4env = {
  render(props) {
    return `<div class="jw m4e">
      <div class="jw-head"><span class="label" style="--chip:var(--m4)">優先順序</span><span class="grow">${esc(props.title || '開關每個來源，看容器裡的值')}</span></div>
      <ol class="m4e-list">${props.sources.map((s) => `<li><button type="button" class="btn small nb-press m4e-src" data-src="${esc(s.id)}" aria-pressed="false"><span class="m4e-lbl">${esc(s.label)}</span><code>${esc(s.code)}</code></button></li>`).join('')}</ol>
      <div class="m4e-out" aria-live="polite"></div>
    </div>`;
  },
  hydrate(el, props) {
    const on = new Set(props.on || []);
    function draw() {
      $$('[data-src]', el).forEach((b) => b.setAttribute('aria-pressed', String(on.has(b.dataset.src))));
      const active = props.sources.filter((s) => on.has(s.id));
      const winner = active.find((s) => s.value != null);
      const ignored = active.filter((s) => s !== winner);
      const head = winner
        ? `<p class="m4e-val">容器裡：<code>${esc(props.name)}=${esc(winner.value)}</code></p><p>${md(`來自「${winner.label}」。${winner.note}`)}</p>`
        : `<p class="m4e-val">容器裡：沒有 <code>${esc(props.name)}</code></p><p>${md('沒有任何來源把它放進容器，程式要自己給預設值，或在啟動時報錯。')}</p>`;
      const rest = ignored.length ? `<ul>${ignored.map((s) => `<li>${md(`「${s.label}」${s.value == null ? '：' : `設了 \`${s.value}\`，但被蓋過去。`}${s.value == null ? s.note : ''}`)}</li>`).join('')}</ul>` : '';
      $('.m4e-out', el).innerHTML = head + rest;
    }
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-src]');
      if (!b) return;
      const s = props.sources.find((x) => x.id === b.dataset.src);
      if (on.has(s.id)) on.delete(s.id);
      else {
        on.add(s.id);
        if (s.group) props.sources.forEach((x) => { if (x !== s && x.group === s.group) on.delete(x.id); });
      }
      draw();
    });
    draw();
  },
};

/* ---------- m4health：健康檢查與重啟策略，逐步看容器狀態（模組 4-2） ---------- */
const M4H_POLICIES = ['no', 'on-failure', 'always', 'unless-stopped'];
const M4H_STATUS = ['created', 'running', 'restarting', 'exited'];
const M4H_HEALTH = ['starting', 'healthy', 'unhealthy'];
/* 依策略組出每一步的狀態；文字對應 Docker 官方文件的重啟規則 */
function m4hSteps(policy) {
  const restarts = policy !== 'no';
  const steps = [
    { status: 'running', health: 'starting', fails: 0, delay: '', log: `docker run -d --restart ${policy} --name api orders-api:1.4.0`, note: '容器建立後立刻啟動。健康狀態從 starting 開始，start-period 內的失敗不算數。' },
    { status: 'running', health: 'healthy', fails: 0, delay: '', log: 'health check：GET /healthz → 200', note: '第一次檢查通過，變成 healthy。之後每隔 interval（預設 30 秒）檢查一次。' },
    { status: 'running', health: 'healthy', fails: 1, delay: '', log: 'health check：逾時 3 秒，沒有回應', note: '程式卡死了：行程還在，但 /healthz 不回應。連續失敗 1 次，還沒到 retries=3，狀態仍是 healthy。' },
    { status: 'running', health: 'healthy', fails: 2, delay: '', log: 'health check：逾時 3 秒，沒有回應', note: '連續失敗 2 次。卡死的程式還占著記憶體，使用者的請求一直等不到回應。' },
    { status: 'running', health: 'unhealthy', fails: 3, delay: '', log: 'health check：逾時 3 秒 → unhealthy', note: '連續 3 次失敗，標成 **unhealthy**。容器狀態仍是 running：單機 Docker 不會因為 unhealthy 重啟，四種策略在這一步都一樣。' },
  ];
  steps.push(restarts
    ? { status: 'restarting', health: '', fails: 0, delay: '100 ms', log: '行程結束：exit code 1', note: '行程終於崩潰，以 exit code 1 結束。策略生效：等 100 毫秒後重啟。' }
    : { status: 'exited', health: '', fails: 0, delay: '', log: '行程結束：exit code 1', note: '`restart: no`：容器停在 exited，直到有人手動 `docker start`。' });
  steps.push(restarts
    ? { status: 'running', health: 'starting', fails: 0, delay: '100 ms', log: '重新啟動：全新的行程', note: '重啟後是全新的行程，健康狀態回到 starting。容器的檔案系統還是同一個，沒有被刪掉重建。' }
    : { status: 'exited', health: '', fails: 0, delay: '', log: '（沒有動作）', note: '沒有策略，什麼都不會發生。半夜崩潰的服務會一直停到隔天早上。' });
  steps.push(restarts
    ? { status: 'restarting', health: '', fails: 0, delay: '200 ms', log: '啟動不到 10 秒又結束：exit code 1', note: '跑不到 10 秒又崩潰，延遲加倍成 200 毫秒。一直失敗會 100、200、400 毫秒往上加，最多 1 分鐘；穩定跑滿 10 秒才重設回 100 毫秒。' }
    : { status: 'exited', health: '', fails: 0, delay: '', log: '（沒有動作）', note: '容器還是停著。' });
  steps.push({ status: 'exited', health: '', fails: 0, delay: '', log: 'docker stop api', note: restarts ? '你手動停止。手動停止會讓策略暫時失效，所以三種會重啟的策略都不會把它拉回來。' : '容器早就停了，`docker stop` 沒有影響。' });
  const bootUp = policy === 'always';
  const bootNote = {
    no: '主機重開、Docker 重新啟動：`no` 不會啟動它。',
    'on-failure': '`on-failure` 只管「行程以非 0 結束」，Docker 本身重新啟動時不會把它帶起來。',
    always: '`always`：Docker 重新啟動時，連你手動停掉的容器也會被啟動。',
    'unless-stopped': '`unless-stopped`：你停掉的就維持停止。沒被你停掉的容器，主機重開後會自動回來；這是自架服務最常用的選擇。',
  }[policy];
  steps.push({ status: bootUp ? 'running' : 'exited', health: bootUp ? 'starting' : '', fails: 0, delay: '', log: '主機重新開機，Docker daemon 啟動', note: bootNote });
  return steps;
}
function m4hChip(x, y, w, text, isOn, color) {
  const look = isOn ? `style="fill:var(--${color})" class="stroke-ink" stroke-width="5"` : 'class="fill-surface stroke-ink" stroke-width="2" stroke-dasharray="6 5"';
  return `<rect x="${x}" y="${y}" width="${w}" height="48" ${look}/><text x="${x + w / 2}" y="${y + 32}" text-anchor="middle" font-size="22" font-weight="${isOn ? 900 : 400}"${isOn ? ' class="on-color"' : ''}>${isOn ? '● ' : ''}${text}</text>`;
}
/* 2 × 2 排列：手機寬度下字級仍夠大 */
const M4H_SLOTS = [[10, 0], [205, 0], [10, 58], [205, 58]];
function m4hSvg(s) {
  const statusColor = { running: 'm3', restarting: 'm4', exited: 'm7', created: 'm2' };
  const healthColor = { starting: 'm2', healthy: 'm3', unhealthy: 'm7' };
  const label = `容器狀態 ${s.status}，健康狀態 ${s.health || '無'}，連續失敗 ${s.fails} 次`;
  const [cx, cy] = M4H_SLOTS[3];
  return `<svg viewBox="0 0 400 310" role="img" aria-label="${esc(label)}">
    <text x="10" y="26" font-size="22" font-weight="900">容器狀態</text>
    ${M4H_STATUS.map((st, i) => m4hChip(M4H_SLOTS[i][0], 38 + M4H_SLOTS[i][1], 185, st, s.status === st, statusColor[st])).join('')}
    <text x="10" y="182" font-size="22" font-weight="900">健康狀態</text>
    ${M4H_HEALTH.map((h, i) => m4hChip(M4H_SLOTS[i][0], 194 + M4H_SLOTS[i][1], 185, h, s.health === h, healthColor[h])).join('')}
    <rect x="${cx}" y="${194 + cy}" width="185" height="48" class="fill-bg stroke-ink" stroke-width="2"/>
    <text x="${cx + 92.5}" y="${194 + cy + 32}" text-anchor="middle" font-size="22" font-weight="900">連續失敗 ${s.fails}/3</text>
  </svg>`;
}
/* 元件本體取得焦點時，左右方向鍵切換步驟 */
function m4StepKeys(el, player, getStep) {
  el.addEventListener('keydown', (e) => {
    if (!e.target.matches('[tabindex="0"]') || e.target.closest('.widget') !== el) return;
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    player.stop();
    player.go(getStep() + (e.key === 'ArrowRight' ? 1 : -1));
  });
}
Widgets.m4health = {
  render(props) {
    return `<div class="jw m4h" tabindex="0" aria-label="健康檢查與重啟策略逐步播放，可用左右方向鍵切換步驟">
      <div class="jw-head"><span class="label" style="--chip:var(--m4)">模擬</span><span class="grow">${esc(props.title || '同一串事件，換一個重啟策略')}</span></div>
      <div class="m4h-pol" role="group" aria-label="重啟策略">${M4H_POLICIES.map((p) => `<button type="button" class="btn small nb-press" data-pol="${p}" aria-pressed="${p === (props.policy || 'unless-stopped')}"><code>${p}</code></button>`).join('')}</div>
      <figure class="figure m4h-fig"></figure>
      <p class="m4h-delay mono" aria-live="polite"></p>
      ${stepperControls('重啟策略播放控制')}
      <p class="tw-note" aria-live="polite"></p>
      <ol class="m4h-log" aria-label="事件紀錄（示意）"></ol>
    </div>`;
  },
  hydrate(el, props) {
    let policy = props.policy || 'unless-stopped';
    let steps = m4hSteps(policy);
    let current = 0;
    function draw(step) {
      current = step;
      const s = steps[step];
      $('.m4h-fig', el).innerHTML = m4hSvg(s);
      $('.m4h-delay', el).textContent = `策略 ${policy}　重啟前等待：${s.delay || '—'}`;
      $('.tw-note', el).innerHTML = `<span class="step">步驟 ${step + 1} / ${steps.length}</span>${md(s.note)}`;
      $('.m4h-log', el).innerHTML = steps.slice(0, step + 1).map((x) => `<li>${esc(x.log)}</li>`).join('');
    }
    const player = makeStepper(el, steps.length, draw, { interval: 2600 });
    m4StepKeys(el, player, () => current);
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-pol]');
      if (!b) return;
      policy = b.dataset.pol;
      steps = m4hSteps(policy);
      $$('[data-pol]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      player.stop();
      player.go(0, false);
    });
  },
};

/* ---------- m5proxy：一個請求經過 DNS、反向代理、TLS 終結到容器（模組 5-2） ---------- */
// props: { steps: [{ at: 'browser'|'mid1'|'caddy'|'mid2'|'app', node, tag, secure, note }] }
const M5P_X = { browser: 6, mid1: 132, caddy: 234, mid2: 335, app: 434 };
function m5pBox(x, y, w, h, title, sub, isOn) {
  const look = isOn ? 'style="fill:var(--m5)" class="stroke-ink" stroke-width="5"' : 'class="fill-surface stroke-ink" stroke-width="3"';
  const ink = isOn ? ' class="on-color"' : '';
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${look}/>`
    + `<text x="${x + w / 2}" y="${y + (sub ? 34 : h / 2 + 9)}" text-anchor="middle" font-size="25" font-weight="900"${ink}>${title}</text>`
    + (sub ? `<text x="${x + w / 2}" y="${y + 64}" text-anchor="middle" font-size="24"${ink}>${sub}</text>` : '');
}
Widgets.m5proxy = {
  render(props) {
    return `<div class="jw m5p" tabindex="0" aria-label="請求經過反向代理逐步播放，可用左右方向鍵切換步驟">
      <div class="jw-head"><span class="label" style="--chip:var(--m5)">動畫</span><span class="grow">${esc(props.title || '一個請求從瀏覽器到容器')}</span></div>
      <figure class="figure"><svg viewBox="0 0 560 226" role="img" aria-label="瀏覽器、Caddy 反向代理、app 容器三個節點，上方有 DNS；封包依步驟在節點間移動，網際網路那段加密，Docker 網路那段是明文 HTTP">
        <defs><marker id="m5p-a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" class="fill-ink"/></marker></defs>
        <g class="m5p-nodes"></g>
        <path d="M125 58 V98" class="stroke-ink" stroke-width="3" fill="none" marker-start="url(#m5p-a)" marker-end="url(#m5p-a)"/>
        <path d="M130 138 H218" class="stroke-ink" stroke-width="3" fill="none" marker-start="url(#m5p-a)" marker-end="url(#m5p-a)"/>
        <path d="M350 138 H428" class="stroke-ink" stroke-width="3" fill="none" stroke-dasharray="8 6" marker-start="url(#m5p-a)" marker-end="url(#m5p-a)"/>
        <text x="175" y="212" text-anchor="middle" font-size="24">網際網路：加密</text>
        <text x="390" y="212" text-anchor="middle" font-size="24">Docker 網路：明文</text>
        <g class="m5p-pkt"><rect x="0" y="6" width="112" height="32" class="stroke-ink" stroke-width="3"/><text x="56" y="30" text-anchor="middle" font-size="22" font-weight="900" class="on-color"></text></g>
      </svg></figure>
      ${stepperControls('請求流程播放控制')}
      <p class="tw-note" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    const pkt = $('.m5p-pkt', el);
    let current = 0;
    function draw(step) {
      current = step;
      const s = props.steps[step];
      $('.m5p-nodes', el).innerHTML = m5pBox(10, 6, 130, 50, 'DNS', '', s.node === 'dns')
        + m5pBox(10, 100, 120, 76, '瀏覽器', '', s.node === 'browser')
        + m5pBox(220, 100, 130, 76, 'Caddy', ':80 :443', s.node === 'caddy')
        + m5pBox(430, 100, 120, 76, 'app', ':3000', s.node === 'app');
      pkt.style.transform = `translate(${M5P_X[s.at]}px, 56px)`;
      $('rect', pkt).style.fill = s.secure ? 'var(--m3)' : 'var(--m4)';
      $('text', pkt).textContent = s.tag;
      $('.tw-note', el).innerHTML = `<span class="step">步驟 ${step + 1} / ${props.steps.length}・${s.secure ? '加密' : '未加密'}</span>${md(s.note)}`;
    }
    const player = makeStepper(el, props.steps.length, draw, { interval: 2800 });
    m4StepKeys(el, player, () => current);
  },
};

/* ---------- 模組 0、1 的互動元件 ---------- */

/* m0drift：勾出兩台電腦哪裡不一樣，看哪些差異容器能消除
   props: { items: [{ label, laptop, server, fix: 'image'|'outside'|'host', why }] } */
const M0_FIX = {
  image: { name: '裝進 image 就一致', chip: 'var(--m3)' },
  outside: { name: '要從外面傳進去', chip: 'var(--m0)' },
  host: { name: '容器也統一不了', chip: 'var(--m7)' },
};
Widgets.m0drift = {
  render(props) {
    return `<div class="jw m0d">
      <div class="jw-head"><span class="label" style="--chip:var(--m0)">檢查器</span><span class="grow">點選兩台電腦不一樣的項目</span></div>
      <div class="m0d-list" role="group" aria-label="環境差異">${props.items.map((it, i) => `<button type="button" class="m0d-item nb-press" data-drift="${i}" aria-pressed="false">
        <strong>${esc(it.label)}</strong><span>筆電：${esc(it.laptop)}</span><span>伺服器：${esc(it.server)}</span></button>`).join('')}</div>
      <div class="m0d-out" aria-live="polite"></div>
    </div>`;
  },
  hydrate(el, props) {
    const picked = new Set();
    const out = $('.m0d-out', el);
    function draw() {
      if (!picked.size) { out.innerHTML = '<p class="jw-note">還沒選。先點你遇過的差異，例如「語言版本」。</p>'; return; }
      out.innerHTML = Object.entries(M0_FIX).map(([key, info]) => {
        const rows = [...picked].map((i) => props.items[i]).filter((it) => it.fix === key);
        if (!rows.length) return '';
        return `<section class="m0d-group"><span class="label" style="--chip:${info.chip}">${esc(info.name)}・${rows.length} 項</span><ul>${rows.map((it) => `<li><strong>${esc(it.label)}</strong>：${md(it.why)}</li>`).join('')}</ul></section>`;
      }).join('');
    }
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-drift]');
      if (!b) return;
      const i = Number(b.dataset.drift);
      if (picked.has(i)) picked.delete(i); else picked.add(i);
      b.setAttribute('aria-pressed', String(picked.has(i)));
      draw();
    });
    draw();
  },
};

/* m0stack：虛擬機、容器、Docker Desktop 三種堆疊，應用數可調
   props: { apps }（預設 3） */
const M0_STACK = {
  vm: { label: '虛擬機', shared: [['硬體', 'neutral'], ['主機作業系統', 'm2'], ['Hypervisor', 'm5']], col: [['客體 OS', 'm6'], ['函式庫', 'm4'], ['App', 'm3']] },
  ctr: { label: '容器', shared: [['硬體', 'neutral'], ['Linux 主機（含核心）', 'm2'], ['Docker Engine', 'm0']], col: [['函式庫', 'm4'], ['App', 'm3']] },
  dd: { label: 'Docker Desktop', shared: [['硬體', 'neutral'], ['macOS 或 Windows', 'm2'], ['虛擬化層', 'm5'], ['一台 Linux 虛擬機', 'm6'], ['Docker Engine', 'm0']], col: [['函式庫', 'm4'], ['App', 'm3']] },
};
function m0StackSvg(mode, apps) {
  const cfg = M0_STACK[mode];
  const W = 560; const x0 = 20; const w = 520; const lh = 46; const gap = 8; const top = 16;
  const rows = cfg.col.length + cfg.shared.length;
  const H = top + rows * (lh + gap) + 8;
  const colW = (w - (apps - 1) * gap) / apps;
  const box = (x, y, bw, label, color) => `<rect x="${x}" y="${y}" width="${bw}" height="${lh}" style="fill:var(--${color})" class="stroke-ink" stroke-width="3"/><text x="${x + bw / 2}" y="${y + lh / 2 + 7}" text-anchor="middle" font-size="18" font-weight="700" class="on-color">${esc(label)}</text>`;
  let svg = '';
  cfg.col.slice().reverse().forEach(([label, color], r) => {
    const y = top + r * (lh + gap);
    for (let a = 0; a < apps; a += 1) svg += box(x0 + a * (colW + gap), y, colW, label === 'App' ? `App ${a + 1}` : label, color);
  });
  cfg.shared.slice().reverse().forEach(([label, color], r) => {
    svg += box(x0, top + (cfg.col.length + r) * (lh + gap), w, label, color);
  });
  const desc = `${cfg.label}的分層：由下往上是${cfg.shared.map((s) => s[0]).join('、')}，上面有 ${apps} 欄，每欄是${cfg.col.map((c) => c[0]).join('、')}`;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(desc)}">${svg}</svg>`;
}
Widgets.m0stack = {
  render(props, id) {
    const apps = props.apps || 3;
    return `<div class="jw m0s">
      <div class="jw-head"><span class="label" style="--chip:var(--m5)">對照</span><span class="grow">切換三種跑法，拉桿改應用數</span></div>
      <div class="chip-row" role="group" aria-label="跑法">${Object.entries(M0_STACK).map(([k, v], i) => `<button type="button" class="btn small nb-press" data-mode="${k}" aria-pressed="${i === 0}">${esc(v.label)}</button>`).join('')}</div>
      <div class="lv-row"><label for="${id}-apps">應用數：<output data-out>${apps}</output> 個</label><input type="range" id="${id}-apps" min="1" max="4" step="1" value="${apps}" data-apps></div>
      <div class="m0s-fig"></div>
      <p class="jw-note m0s-note" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    const v = { mode: 'vm', apps: props.apps || 3 };
    function draw() {
      $('.m0s-fig', el).innerHTML = m0StackSvg(v.mode, v.apps);
      const notes = {
        vm: `${v.apps} 個應用 → ${v.apps} 份完整的客體作業系統，各自有核心、各自開機、各自吃記憶體。`,
        ctr: `${v.apps} 個應用 → 0 份額外作業系統：容器共用主機的 Linux 核心，只各自帶函式庫和程式。`,
        dd: `${v.apps} 個應用 → 1 份額外作業系統：所有容器共用同一台 Linux 虛擬機。應用再多，這台虛擬機還是一台。`,
      };
      $('.m0s-note', el).textContent = notes[v.mode];
      $('[data-out]', el).textContent = v.apps;
    }
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-mode]');
      if (!b) return;
      v.mode = b.dataset.mode;
      $$('[data-mode]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      draw();
    });
    el.addEventListener('input', (e) => { if (e.target.closest('[data-apps]')) { v.apps = Number(e.target.value); draw(); } });
    draw();
  },
};

/* m0tool：依作業系統與用途，列出可以選的 Docker 工具
   props: { tools: [{ name, os: ['win','mac','linux'], paidAt: 'big'|'commercial'|null, license, note }] } */
Widgets.m0tool = {
  render(props) {
    return `<div class="jw m0t">
      <div class="jw-head"><span class="label" style="--chip:var(--m2)">挑工具</span><span class="grow">選你的電腦和用途</span></div>
      <div class="chip-row" role="group" aria-label="作業系統"><button type="button" class="btn small nb-press" data-os="win" aria-pressed="true">Windows 11</button><button type="button" class="btn small nb-press" data-os="mac" aria-pressed="false">macOS</button></div>
      <div class="chip-row" role="group" aria-label="用途"><button type="button" class="btn small nb-press" data-use="personal" aria-pressed="true">個人、學習</button><button type="button" class="btn small nb-press" data-use="small" aria-pressed="false">小公司工作用</button><button type="button" class="btn small nb-press" data-use="big" aria-pressed="false">大公司工作用</button></div>
      <ul class="m0t-list" aria-live="polite"></ul>
      <p class="jw-note">「大公司」指員工 250 人以上，或年營收 1,000 萬美元以上（Docker Desktop 的門檻），也包含政府機關。工具價格與條款查證於 ${esc(SITE.verifiedOn)}。</p>
    </div>`;
  },
  hydrate(el, props) {
    const v = { os: 'win', use: 'personal' };
    function verdict(t) {
      if (t.paidAt === 'commercial' && v.use !== 'personal') return ['要付費', 'var(--m4)'];
      if (t.paidAt === 'big' && v.use === 'big') return ['要付費', 'var(--m4)'];
      return ['免費', 'var(--m3)'];
    }
    function draw() {
      const list = props.tools.filter((t) => t.os.includes(v.os));
      $('.m0t-list', el).innerHTML = list.map((t) => {
        const [word, chip] = verdict(t);
        return `<li><span class="label" style="--chip:${chip}">${word}</span><strong>${esc(t.name)}</strong><span>${esc(t.license)}</span><span>${md(t.note)}</span></li>`;
      }).join('');
    }
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-os], [data-use]');
      if (!b) return;
      const key = b.dataset.os ? 'os' : 'use';
      v[key] = b.dataset[key];
      $$(`[data-${key}]`, el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      draw();
    });
    draw();
  },
};

/* m1life：容器生命週期，選情境與重啟策略後逐步播放
   狀態節點：created、running、exited、restarting、removed */
const M1_NODES = {
  created: { x: 20, y: 40, t: 'created', s: '已建立', c: 'm2' },
  running: { x: 220, y: 40, t: 'running', s: '執行中', c: 'm3' },
  exited: { x: 420, y: 40, t: 'exited', s: '已停止', c: 'm7' },
  restarting: { x: 220, y: 220, t: 'restarting', s: '重啟中', c: 'm4' },
  removed: { x: 420, y: 220, t: 'removed', s: '已刪除', c: 'neutral' },
};
const M1_NODE_W = 120;
const M1_NODE_H = 70;
const M1_SCENES = {
  crash: '程式當掉',
  done: '正常結束',
  stop: '手動停止',
};
const M1_POLICIES = ['no', 'on-failure', 'always', 'unless-stopped'];
function m1LifeSteps(scene, policy) {
  const steps = [
    { state: 'created', cmd: 'docker create（docker run 的第一步）', note: 'image 上面加一層可寫層，容器建好了，但主程式還沒開始跑。' },
    { state: 'running', cmd: 'docker start（docker run 會自動接著做）', note: '主程式開始執行。容器活多久，就看這個主程式活多久。' },
  ];
  const back = (why) => [
    { state: 'restarting', cmd: `重啟策略 ${policy}`, note: why },
    { state: 'running', cmd: '（Docker 自動做）', note: '又回到 running。容器還是同一個，可寫層裡的檔案都還在。' },
  ];
  if (scene === 'crash') {
    steps.push({ state: 'exited', cmd: '主程式丟出錯誤，exit code 1', note: '主程式結束，容器就跟著停。exit code 不是 0，代表失敗。' });
    if (policy === 'no') steps.push({ state: 'exited', cmd: '重啟策略 no', note: '預設值 no：停在 exited，沒有人會把它拉起來。' });
    else steps.push(...back(`exit code 不是 0，${policy} 會把它重新啟動。條件：這個容器之前要成功跑滿 10 秒，避免一開就當的程式無限重啟。`));
  }
  if (scene === 'done') {
    steps.push({ state: 'exited', cmd: '主程式做完工作，exit code 0', note: 'exit code 0 代表正常結束，容器跟著停。' });
    if (policy === 'no' || policy === 'on-failure') steps.push({ state: 'exited', cmd: `重啟策略 ${policy}`, note: policy === 'no' ? '預設值 no：停在 exited。' : 'on-failure 只管失敗（exit code 不是 0）；正常結束不算，所以停在 exited。' });
    else steps.push(...back(`${policy} 不管成功或失敗，只要停了就拉起來。一次性的工作配 always，會變成做完又重做。`));
  }
  if (scene === 'stop') {
    steps.push({ state: 'exited', cmd: 'docker stop', note: '你手動停的。手動停止時，所有重啟策略都先不動作。' });
    steps.push({ state: 'exited', cmd: 'Docker 重新啟動（例如電腦重開機）', note: 'Docker 啟動時會檢查每個容器的重啟策略。' });
    const wake = { no: false, 'on-failure': false, always: true, 'unless-stopped': false };
    const why = { no: 'no：不拉起來。', 'on-failure': 'on-failure 在 Docker 重啟時不會拉起容器。', 'unless-stopped': 'unless-stopped：你手動停的，就尊重你，保持停止。' };
    if (wake[policy]) steps.push(...back('always：就算是你手動停的，Docker 一重啟就把它拉起來。'));
    else steps.push({ state: 'exited', cmd: `重啟策略 ${policy}`, note: why[policy] });
  }
  const last = steps[steps.length - 1].state;
  steps.push({ state: 'removed', cmd: last === 'running' ? 'docker rm -f（停止並刪除）' : 'docker rm', note: '刪除容器：可寫層一起消失。image 還在，下次可以再建一個新的容器。' });
  return steps;
}
function m1LifeSvg() {
  const n = M1_NODES;
  const node = (k) => { const v = n[k]; return `<g data-node="${k}"><rect x="${v.x}" y="${v.y}" width="${M1_NODE_W}" height="${M1_NODE_H}" style="fill:var(--${v.c})" class="stroke-ink" stroke-width="3"/><text x="${v.x + 60}" y="${v.y + 30}" text-anchor="middle" font-size="18" font-weight="900" class="on-color mono">${v.t}</text><text x="${v.x + 60}" y="${v.y + 55}" text-anchor="middle" font-size="18" class="on-color">${v.s}</text></g>`; };
  const line = (d) => `<path d="${d}" class="stroke-ink" stroke-width="3" fill="none" marker-end="url(#m1lifeArrow)"/>`;
  return `<svg viewBox="0 0 560 320" role="img" aria-label="容器狀態圖：created 經 start 變成 running；running 結束後變成 exited；exited 可以 rm 變成 removed，或依重啟策略變成 restarting 再回到 running">
    <defs><marker id="m1lifeArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" class="fill-ink"/></marker></defs>
    ${Object.keys(n).map(node).join('')}
    ${line('M140 60 H218')}${line('M340 75 H418')}${line('M500 110 V218')}${line('M450 110 V160 H280 V218')}${line('M220 255 H190 V95 H218')}
    <text x="180" y="50" text-anchor="middle" font-size="18" class="mono">start</text>
    <text x="379" y="65" text-anchor="middle" font-size="18">結束</text>
    <text x="512" y="175" font-size="18" class="mono">rm</text>
    <text x="365" y="150" text-anchor="middle" font-size="18">重啟策略</text>
    <text x="105" y="180" text-anchor="middle" font-size="18">再啟動</text>
    <rect class="m1l-focus" x="-8" y="-8" width="${M1_NODE_W + 16}" height="${M1_NODE_H + 16}" fill="none" stroke-width="5" stroke-dasharray="10 6"/>
  </svg>`;
}
Widgets.m1life = {
  render() {
    return `<div class="jw m1l">
      <div class="jw-head"><span class="label" style="--chip:var(--m3)">動畫</span><span class="grow">選情境和重啟策略（--restart），逐步看容器的狀態</span></div>
      <div class="chip-row" role="group" aria-label="情境">${Object.entries(M1_SCENES).map(([k, v], i) => `<button type="button" class="btn small nb-press" data-scene="${k}" aria-pressed="${i === 0}">${esc(v)}</button>`).join('')}</div>
      <div class="chip-row" role="group" aria-label="重啟策略">${M1_POLICIES.map((p, i) => `<button type="button" class="btn small nb-press" data-policy="${p}" aria-pressed="${i === 0}">${p}</button>`).join('')}</div>
      <div class="m1l-fig">${m1LifeSvg()}</div>
      <div class="m1l-stage"></div>
    </div>`;
  },
  hydrate(el) {
    const v = { scene: 'crash', policy: 'no' };
    const focus = $('.m1l-focus', el);
    function build() {
      const steps = m1LifeSteps(v.scene, v.policy);
      const stage = document.createElement('div');
      stage.className = 'm1l-stage';
      stage.innerHTML = `${stepperControls('生命週期播放控制')}<p class="tw-note" aria-live="polite"></p>`;
      $('.m1l-stage', el).replaceWith(stage);
      const draw = (step) => {
        const s = steps[step];
        const p = M1_NODES[s.state];
        focus.style.transform = `translate(${p.x}px, ${p.y}px)`;
        $$('[data-node]', el).forEach((g) => g.classList.toggle('is-now', g.dataset.node === s.state));
        $('.tw-note', stage).innerHTML = `<span class="step">步驟 ${step + 1} / ${steps.length}・狀態 ${esc(s.state)}</span><code>${esc(s.cmd)}</code>　${md(s.note)}`;
      };
      makeStepper(stage, steps.length, draw, { interval: 1800 });
    }
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-scene], [data-policy]');
      if (!b) return;
      const key = b.dataset.scene ? 'scene' : 'policy';
      v[key] = b.dataset[key];
      $$(`[data-${key}]`, el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      build();
    });
    build();
  },
};

/* m1ports：-p 的寫法決定誰連得到
   props: { cases: [{ label, cmd, map: { ip, host, cport } | null, listen, local, lan, note }] } */
const M1_REACH = { ok: ['連得到', 'var(--m3)'], fail: ['連不到', 'var(--m7)'], maybe: ['看防火牆', 'var(--m4)'] };
function m1PortSvg(c, listen) {
  const hostText = c.map ? `${c.map.ip || '所有網卡'}:${c.map.host}` : '沒有開放';
  const ok = c.map && c.map.cport === listen;
  return `<svg viewBox="0 0 560 200" role="img" aria-label="埠對應圖：主機 ${esc(hostText)}，容器裡的程式聽 ${listen} 埠，${c.map ? `轉到容器的 ${c.map.cport} 埠，${ok ? '對得上' : '對不上'}` : '沒有任何對應'}">
    <rect x="10" y="20" width="540" height="170" class="fill-surface stroke-ink" stroke-width="3"/>
    <text x="24" y="48" font-size="18" font-weight="900">你的電腦（主機）</text>
    <rect x="30" y="80" width="190" height="80" style="fill:var(--m2)" class="stroke-ink" stroke-width="3"/>
    <text x="125" y="113" text-anchor="middle" font-size="18" font-weight="900" class="on-color">主機的埠</text>
    <text x="125" y="140" text-anchor="middle" font-size="18" class="on-color mono">${esc(hostText)}</text>
    <rect x="330" y="60" width="200" height="110" style="fill:var(--m3)" class="stroke-ink" stroke-width="3"/>
    <text x="430" y="92" text-anchor="middle" font-size="18" font-weight="900" class="on-color">容器</text>
    <text x="430" y="120" text-anchor="middle" font-size="18" class="on-color">程式聽 ${listen}</text>
    <text x="430" y="148" text-anchor="middle" font-size="18" class="on-color mono">${c.map ? `轉到 ${c.map.cport}` : '外面進不來'}</text>
    ${c.map ? `<path d="M220 120 H328" class="stroke-ink" stroke-width="3" fill="none" ${ok ? '' : 'stroke-dasharray="8 6"'} data-free-ends="接在兩個方框邊上"/><text x="275" y="108" text-anchor="middle" font-size="18" font-weight="900">${ok ? '✓' : '✗'}</text>` : ''}
  </svg>`;
}
Widgets.m1ports = {
  render(props) {
    return `<div class="jw m1p">
      <div class="jw-head"><span class="label" style="--chip:var(--m6)">模擬</span><span class="grow">容器裡的 nginx 聽 ${props.listen} 埠，換不同的 -p 寫法</span></div>
      <div class="chip-row" role="group" aria-label="-p 的寫法">${props.cases.map((c, i) => `<button type="button" class="btn small nb-press" data-case="${i}" aria-pressed="${i === 0}">${esc(c.label)}</button>`).join('')}</div>
      <pre class="m1p-cmd" tabindex="0" aria-label="這次的指令"></pre>
      <div class="m1p-fig"></div>
      <ul class="m1p-reach" aria-live="polite"></ul>
      <p class="jw-note m1p-note"></p>
    </div>`;
  },
  hydrate(el, props) {
    function show(i) {
      const c = props.cases[i];
      $('.m1p-cmd', el).textContent = c.cmd;
      $('.m1p-fig', el).innerHTML = m1PortSvg(c, props.listen);
      $('.m1p-reach', el).innerHTML = [['本機瀏覽器開 http://localhost:8080', c.local], ['同一個 Wi-Fi 的手機開 http://你的IP:8080', c.lan]]
        .map(([who, r]) => `<li><span class="label" style="--chip:${M1_REACH[r][1]}">${M1_REACH[r][0]}</span>${esc(who)}</li>`).join('');
      $('.m1p-note', el).innerHTML = md(c.note);
      $$('[data-case]', el).forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.case) === i)));
    }
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-case]'); if (b) show(Number(b.dataset.case)); });
    show(0);
  },
};

/* m1prune：先看清單再清理，各種 prune 會刪掉哪些東西
   props: { items: [{ name, kind, tag, state?, image?, volumes?, dangling?, anonymous?, used? }], cmds: [{ cmd, rule, note }] }；rule 是 M1_PRUNE_RULES 的鍵 */
const M1_KIND = { container: '容器', image: 'image', volume: 'volume', cache: '建置快取', network: '網路' };
Widgets.m1prune = {
  render(props) {
    return `<div class="jw m1x">
      <div class="jw-head"><span class="label" style="--chip:var(--m7)">預覽</span><span class="grow">選一個清理指令，看它會刪掉哪些（不會真的刪）</span></div>
      <div class="chip-row" role="group" aria-label="清理指令">${props.cmds.map((c, i) => `<button type="button" class="btn small nb-press" data-cmd="${i}" aria-pressed="${i === 0}">${esc(c.cmd)}</button>`).join('')}</div>
      <ul class="m1x-list" aria-live="polite"></ul>
      <p class="jw-note m1x-note"></p>
    </div>`;
  },
  hydrate(el, props) {
    function show(i) {
      const c = props.cmds[i];
      const gone = M1_PRUNE_RULES[c.rule](props.items);
      $('.m1x-list', el).innerHTML = props.items.map((it) => {
        const del = gone.has(it.name);
        return `<li class="${del ? 'is-gone' : ''}"><span class="label" style="--chip:${del ? 'var(--m7)' : 'var(--m3)'}">${del ? '會刪除' : '保留'}</span><span class="m1x-kind">${esc(M1_KIND[it.kind])}</span><code>${esc(it.name)}</code><span>${esc(it.tag)}</span></li>`;
      }).join('');
      $('.m1x-note', el).innerHTML = `會刪除 ${gone.size} 項。${md(c.note)}`;
      $$('[data-cmd]', el).forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.cmd) === i)));
    }
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-cmd]'); if (b) show(Number(b.dataset.cmd)); });
    show(0);
  },
};
/* 規則依官方文件：container prune 刪已停止容器；image prune 只刪 dangling，-a 刪沒有容器在用的；
   volume prune 預設只刪沒在用的匿名 volume；system prune 先刪容器再刪 image，-a、--volumes 同上 */
function m1PruneStoppedContainers(items) { return items.filter((it) => it.kind === 'container' && it.state !== 'running'); }
function m1PruneImages(items, all, removedContainers) {
  const alive = items.filter((it) => it.kind === 'container' && !removedContainers.includes(it));
  const used = new Set(alive.map((it) => it.image));
  return items.filter((it) => it.kind === 'image' && (it.dangling || (all && !used.has(it.name))));
}
function m1PruneVolumes(items, all, removedContainers) {
  const alive = items.filter((it) => it.kind === 'container' && !removedContainers.includes(it));
  const used = new Set(alive.flatMap((it) => it.volumes || []));
  return items.filter((it) => it.kind === 'volume' && !used.has(it.name) && (all || it.anonymous));
}
const M1_PRUNE_RULES = {
  container: (items) => new Set(m1PruneStoppedContainers(items).map((it) => it.name)),
  image: (items) => new Set(m1PruneImages(items, false, []).map((it) => it.name)),
  imageAll: (items) => new Set(m1PruneImages(items, true, []).map((it) => it.name)),
  volume: (items) => new Set(m1PruneVolumes(items, false, []).map((it) => it.name)),
  system: (items) => {
    const c = m1PruneStoppedContainers(items);
    return new Set([...c, ...m1PruneImages(items, false, c), ...items.filter((it) => it.kind === 'cache' || (it.kind === 'network' && !it.used))].map((it) => it.name));
  },
  systemAll: (items) => {
    const c = m1PruneStoppedContainers(items);
    return new Set([...c, ...m1PruneImages(items, true, c), ...m1PruneVolumes(items, false, c), ...items.filter((it) => it.kind === 'cache' || (it.kind === 'network' && !it.used))].map((it) => it.name));
  },
};
