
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


/* ---------- gitgraph：commit 圖逐步播放（指令 → 圖上的 commit、分支、HEAD 怎麼變） ---------- */
// props: { title?, steps: [{ cmd, note?, commits: [{ id, parents: [], lane?: 0, label? }], refs: { 分支名: commitId }, head: 分支名或 commitId }] }
// 每一步給完整狀態；位置由所有步驟出現過的 commit 決定，前後步驟不會跳動。
Widgets.gitgraph = {
  render(props, id) {
    return `<div class="jw gitgraph" tabindex="0" aria-label="commit 圖逐步播放，可用左右方向鍵切換步驟">
      <div class="jw-head"><span class="label" style="--chip:var(--m3)">commit 圖</span><span class="grow">${esc(props.title || '一步一步看圖怎麼變')}</span></div>
      <div class="gg-cmd mono" aria-live="polite"></div>
      <div class="gg-svg"></div>
      <div class="jw-row">
        <button type="button" class="btn small nb-press" data-prev>← 上一步</button>
        <button type="button" class="btn small primary nb-press" data-play aria-pressed="false">▶ 播放</button>
        <button type="button" class="btn small nb-press" data-next>下一步 →</button>
        <button type="button" class="btn small nb-press" data-reset>重設</button>
      </div>
      <p class="jw-note gg-note" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    const steps = props.steps;
    const order = [];
    const lane = {};
    steps.forEach((s) => s.commits.forEach((c) => { if (!(c.id in lane)) { order.push(c.id); lane[c.id] = c.lane || 0; } }));
    const lanes = Math.max(0, ...Object.values(lane)) + 1;
    // 主線 commit 上方疊最多幾張標籤，決定上方留白
    const maxStack = Math.max(1, ...steps.map((s) => {
      const count = {};
      Object.values(s.refs || {}).forEach((cid) => { if (lane[cid] === 0) count[cid] = (count[cid] || 0) + 1; });
      return Math.max(0, ...Object.values(count));
    }));
    const GAP = 84; const PAD = 60; const ROW = 110; const TOP = 40 + maxStack * 30;
    const width = PAD * 2 + Math.max(1, order.length - 1) * GAP;
    const height = TOP + (lanes - 1) * ROW + 104;
    const pos = (cid) => ({ x: PAD + order.indexOf(cid) * GAP, y: TOP + lane[cid] * ROW });
    let index = 0; let timer = null;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function draw() {
      const s = steps[index];
      const prevIds = new Set(index ? steps[index - 1].commits.map((c) => c.id) : []);
      const edges = s.commits.flatMap((c) => (c.parents || []).map((p) => {
        const a = pos(p); const b = pos(c.id);
        const d = a.y === b.y ? `M${a.x} ${a.y} H${b.x}` : `M${a.x} ${a.y} C ${a.x + GAP / 2} ${a.y}, ${b.x - GAP / 2} ${b.y}, ${b.x} ${b.y}`;
        return `<path d="${d}" fill="none" class="stroke-ink" stroke-width="4"/>`;
      })).join('');
      const nodes = s.commits.map((c) => {
        const p = pos(c.id); const isNew = !prevIds.has(c.id) && index > 0;
        return `<g class="gg-node${isNew ? ' is-new' : ''}"><circle cx="${p.x}" cy="${p.y}" r="24" style="fill:var(--m${2 + (lane[c.id] % 4)})" class="stroke-ink" stroke-width="${isNew ? 6 : 4}"/><text x="${p.x}" y="${p.y + 6}" text-anchor="middle" font-size="15" font-weight="900" class="on-color mono">${esc(c.label || c.id)}</text></g>`;
      }).join('');
      const stack = {};
      const refs = Object.entries(s.refs || {}).map(([name, cid]) => {
        if (!(cid in lane)) return '';
        const p = pos(cid); const k = stack[cid] = (stack[cid] || 0) + 1;
        const y = lane[cid] === 0 ? p.y - 34 - k * 30 : p.y + 34 + (k - 1) * 30; const isHead = s.head === name;
        return `<g><rect x="${p.x - 44}" y="${y}" width="88" height="26" style="fill:var(--${isHead ? 'm0' : 'surface'})" class="stroke-ink" stroke-width="3"/><text x="${p.x}" y="${y + 18}" text-anchor="middle" font-size="13" font-weight="900" class="${isHead ? 'on-color ' : ''}mono">${esc(name)}${isHead ? ' ←HEAD' : ''}</text></g>`;
      }).join('');
      const detached = s.head && !(s.head in (s.refs || {})) && s.head in lane
        ? (() => { const p = pos(s.head); return `<text x="${p.x}" y="${lane[s.head] === 0 ? p.y - 40 : p.y + 52}" text-anchor="middle" font-size="13" font-weight="900">HEAD（分離）</text>`; })() : '';
      const desc = `步驟 ${index + 1}：${s.cmd}。commit：${s.commits.map((c) => c.id).join('、')}；分支：${Object.entries(s.refs || {}).map(([n, c]) => `${n} 指向 ${c}`).join('、')}；HEAD 在 ${s.head}`;
      $('.gg-svg', el).innerHTML = `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(desc)}">${edges}${nodes}${refs}${detached}</svg>`;
      $('.gg-cmd', el).textContent = `${index + 1}／${steps.length}　$ ${s.cmd}`;
      $('.gg-note', el).innerHTML = s.note ? md(s.note) : '';
      $('[data-prev]', el).disabled = index === 0;
      $('[data-next]', el).disabled = index === steps.length - 1;
    }
    function stop() { clearInterval(timer); timer = null; const b = $('[data-play]', el); b.textContent = '▶ 播放'; b.setAttribute('aria-pressed', 'false'); }
    function go(i) { index = Math.max(0, Math.min(steps.length - 1, i)); draw(); }
    $('[data-prev]', el).addEventListener('click', () => { stop(); go(index - 1); });
    $('[data-next]', el).addEventListener('click', () => { stop(); go(index + 1); });
    $('[data-reset]', el).addEventListener('click', () => { stop(); go(0); });
    $('[data-play]', el).addEventListener('click', () => {
      if (timer) { stop(); return; }
      if (index === steps.length - 1) go(0);
      const b = $('[data-play]', el); b.textContent = '❚❚ 暫停'; b.setAttribute('aria-pressed', 'true');
      timer = setInterval(() => { if (index >= steps.length - 1) stop(); else go(index + 1); }, reduce ? 2600 : 1600);
    });
    el.addEventListener('keydown', (e) => {
      if (!e.target.matches('[tabindex="0"]') || e.target.closest('.widget') !== el) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); stop(); go(index + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); stop(); go(index - 1); }
    });
    draw();
  },
};


/* ==========================================================================
   模組 0、1 的互動元件（m0eol、m1zones、m1hash、m1diffpick）
   ========================================================================== */

/* ---------- m0eol：core.autocrlf 的三種值，換行字元在哪裡被換掉 ---------- */
// props: { title? }；情境固定：Windows 用 CRLF 編輯 → commit → macOS 同事（autocrlf=input）checkout
const M0_EOL_RULES = {
  true: { commit: 'LF', winOut: 'CRLF', note: 'commit 時把 CRLF 換成 LF 存進儲存庫，checkout 時再換回 CRLF。Windows 上的 Git for Windows 安裝程式預設選這個。' },
  input: { commit: 'LF', winOut: 'LF', note: 'commit 時換成 LF，checkout 時不轉換。macOS、Linux 建議用這個；在 Windows 用，工作區會留下 LF，多數編輯器都讀得懂。' },
  false: { commit: 'CRLF', winOut: 'CRLF', note: '完全不轉換：Windows 存的 CRLF 原封不動進儲存庫，macOS 同事拿到的每一行結尾都多一個 `\\r`，對方的編輯器一存檔，整個檔案每一行都會顯示成被修改。' },
};
Widgets.m0eol = {
  render(props) {
    return `<div class="jw m0eol">
      <div class="jw-head"><span class="label" style="--chip:var(--m1)">換行設定</span><span class="grow">${esc(props.title || '在 Windows 設定 core.autocrlf，看每一站的換行字元')}</span></div>
      <div class="jw-row" role="group" aria-label="core.autocrlf 的值">${['true', 'input', 'false'].map((v, i) => `<button type="button" class="btn small nb-press" data-eol="${v}" aria-pressed="${i === 0}">${v}</button>`).join('')}</div>
      <ol class="m0eol-track" aria-live="polite"></ol>
      <p class="jw-note m0eol-note"></p>
    </div>`;
  },
  hydrate(el) {
    const track = $('.m0eol-track', el);
    const chip = (eol) => `<code class="m0eol-chip ${eol === 'CRLF' ? 'is-crlf' : 'is-lf'}">${eol === 'CRLF' ? '\\r\\n' : '\\n'}</code> ${eol}`;
    function show(value) {
      const r = M0_EOL_RULES[value];
      const macOut = r.commit;
      const stops = [
        ['1. Windows 工作區', '記事本存檔', 'CRLF'],
        ['2. 儲存庫', 'git commit 之後', r.commit],
        ['3. Windows 工作區', '重新 checkout', r.winOut],
        ['4. macOS 工作區', '同事 clone（input）', macOut],
      ];
      track.innerHTML = stops.map(([where, when, eol]) => `<li class="m0eol-stop${where.startsWith('2') ? ' is-repo' : ''}"><strong>${esc(where)}</strong><span>${esc(when)}</span><span>${chip(eol)}</span></li>`).join('');
      $('.m0eol-note', el).innerHTML = md(r.note);
      $$('[data-eol]', el).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.eol === value)));
    }
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-eol]'); if (b) show(b.dataset.eol); });
    show('true');
  },
};

/* ---------- m1zones：檔案在工作區、暫存區、儲存庫之間移動 ---------- */
// props: { title?, steps: [{ cmd, note?, status, wd: { 檔名: 版本 }, idx: {...}, repo: {...} }] }
// 每一步給三個區域的完整狀態；某區的版本變成「上一步另一區的版本」就畫成從那一區飛過來。
const M1_ZONES = [
  { key: 'wd', name: '工作區', sub: '你看得到、正在改的檔案', color: 'var(--m2)' },
  { key: 'idx', name: '暫存區', sub: '下一個 commit 的草稿', color: 'var(--m4)' },
  { key: 'repo', name: '儲存庫', sub: '最新 commit（HEAD）', color: 'var(--m6)' },
];
const M1_FLY_MS = 650;
Widgets.m1zones = {
  render(props) {
    return `<div class="jw m1z">
      <div class="jw-head"><span class="label" style="--chip:var(--m1)">三個區域</span><span class="grow">${esc(props.title || '一步一步看檔案怎麼移動')}</span></div>
      <div class="gg-cmd mono m1z-cmd" aria-live="polite"></div>
      <div class="m1z-grid">${M1_ZONES.map((z) => `<section class="m1z-zone" data-zone="${z.key}" style="--zc:${z.color}"><header><strong>${esc(z.name)}</strong><small>${esc(z.sub)}</small></header><ul class="m1z-files"></ul></section>`).join('')}</div>
      <div class="m1z-status"><span class="label" style="--chip:var(--neutral)">git status -s</span><pre class="mono" tabindex="0" aria-label="git status -s 的輸出"></pre></div>
      ${stepperControls('三個區域播放控制')}
      <p class="jw-note m1z-note" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    const steps = props.steps;
    let shown = null;
    const rectsOf = () => {
      const out = {};
      $$('.m1z-file', el).forEach((f) => { out[`${f.dataset.zone}:${f.dataset.file}`] = f.getBoundingClientRect(); });
      return out;
    };
    function sourceZone(prev, zone, file, version) {
      if (!prev || prev[zone][file] === version) return null;
      const order = zone === 'wd' ? ['idx', 'repo'] : zone === 'idx' ? ['wd', 'repo'] : ['idx', 'wd'];
      return order.find((z) => prev[z][file] === version) || 'edit';
    }
    function draw(i, animate) {
      const s = steps[i];
      const before = rectsOf();
      const moves = [];
      M1_ZONES.forEach((z) => {
        const files = s[z.key] || {};
        const list = $(`[data-zone="${z.key}"] .m1z-files`, el);
        const names = Object.keys(files);
        list.innerHTML = names.length
          ? names.map((f) => {
            const from = sourceZone(shown, z.key, f, files[f]);
            if (from) moves.push({ zone: z.key, file: f, from });
            return `<li class="m1z-file${from ? ' is-changed' : ''}" data-zone="${z.key}" data-file="${esc(f)}"><span class="mono">${esc(f)}</span><b>${esc(files[f])}</b></li>`;
          }).join('')
          : '<li class="m1z-empty">（空）</li>';
      });
      $('.m1z-cmd', el).textContent = `${i + 1}／${steps.length}　$ ${s.cmd}`;
      $('.m1z-status pre', el).textContent = s.status || '（沒有輸出：三個區域一致）';
      $('.m1z-note', el).innerHTML = s.note ? md(s.note) : '';
      if (animate) {
        moves.forEach((m) => {
          const node = $(`.m1z-file[data-zone="${m.zone}"][data-file="${CSS.escape(m.file)}"]`, el);
          const to = node.getBoundingClientRect();
          const from = m.from === 'edit' ? null : before[`${m.from}:${m.file}`];
          if (from) {
            node.style.transition = 'none';
            node.style.transform = `translate(${from.left - to.left}px, ${from.top - to.top}px)`;
          } else {
            node.style.transition = 'none';
            node.style.transform = 'scale(0.6)';
          }
          node.getBoundingClientRect();
          node.style.transition = `transform ${M1_FLY_MS}ms var(--ease-mech, ease-out)`;
          node.style.transform = '';
        });
      }
      shown = { wd: { ...(s.wd || {}) }, idx: { ...(s.idx || {}) }, repo: { ...(s.repo || {}) } };
    }
    makeStepper(el, steps.length, draw, { interval: 2600 });
  },
};

/* ---------- m1hash：同樣內容一定得到同樣的雜湊（Git blob 的 SHA-1） ---------- */
// props: { text?, newline?: true }
function m1Sha1(bytes) {
  const words = [];
  const bitLen = bytes.length * 8;
  const padded = new Uint8Array(((bytes.length + 9 + 63) >> 6) << 6);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 4, bitLen >>> 0);
  view.setUint32(padded.length - 8, Math.floor(bitLen / 2 ** 32));
  let h = [0x67452301, 0xEFCDAB89, 0x98BADCFE, 0x10325476, 0xC3D2E1F0];
  const rotl = (x, n) => (x << n) | (x >>> (32 - n));
  for (let off = 0; off < padded.length; off += 64) {
    for (let t = 0; t < 16; t += 1) words[t] = view.getUint32(off + t * 4);
    for (let t = 16; t < 80; t += 1) words[t] = rotl(words[t - 3] ^ words[t - 8] ^ words[t - 14] ^ words[t - 16], 1);
    let [a, b, c, d, e] = h;
    for (let t = 0; t < 80; t += 1) {
      const [f, k] = t < 20 ? [(b & c) | (~b & d), 0x5A827999] : t < 40 ? [b ^ c ^ d, 0x6ED9EBA1] : t < 60 ? [(b & c) | (b & d) | (c & d), 0x8F1BBCDC] : [b ^ c ^ d, 0xCA62C1D6];
      const temp = (rotl(a, 5) + f + e + k + words[t]) | 0;
      e = d; d = c; c = rotl(b, 30); b = a; a = temp;
    }
    h = h.map((v, j) => (v + [a, b, c, d, e][j]) | 0);
  }
  return h.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
}
function m1BlobHash(text) {
  const body = new TextEncoder().encode(text);
  const head = new TextEncoder().encode(`blob ${body.length}\0`);
  const all = new Uint8Array(head.length + body.length);
  all.set(head); all.set(body, head.length);
  return { hash: m1Sha1(all), size: body.length };
}
Widgets.m1hash = {
  render(props, id) {
    return `<div class="jw m1h">
      <div class="jw-head"><span class="label" style="--chip:var(--m5)">雜湊</span><span class="grow">打字看看：內容一改，雜湊整串都變</span></div>
      <label for="${id}-t">檔案內容</label>
      <textarea id="${id}-t" class="m1h-input mono" rows="3" spellcheck="false">${esc(props.text || 'hello')}</textarea>
      <label class="m1h-check"><input type="checkbox" data-nl ${props.newline === false ? '' : 'checked'}> 結尾加一個換行（echo 和多數編輯器存檔都會加）</label>
      <dl class="m1h-out" aria-live="polite"></dl>
      <p class="jw-note">在終端機驗證：<code>echo hello | git hash-object --stdin</code>，結果應該和上面「hello＋換行」的雜湊一樣。</p>
    </div>`;
  },
  hydrate(el) {
    const input = $('.m1h-input', el);
    const nl = $('[data-nl]', el);
    let last = '';
    function draw() {
      const text = input.value.replace(/\r\n/g, '\n') + (nl.checked ? '\n' : '');
      const { hash, size } = m1BlobHash(text);
      const changed = last && last !== hash;
      $('.m1h-out', el).innerHTML = `<div><dt>Git 實際計算的內容</dt><dd class="mono">blob ${size}\\0＋檔案內容（${size} 位元組，UTF-8）</dd></div>
        <div><dt>SHA-1 雜湊（40 個十六進位字元）</dt><dd class="mono m1h-hash${changed ? ' is-changed' : ''}">${hash}</dd></div>
        <div><dt>短雜湊（git log --oneline 顯示的前 7 碼）</dt><dd class="mono">${hash.slice(0, 7)}</dd></div>`;
      last = hash;
    }
    el.addEventListener('input', draw);
    el.addEventListener('change', draw);
    draw();
  },
};

/* ---------- m1diffpick：三種 diff 各比哪兩個區域 ---------- */
// props: { versions: { repo: [行], idx: [行], wd: [行] }, outputs: { wd_idx, idx_repo, wd_repo }, notes: {...} }
const M1_DIFFS = [
  { key: 'wd_idx', cmd: 'git diff', a: 'idx', b: 'wd', label: '工作區 vs 暫存區' },
  { key: 'idx_repo', cmd: 'git diff --staged', a: 'repo', b: 'idx', label: '暫存區 vs 最新 commit' },
  { key: 'wd_repo', cmd: 'git diff HEAD', a: 'repo', b: 'wd', label: '工作區 vs 最新 commit' },
];
Widgets.m1diffpick = {
  render(props) {
    return `<div class="jw m1d">
      <div class="jw-head"><span class="label" style="--chip:var(--m3)">diff</span><span class="grow">${esc(props.title || '選一個指令，看它比的是哪兩邊')}</span></div>
      <div class="jw-row" role="group" aria-label="選擇 diff 指令">${M1_DIFFS.map((d, i) => `<button type="button" class="btn small nb-press mono" data-diff="${i}" aria-pressed="${i === 0}">${esc(d.cmd)}</button>`).join('')}</div>
      <div class="m1d-zones">${['wd', 'idx', 'repo'].map((z) => {
    const zone = M1_ZONES.find((x) => x.key === z);
    return `<section class="m1d-zone" data-dz="${z}" style="--zc:${zone.color}"><header>${esc(zone.name)}<span class="m1d-role"></span></header><pre class="mono">${esc((props.versions[z] || []).join('\n'))}</pre></section>`;
  }).join('')}</div>
      <p class="m1d-what" aria-live="polite"></p>
      <pre class="m1d-out mono" tabindex="0" aria-label="diff 的輸出"></pre>
      <p class="jw-note m1d-note"></p>
    </div>`;
  },
  hydrate(el, props) {
    function show(i) {
      const d = M1_DIFFS[i];
      $$('[data-dz]', el).forEach((z) => {
        const role = z.dataset.dz === d.a ? '舊（-）' : z.dataset.dz === d.b ? '新（+）' : '';
        z.classList.toggle('is-picked', Boolean(role));
        $('.m1d-role', z).textContent = role ? `　${role}` : '';
      });
      $('.m1d-what', el).innerHTML = `<strong>${esc(d.cmd)}</strong>：${esc(d.label)}。標「舊（-）」的區域是 - 那一側，標「新（+）」的是 + 那一側。`;
      $('.m1d-out', el).innerHTML = esc(props.outputs[d.key]).split('\n').map((line) => {
        const cls = line.startsWith('+') && !line.startsWith('+++') ? 'is-add' : line.startsWith('-') && !line.startsWith('---') ? 'is-del' : line.startsWith('@@') ? 'is-hunk' : '';
        return `<span class="${cls}">${line}</span>`;
      }).join('\n');
      $('.m1d-note', el).innerHTML = props.notes && props.notes[d.key] ? md(props.notes[d.key]) : '';
      $$('[data-diff]', el).forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.diff) === i)));
    }
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-diff]'); if (b) show(Number(b.dataset.diff)); });
    show(0);
  },
};

/* ==========================================================================
   模組 7、8 的互動元件（m7eol、m7semver、m8map）
   ========================================================================== */

/* ---------- m7eol：.gitattributes 與 core.autocrlf 一起決定每一站的換行 ---------- */
// props: { title? }；情境固定：Windows 編輯器存成 CRLF 的 deploy.sh → commit → macOS clone、另一台 Windows clone
// 規則依 Git 2.47 實測（macOS 端 core.eol=lf，autocrlf 未設定或 input 結果相同）
const M7_EOL_ATTRS = [
  { key: 'none', label: '沒有 .gitattributes', attr: '' },
  { key: 'auto', label: '* text=auto', attr: 'text=auto' },
  { key: 'lf', label: '* text=auto eol=lf', attr: 'text=auto eol=lf' },
];
const M7_EOL_AUTOCRLF = ['true', 'input', 'false'];
function m7EolResult(attr, autocrlf) {
  const repo = attr === 'none' && autocrlf === 'false' ? 'CRLF' : 'LF';
  const mac = repo;
  let win = 'LF';
  if (attr === 'lf') win = 'LF';
  else if (repo === 'CRLF') win = 'CRLF';
  else if (attr === 'auto') win = autocrlf === 'input' ? 'LF' : 'CRLF';
  else win = autocrlf === 'true' ? 'CRLF' : 'LF';
  return { repo, mac, win };
}
function m7EolBytes(eol) {
  const end = `${eol === 'CRLF' ? '<span class="m7eol-b is-cr" title="CR">\\r</span>' : ''}<span class="m7eol-b is-lf" title="LF">\\n</span>`;
  return ['#!/usr/bin/env bash', 'echo deploy'].map((line) => `<span class="m7eol-line"><span class="m7eol-txt">${esc(line)}</span>${end}</span>`).join('');
}
Widgets.m7eol = {
  render(props) {
    const group = (name, label, items) => `<div class="m7eol-set"><span class="m7eol-k">${esc(label)}</span><div class="jw-row" role="group" aria-label="${esc(label)}">${items.map(([v, t], i) => `<button type="button" class="btn small nb-press" data-${name}="${esc(v)}" aria-pressed="${i === 0}">${esc(t)}</button>`).join('')}</div></div>`;
    return `<div class="jw m7eol">
      <div class="jw-head"><span class="label" style="--chip:var(--m6)">換行模擬器</span><span class="grow">${esc(props.title || 'deploy.sh 在每一站的實際位元組')}</span></div>
      ${group('attr', '專案的 .gitattributes', M7_EOL_ATTRS.map((a) => [a.key, a.label]))}
      ${group('crlf', 'Windows 的 core.autocrlf', M7_EOL_AUTOCRLF.map((v) => [v, v]))}
      <p class="jw-note">紅色 <code>\\r</code> 是 CR、綠色 <code>\\n</code> 是 LF；加粗陰影的站，代表換行在這一站被 Git 轉換過。</p>
      <ol class="m7eol-track" aria-live="polite"></ol>
      <p class="jw-note m7eol-note"></p>
    </div>`;
  },
  hydrate(el) {
    let attr = 'none';
    let crlf = 'true';
    function show() {
      const r = m7EolResult(attr, crlf);
      const a = M7_EOL_ATTRS.find((x) => x.key === attr).attr;
      const lsEol = (w) => `i/${r.repo.toLowerCase()} w/${w.toLowerCase()} attr/${a}`;
      const stops = [
        ['1. Windows 工作區', '編輯器存檔', 'CRLF', ''],
        ['2. 儲存庫', 'git add、commit 之後', r.repo, ''],
        ['3. macOS 工作區', '同事 git clone', r.mac, lsEol(r.mac)],
        ['4. Windows 工作區', '另一台 git clone', r.win, lsEol(r.win)],
      ];
      $('.m7eol-track', el).innerHTML = stops.map(([where, when, eol, ls], i) => `<li class="m7eol-stop${i === 1 ? ' is-repo' : ''}${i > 0 && eol !== stops[i === 3 ? 1 : i - 1][2] ? ' is-changed' : ''}">
        <strong>${esc(where)}</strong><span class="m7eol-when">${esc(when)}</span>
        <span class="m7eol-bytes mono" aria-label="${eol === 'CRLF' ? '每行結尾是 CR LF' : '每行結尾是 LF'}">${m7EolBytes(eol)}</span>
        <span class="m7eol-tag">${eol}</span>${ls ? `<code class="m7eol-ls">${esc(ls)}</code>` : ''}</li>`).join('');
      const notes = [];
      if (r.mac === 'CRLF') notes.push('macOS 執行 `./deploy.sh` 會失敗：第一行結尾多了 `\\r`，系統去找一個叫 `bash\\r` 的程式。');
      else notes.push('macOS 拿到 LF，腳本可以執行。');
      if (r.repo === 'CRLF') notes.push('儲存庫裡存的是 CRLF：之後任何人的編輯器改存成 LF，`git diff` 會顯示每一行都被改過。');
      if (attr === 'lf') notes.push('`eol=lf` 寫在專案裡，Windows 的 `core.autocrlf` 換成什麼都不影響結果。');
      else if (r.win === 'LF') notes.push('Windows 工作區拿到 LF：現在的記事本與 VS Code 都讀得懂。');
      else notes.push('Windows 工作區是 CRLF，但儲存庫裡是 LF，這是正常的。');
      $('.m7eol-note', el).innerHTML = md(notes.join(' '));
      $$('[data-attr]', el).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.attr === attr)));
      $$('[data-crlf]', el).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.crlf === crlf)));
    }
    el.addEventListener('click', (e) => {
      const a = e.target.closest('[data-attr]');
      if (a) { attr = a.dataset.attr; show(); return; }
      const c = e.target.closest('[data-crlf]');
      if (c) { crlf = c.dataset.crlf; show(); }
    });
    show();
  },
};

/* ---------- m7semver：依改動類型算下一個版本號 ---------- */
// props: { start: '1.4.2' }
const M7_SEMVER_RE = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/;
const M7_SEMVER_HISTORY_MAX = 8;
const M7_SEMVER_NOTES = {
  patch: '只修錯，使用者的程式不用改：升 PATCH。',
  minor: '加了新功能，舊的用法照樣能用：升 MINOR，PATCH 歸零。',
  major: '舊的用法會壞（改名、刪除、改行為）：升 MAJOR，右邊歸零。記得寫升級說明。',
  rc: '先出預發行版給人試用：`-rc.N` 排在同號的正式版前面。',
  release: '預發行測完沒問題，拿掉 `-rc` 就是正式版。',
};
function m7SemverNext(current, action) {
  const m = M7_SEMVER_RE.exec(current);
  if (!m) return null;
  const [major, minor, patch] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const pre = m[4];
  if (action === 'release') return `${major}.${minor}.${patch}`;
  if (action === 'rc') {
    const rc = pre && /^rc\.(\d+)$/.exec(pre);
    return `${major}.${minor}.${patch}-rc.${rc ? Number(rc[1]) + 1 : 1}`;
  }
  if (action === 'patch') return `${major}.${minor}.${patch + 1}`;
  if (action === 'minor') return `${major}.${minor + 1}.0`;
  return `${major + 1}.0.0`;
}
Widgets.m7semver = {
  render(props, id) {
    return `<div class="jw m7sv">
      <div class="jw-head"><span class="label" style="--chip:var(--m4)">版本號</span><span class="grow">這次做了什麼？</span></div>
      <div class="jw-row"><label for="${id}-v">目前版本</label><input id="${id}-v" class="m7sv-in mono" type="text" value="${esc(props.start || '1.0.0')}" autocomplete="off" spellcheck="false"></div>
      <div class="jw-row m7sv-stable" role="group" aria-label="正式版的改動">
        <button type="button" class="btn small nb-press" data-sv="patch">修 bug</button>
        <button type="button" class="btn small nb-press" data-sv="minor">加功能（相容）</button>
        <button type="button" class="btn small nb-press" data-sv="major">不相容的改動</button>
        <button type="button" class="btn small nb-press" data-sv="rc">出預發行版</button>
        <button type="button" class="btn small nb-press" data-sv="release">正式發布</button>
      </div>
      <ol class="m7sv-hist mono" aria-live="polite"></ol>
      <p class="jw-note m7sv-note"></p>
    </div>`;
  },
  hydrate(el, props) {
    const input = $('.m7sv-in', el);
    let history = [];
    function sync() {
      const m = M7_SEMVER_RE.exec(input.value.trim());
      const isPre = !!(m && m[4]);
      $$('[data-sv]', el).forEach((b) => {
        const a = b.dataset.sv;
        b.disabled = !m || (isPre ? !['rc', 'release'].includes(a) : a === 'release');
      });
      $('.m7sv-hist', el).innerHTML = history.map((h) => `<li><span>${esc(h.from)} → <strong>${esc(h.to)}</strong></span><small>${esc(h.label)}</small></li>`).join('');
      if (!m) $('.m7sv-note', el).innerHTML = md('格式要像 `1.4.2` 或 `2.0.0-rc.1`。');
      else if (!history.length) $('.m7sv-note', el).innerHTML = md(isPre ? '目前是預發行版：可以再出一個 rc，或正式發布。' : `目前是 \`${input.value.trim()}\`。${m[1] === '0' ? '0 開頭是開發期，規格說任何東西都可能改變。' : ''}`);
    }
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-sv]');
      if (!b || b.disabled) return;
      const from = input.value.trim().replace(/^v/, '');
      const to = m7SemverNext(from, b.dataset.sv);
      if (!to) return;
      history = [{ from, to, label: b.textContent }].concat(history).slice(0, M7_SEMVER_HISTORY_MAX);
      input.value = to;
      sync();
      $('.m7sv-note', el).innerHTML = md(M7_SEMVER_NOTES[b.dataset.sv]);
    });
    input.addEventListener('input', () => { history = []; sync(); });
    sync();
  },
};

/* ---------- m8map：遇到的情況 → 該翻的課與第一個指令 ---------- */
// props: { items: [{ q, lessons: ['4-1'], first }] }
Widgets.m8map = {
  render(props) {
    return `<div class="jw m8map">
      <div class="jw-head"><span class="label" style="--chip:var(--m8)">查表</span><span class="grow">選一個情況</span></div>
      <div class="m8map-list" role="group" aria-label="遇到的情況">${props.items.map((it, i) => `<button type="button" class="btn small nb-press" data-m8="${i}" aria-pressed="false">${esc(it.q)}</button>`).join('')}</div>
      <div class="m8map-out" aria-live="polite"><p class="jw-note">還沒選。</p></div>
    </div>`;
  },
  hydrate(el, props) {
    const out = $('.m8map-out', el);
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-m8]');
      if (!b) return;
      const it = props.items[Number(b.dataset.m8)];
      const links = it.lessons.map((id) => {
        const l = LESSON_BY_ID[id];
        return l ? `<li><a href="#/l/${id}">${esc(id)}　${esc(l.plain)}</a></li>` : '';
      }).join('');
      out.innerHTML = `<p class="m8map-q"><strong>${esc(it.q)}</strong></p><ul class="m8map-links">${links}</ul><p class="m8map-first">第一步：<code>${esc(it.first)}</code></p>`;
      $$('[data-m8]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    });
  },
};

/* ==========================================================================
   模組 5、6 的互動元件（m5commit、m6jobs）
   ========================================================================== */

/* ---------- m5commit：拆解一則 commit 訊息，看它照不照 Conventional Commits ---------- */
// props: { presets: [訊息字串] }；只檢查格式與版本影響，不判斷內容對不對
const M5_HEADER_RE = /^([A-Za-z]+)(?:\(([^()\s][^()]*)\))?(!)?: (\S.*)$/;
const M5_KNOWN_TYPES = { feat: '新功能', fix: '修正錯誤', docs: '只改文件', style: '格式（空白、分號），不影響行為', refactor: '重構：不加功能也不修錯', perf: '效能改善', test: '測試', build: '建置系統或相依套件', ci: 'CI 設定', chore: '雜務', revert: '還原先前的 commit' };
const M5_HEADER_MAX = 72;
function m5Parse(message) {
  const lines = message.replace(/\r\n/g, '\n').split('\n');
  const header = lines[0] || '';
  const match = header.match(M5_HEADER_RE);
  const notes = [];
  if (!match) {
    notes.push({ ok: false, text: '第一行不是 `類型(範圍): 描述` 的格式：類型後面要有冒號和一個空白。' });
    return { match: null, notes, bump: null };
  }
  const [, type, scope, bang, desc] = match;
  const footerBreak = lines.slice(1).some((l) => /^BREAKING[ -]CHANGE: \S/.test(l));
  const isBreaking = Boolean(bang) || footerBreak;
  const lower = type.toLowerCase();
  if (!M5_KNOWN_TYPES[lower]) notes.push({ ok: false, text: `\`${type}\` 不在常見類型裡；規範允許自訂，但團隊工具（例如 commitlint）通常會擋下來。` });
  if (header.length > M5_HEADER_MAX) notes.push({ ok: false, text: `第一行 ${header.length} 個字元，超過 ${M5_HEADER_MAX}；GitHub 會把多出來的部分折起來。` });
  if (/[.。]$/.test(desc)) notes.push({ ok: false, text: '描述結尾不加句號。' });
  if (lines.length > 1 && lines[1] !== '') notes.push({ ok: false, text: '第一行和內文之間要空一行，Git 才會把第一行當成標題。' });
  if (!notes.length) notes.push({ ok: true, text: '格式正確。' });
  let bump = '不影響版本號';
  if (isBreaking) bump = 'MAJOR（不相容的改動）';
  else if (lower === 'feat') bump = 'MINOR（新功能）';
  else if (lower === 'fix') bump = 'PATCH（修正）';
  return { match: { type, scope, bang, desc, footerBreak, typeNote: M5_KNOWN_TYPES[lower] || '自訂類型' }, notes, bump };
}
Widgets.m5commit = {
  render(props, id) {
    return `<div class="jw m5c">
      <div class="jw-head"><span class="label" style="--chip:var(--m5)">檢查器</span><span class="grow">拆解一則 commit 訊息</span></div>
      <div class="m5c-presets" role="group" aria-label="範例訊息">${props.presets.map((p, i) => `<button type="button" class="btn small nb-press" data-m5p="${i}" aria-pressed="${i === 0}">${esc(p.split('\n')[0])}</button>`).join('')}</div>
      <label for="${id}-msg">commit 訊息（可以自己改）</label>
      <textarea id="${id}-msg" class="m5c-in mono" rows="4" spellcheck="false"></textarea>
      <div class="m5c-parts" aria-live="polite"></div>
      <ul class="m5c-notes" aria-live="polite"></ul>
    </div>`;
  },
  hydrate(el, props) {
    const input = $('textarea', el);
    const parts = $('.m5c-parts', el);
    const notes = $('.m5c-notes', el);
    function show() {
      const r = m5Parse(input.value);
      if (r.match) {
        const m = r.match;
        const chips = [
          ['類型', m.type, m.typeNote, 'm2'],
          ['範圍', m.scope || '（沒寫）', '改到哪一塊；選填', 'm6'],
          ['不相容', m.bang || m.footerBreak ? (m.bang ? '!' : 'BREAKING CHANGE') : '（沒有）', '有 `!` 或 `BREAKING CHANGE:` 註腳', 'm7'],
          ['描述', m.desc, '祈使句、短', 'm3'],
        ];
        parts.innerHTML = chips.map(([k, v, n, c]) => `<div class="m5c-part"><span class="label" style="--chip:var(--${c})">${esc(k)}</span><code>${esc(v)}</code><small>${md(n)}</small></div>`).join('')
          + `<p class="m5c-bump"><strong>版本號影響：</strong>${esc(r.bump)}</p>`;
      } else parts.innerHTML = '';
      notes.innerHTML = r.notes.map((n) => `<li class="${n.ok ? 'ok' : 'warn'}"><span aria-hidden="true">${n.ok ? '✓' : '!'}</span> ${md(n.text)}</li>`).join('');
    }
    function pick(i) {
      input.value = props.presets[i];
      $$('[data-m5p]', el).forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.m5p) === i)));
      show();
    }
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-m5p]'); if (b) pick(Number(b.dataset.m5p)); });
    input.addEventListener('input', () => {
      $$('[data-m5p]', el).forEach((b) => b.setAttribute('aria-pressed', 'false'));
      show();
    });
    pick(0);
  },
};

/* ---------- m6jobs：workflow 裡的 job 依 needs 平行或依序執行 ---------- */
// props: { title?, scenarios: [{ label, note?, jobs: [{ id, needs?: [], dur, fail? }] }] }
// 每一步是 1 分鐘；沒有 needs 的 job 同時開始，有 needs 的等前面全部成功才開始；前面失敗或略過就略過
const M6_W = 520;
const M6_BOX_W = 140;
const M6_BOX_H = 76;
const M6_COL_GAP = 175;
const M6_ROW_GAP = 96;
const M6_TICK_MS = 900;
const M6_STATE = {
  waiting: { text: '等待', fill: 'class="fill-surface stroke-ink"', ink: '' },
  running: { text: '執行中', fill: 'style="fill:var(--m0)" class="stroke-ink"', ink: ' class="on-color"' },
  success: { text: '✓ 成功', fill: 'style="fill:var(--success)" class="stroke-ink"', ink: ' class="on-color"' },
  failure: { text: '✗ 失敗', fill: 'style="fill:var(--danger)" class="stroke-ink"', ink: ' class="on-color"' },
  skipped: { text: '— 略過', fill: 'style="fill:var(--neutral)" class="stroke-ink"', ink: ' class="on-color"' },
};
function m6Plan(jobs) {
  const plan = {};
  const visit = (job) => {
    if (plan[job.id]) return plan[job.id];
    const needs = (job.needs || []).map((n) => visit(jobs.find((j) => j.id === n)));
    const depth = needs.length ? Math.max(...needs.map((p) => p.depth)) + 1 : 0;
    const ready = needs.length ? Math.max(...needs.map((p) => p.end)) : 0;
    const blocked = needs.some((p) => p.result !== 'success');
    plan[job.id] = blocked
      ? { depth, start: ready, end: ready, result: 'skipped' }
      : { depth, start: ready, end: ready + job.dur, result: job.fail ? 'failure' : 'success' };
    return plan[job.id];
  };
  jobs.forEach(visit);
  return plan;
}
function m6StateAt(p, t) {
  if (p.result === 'skipped') return t >= p.end ? 'skipped' : 'waiting';
  if (t < p.start) return 'waiting';
  if (t < p.end) return 'running';
  return p.result;
}
function m6Svg(sc, plan, t, total) {
  const cols = {};
  const at = {};
  sc.jobs.forEach((j) => {
    const d = plan[j.id].depth;
    cols[d] = (cols[d] || 0) + 1;
    at[j.id] = { x: 20 + d * M6_COL_GAP, y: 20 + (cols[d] - 1) * M6_ROW_GAP };
  });
  const dagH = 20 + Math.max(...Object.values(cols)) * M6_ROW_GAP;
  const arrows = sc.jobs.flatMap((j) => (j.needs || []).map((n) => {
    const a = at[n]; const b = at[j.id];
    const x1 = a.x + M6_BOX_W; const y1 = a.y + M6_BOX_H / 2; const x2 = b.x - 2; const y2 = b.y + M6_BOX_H / 2;
    const mid = (x1 + x2) / 2;
    return `<path d="M${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}" fill="none" class="stroke-ink" stroke-width="3" marker-end="url(#m6arrow)"/>`;
  })).join('');
  const boxes = sc.jobs.map((j) => {
    const p = plan[j.id]; const s = m6StateAt(p, t); const look = M6_STATE[s]; const { x, y } = at[j.id];
    const sub = s === 'running' ? `${look.text} ${t - p.start + 1}/${j.dur}` : look.text;
    return `<rect x="${x}" y="${y}" width="${M6_BOX_W}" height="${M6_BOX_H}" ${look.fill} stroke-width="3"/>`
      + `<text x="${x + M6_BOX_W / 2}" y="${y + 32}" text-anchor="middle" font-size="22" font-weight="900"${look.ink ? ' class="on-color mono"' : ' class="mono"'}>${esc(j.id)}</text>`
      + `<text x="${x + M6_BOX_W / 2}" y="${y + 62}" text-anchor="middle" font-size="22"${look.ink}>${esc(sub)}</text>`;
  }).join('');
  const top = dagH + 30;
  const left = 110; const right = M6_W - 20; const unit = (right - left) / Math.max(1, total);
  const rows = sc.jobs.map((j, i) => {
    const p = plan[j.id]; const y = top + 40 + i * 44; const s = m6StateAt(p, t);
    const done = Math.max(0, Math.min(p.end, t) - p.start);
    const bar = p.result === 'skipped' ? '' : `<rect x="${left + p.start * unit}" y="${y - 22}" width="${(p.end - p.start) * unit}" height="30" class="fill-surface stroke-ink" stroke-width="2"/>`
      + (done > 0 ? `<rect x="${left + p.start * unit}" y="${y - 22}" width="${done * unit}" height="30" ${M6_STATE[s === 'waiting' ? 'running' : s].fill} stroke-width="2"/>` : '');
    return `<text x="${left - 12}" y="${y}" text-anchor="end" font-size="22" class="mono">${esc(j.id)}</text>${bar}`;
  }).join('');
  const axisY = top + 40 + sc.jobs.length * 44 - 6;
  const nowX = left + t * unit;
  const height = axisY + 40;
  return `<svg viewBox="0 0 ${M6_W} ${height}" role="img" aria-label="${esc(m6Describe(sc, plan, t))}">
    <defs><marker id="m6arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" class="fill-ink"/></marker></defs>
    ${arrows}${boxes}
    <text x="20" y="${top + 4}" font-size="22" font-weight="900">時間軸（每格 1 分鐘）</text>
    ${rows}
    <path d="M${left} ${axisY} H${right}" class="stroke-ink" stroke-width="2"/>
    <path d="M${nowX} ${top + 14} V${axisY}" class="stroke-ink" stroke-width="3" stroke-dasharray="6 4" data-free-ends="目前時間的指示線"/>
    <text x="${Math.min(Math.max(nowX, left + 30), right - 30)}" y="${axisY + 30}" text-anchor="middle" font-size="22" font-weight="900">第 ${t} 分</text>
  </svg>`;
}
function m6Describe(sc, plan, t) {
  return `第 ${t} 分鐘：` + sc.jobs.map((j) => `${j.id} ${M6_STATE[m6StateAt(plan[j.id], t)].text}`).join('、');
}
function m6Events(sc, plan, t) {
  const started = sc.jobs.filter((j) => plan[j.id].result !== 'skipped' && plan[j.id].start === t).map((j) => j.id);
  const ended = sc.jobs.filter((j) => plan[j.id].end === t && plan[j.id].result !== 'skipped' && t > 0).map((j) => `${j.id} ${plan[j.id].result === 'success' ? '成功' : '失敗'}`);
  const skipped = sc.jobs.filter((j) => plan[j.id].result === 'skipped' && plan[j.id].end === t).map((j) => j.id);
  const parts = [];
  if (ended.length) parts.push(`${ended.join('、')}。`);
  if (started.length) parts.push(`開始：${started.join('、')}（各自一台新的 runner）。`);
  if (skipped.length) parts.push(`略過：${skipped.join('、')}（needs 的 job 沒有成功，一路往下傳）。`);
  return parts.join(' ') || '沒有新事件，執行中的 job 繼續跑。';
}
Widgets.m6jobs = {
  render(props) {
    return `<div class="jw m6jobs" tabindex="0" aria-label="workflow 的 job 執行過程，可用左右方向鍵切換分鐘">
      <div class="jw-head"><span class="label" style="--chip:var(--m6)">job 排程</span><span class="grow">${esc(props.title || 'needs 決定誰先誰後')}</span></div>
      <div class="m6-scen" role="group" aria-label="選一個情境">${props.scenarios.map((s, i) => `<button type="button" class="btn small nb-press" data-m6s="${i}" aria-pressed="${i === 0}">${esc(s.label)}</button>`).join('')}</div>
      <pre class="m6-yaml mono" tabindex="0" aria-label="這個情境的 jobs 設定"></pre>
      <div class="m6-svg"></div>
      <div class="jw-row">
        <button type="button" class="btn small nb-press" data-prev>← 上一分鐘</button>
        <button type="button" class="btn small primary nb-press" data-play aria-pressed="false">▶ 播放</button>
        <button type="button" class="btn small nb-press" data-next>下一分鐘 →</button>
        <button type="button" class="btn small nb-press" data-reset>重設</button>
      </div>
      <p class="jw-note m6-note" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    const reduce = prefersReducedMotion();
    const playBtn = $('[data-play]', el);
    if (reduce) { playBtn.disabled = true; playBtn.textContent = '自動播放已關閉'; playBtn.title = '系統開啟了「減少動態效果」，請用「下一分鐘」逐步觀看'; }
    let sc; let plan; let total; let t = 0; let timer = null;
    function yamlOf(s) {
      return 'jobs:\n' + s.jobs.map((j) => `  ${j.id}:${j.needs && j.needs.length ? `\n    needs: ${j.needs.length === 1 ? j.needs[0] : `[${j.needs.join(', ')}]`}` : ''}${j.fail ? '   # 這次會失敗' : ''}`).join('\n');
    }
    function draw() {
      $('.m6-svg', el).innerHTML = m6Svg(sc, plan, t, total);
      $('.m6-note', el).innerHTML = `<strong>第 ${t} / ${total} 分鐘：</strong>${t === 0 ? md(sc.note || '按「下一分鐘」或播放。') : esc(m6Events(sc, plan, t))}`;
      $('[data-prev]', el).disabled = t === 0;
      $('[data-next]', el).disabled = t === total;
    }
    function stop() { clearInterval(timer); timer = null; if (!reduce) playBtn.textContent = '▶ 播放'; playBtn.setAttribute('aria-pressed', 'false'); }
    function go(to) { t = Math.max(0, Math.min(total, to)); draw(); }
    function pick(i) {
      stop();
      sc = props.scenarios[i];
      plan = m6Plan(sc.jobs);
      total = Math.max(...Object.values(plan).map((p) => p.end));
      $('.m6-yaml', el).textContent = yamlOf(sc);
      $$('[data-m6s]', el).forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.m6s) === i)));
      go(0);
    }
    el.addEventListener('click', (e) => {
      const s = e.target.closest('[data-m6s]');
      if (s) { pick(Number(s.dataset.m6s)); return; }
      if (e.target.closest('[data-prev]')) { stop(); go(t - 1); }
      if (e.target.closest('[data-next]')) { stop(); go(t + 1); }
      if (e.target.closest('[data-reset]')) { stop(); go(0); }
      if (e.target.closest('[data-play]')) {
        if (timer) { stop(); return; }
        if (t === total) go(0);
        playBtn.textContent = '❚❚ 暫停'; playBtn.setAttribute('aria-pressed', 'true');
        timer = setInterval(() => { if (t >= total || !document.body.contains(el)) stop(); else go(t + 1); }, M6_TICK_MS);
      }
    });
    el.addEventListener('keydown', (e) => {
      if (!e.target.matches('[tabindex="0"]') || e.target.closest('.widget') !== el) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); stop(); go(t + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); stop(); go(t - 1); }
    });
    window.addEventListener('hashchange', stop, { once: true });
    pick(0);
  },
};


/* ---------- m2conflict：衝突標記出現與解決的逐步檢視（指令輸出＋檔案內容＋合併狀態） ---------- */
// props: { title?, file, steps: [{ cmd, out?, state, lines: [{ t, k? }], note? }] }
// k：ours、theirs、base、mark、fixed；沒寫是一般行
const M2C_TAG = { ours: '目前分支', theirs: '合併進來', base: '共同祖先', mark: '標記', fixed: '手動改好' };
Widgets.m2conflict = {
  render(props) {
    return `<div class="jw m2c">
      <div class="jw-head"><span class="label" style="--chip:var(--m7)">衝突</span><span class="grow">${esc(props.title || '一步一步看衝突標記怎麼出現、怎麼解決')}</span></div>
      <div class="gg-cmd mono m2c-cmd" aria-live="polite"></div>
      <pre class="mono m2c-out" aria-label="指令輸出"></pre>
      <div class="m2c-file">
        <div class="m2c-file-head"><span class="mono">${esc(props.file)}</span><span class="m2c-state"></span></div>
        <ol class="m2c-lines mono" tabindex="0" aria-label="${esc(props.file)} 的內容，可用左右方向鍵切換步驟"></ol>
      </div>
      ${stepperControls('衝突步驟播放控制')}
      <p class="jw-note m2c-note" aria-live="polite"></p>
    </div>`;
  },
  hydrate(el, props) {
    const steps = props.steps;
    let current = 0;
    function draw(i) {
      current = i;
      const s = steps[i];
      $('.m2c-cmd', el).textContent = `${i + 1}／${steps.length}　$ ${s.cmd}`;
      const out = $('.m2c-out', el);
      out.textContent = s.out || '';
      out.hidden = !s.out;
      $('.m2c-state', el).textContent = s.state || '';
      $('.m2c-lines', el).innerHTML = s.lines.map((line) => {
        const kind = line.k || 'plain';
        const tag = M2C_TAG[kind];
        return `<li class="m2c-line k-${kind}"><span class="m2c-text">${esc(line.t)}</span>${tag ? `<span class="m2c-tag">${tag}</span>` : ''}</li>`;
      }).join('');
      $('.m2c-note', el).innerHTML = s.note ? md(s.note) : '';
    }
    const stepper = makeStepper(el, steps.length, draw, { interval: 2800 });
    el.addEventListener('keydown', (e) => {
      if (!e.target.matches('[tabindex="0"]') || e.target.closest('.widget') !== el) return;
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      stepper.stop();
      stepper.go(current + (e.key === 'ArrowRight' ? 1 : -1));
    });
  },
};
