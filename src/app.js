(function () {
  'use strict';
  const $ = id => document.getElementById(id), E = window.Engine, Sci = window.Sci, DAY = 864e5;
  const native = window.Native; // 只有 APK 內才有
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 儲存空間不可用時仍可計算 */ } };
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const svg = (p, c) => `<svg viewBox="0 0 24 24"${c ? ` class="${c}"` : ''}>${p}</svg>`;
  const ICON = {
    hist: svg('<path d="M6 3.5h12v17l-3-2-3 2-3-2-3 2zM9.5 8.5h5M9.5 12.5h5"/>'),
    div: svg('<path d="M4 12h16"/><path d="M12 5v.01M12 19v.01" stroke-width="4.5"/>'),
    mul: svg('<path d="M6 6l12 12M18 6L6 18"/>'), sub: svg('<path d="M4 12h16"/>'), add: svg('<path d="M4 12h16M12 4v16"/>'), eq: svg('<path d="M4 8.5h16M4 15.5h16"/>'),
    calc: svg('<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8.5 7.5h7"/><path d="M9 12.5v.01M12 12.5v.01M15 12.5v.01M9 16.5v.01M12 16.5v.01M15 16.5v.01" stroke-width="2.4"/>', 't'),
    ruler: svg('<g transform="rotate(-45 12 12)"><rect x="2" y="8" width="20" height="8" rx="1.5"/><path d="M6 8v3M10 8v4M14 8v3M18 8v4"/></g>'),
    wrench: svg('<path d="M20.6 7.1a5.2 5.2 0 0 1-6.9 5.9l-6.6 6.6a1.9 1.9 0 0 1-2.7-2.7l6.6-6.6a5.2 5.2 0 0 1 5.9-6.9l-3 3 .7 3 3 .7z"/>'),
    back: '<svg viewBox="0 0 24 24" class="er"><path d="M9 5h10.5A1.5 1.5 0 0 1 21 6.5v11a1.5 1.5 0 0 1-1.5 1.5H9l-6-7zM11.5 9.5l5 5M16.5 9.5l-5 5"/></svg>'
  };
  const TITLE = { calc: '計算器', sci: '工程計算', unit: '單位換算', cur: '貨幣換算' };

  /* ---------- 狀態（每按一鍵就存，只保留一天） ---------- */
  const now = Date.now();
  let S = load('state', {});
  if (!S.t || now - S.t > DAY) S = Object.assign(S, { s: '', c: 0, ans: null, fresh: false, live: 0, un: [], uv: '', cv: '', ua: 0, ca: 0 });
  S.page = S.page || 'calc';
  S.un = S.un || [];
  let hist = load('hist', []).filter(h => now - h.t < DAY);
  const keep = () => { S.t = Date.now(); save('state', S); };
  const saveHist = () => { hist = hist.filter(h => Date.now() - h.t < DAY).slice(0, 200); save('hist', hist); };

  /* ---------- 共用元件 ---------- */
  let tt;
  function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 1800); }
  function closeAll() {
    const open = !$('shade').hidden;
    $('shade').hidden = $('menu').hidden = $('sheet').hidden = $('big').hidden = true;
    $('drawer').classList.remove('on');
    return open;
  }
  // 彈出清單在 more.js；極少數情況下還沒載完就先提示
  const pop = (f, i) => { const g = PG[S.page]; if (g[f]) g[f](i); else { toast('載入中，請稍候'); more(); } };
  function sheet(title) { closeAll(); $('shade').hidden = $('sheet').hidden = false; $('st').textContent = title; $('sc').textContent = $('sl').textContent = ''; $('sl').scrollTop = 0; }
  function copy(t) {
    if (!t) return toast('沒有可複製的內容');
    t = t.replace(/−/g, '-');
    const ok = () => toast('已複製 ' + t);
    if (native) { native.copy(t); return ok(); }
    navigator.clipboard ? navigator.clipboard.writeText(t).then(ok, () => toast('無法複製')) : toast('無法複製');
  }
  // 整數部分加千分位
  const group = s => s.replace(/^(−?)(\d+)/, (m, a, b) => a + b.replace(/\B(?=(\d{3})+$)/g, ','));

  // 按下當下就反應（不等 click），並支援多指快速連打
  // hold：有 data-f 的自選鍵長按時呼叫；它先回傳「還原這次按鍵」的函式
  function bindKeys(box, fn, hold) {
    const held = new Map();
    box.addEventListener('pointerdown', e => {
      const b = e.target.closest('[data-k]');
      if (!b || e.button > 0) return;
      e.preventDefault();
      b.classList.add('on');
      const h = { b, t: Date.now() };
      held.set(e.pointerId, h);
      const long = hold && b.dataset.f && hold(+b.dataset.f);
      fn(b.dataset.k);
      if (long) h.d = setTimeout(long, 550);
      if (b.dataset.k === 'back') h.d = setTimeout(() => { h.i = setInterval(() => fn('back'), 60); }, 400);
    });
    const up = e => {
      const h = held.get(e.pointerId);
      if (!h) return;
      held.delete(e.pointerId);
      clearTimeout(h.d); clearInterval(h.i);
      setTimeout(() => h.b.classList.remove('on'), Math.max(0, 70 - (Date.now() - h.t)));
    };
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
    box.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b && e.detail === 0) fn(b.dataset.k); });
  }
  const face = (s, f) => { if (f[0] === '<') s.innerHTML = f; else s.textContent = f; };
  function pad(box, keys) {
    for (const [k, f, cls, name] of keys) {
      const b = el('button', 'key ' + (cls || '')), s = el('span');
      b.dataset.k = k;
      if (name) b.setAttribute('aria-label', name);
      face(s, f);
      b.append(s); box.append(b);
    }
  }
  const N = k => [k, k];


  /* ---------- 計算機 ---------- */
  let err = '';
  // 復原：每次改動前先記下當時狀態（最多 50 步）
  const grab = () => ({ s: S.s, c: S.c, ans: S.ans, fresh: S.fresh, live: S.live });
  const push = o => { S.un.push(o); if (S.un.length > 50) S.un.shift(); };
  function result() { try { const v = E.evaluate(S.s, S.ans); return v && E.fmt(v); } catch (e) { return null; } }

  function drawCalc() {
    const s = S.s, box = layout([...s], S.c);
    const x = $('expr');
    x.textContent = ''; x.append(box);
    x.className = s.length > 26 ? 's' : s.length > 11 ? 'm' : '';
    if (S.c === s.length) $('scr').scrollTop = 1e6;
    const r = $('res');
    r.className = err ? 'er' : '';
    r.textContent = err || (!S.fresh && E.isCalc(s) ? '= ' + group(result() || '') : '');
    if (r.textContent === '= ') r.textContent = '';
    const w = r.textContent.length - (r.textContent.match(/[,.]/g) || []).length * 0.55;
    if (!err) r.className = w > 18.5 ? 'l2' : w > 14 ? 'l1' : '';
    const pv = hist.find(h => h.id !== S.live), P = $('pv');
    P.disabled = !hist.length;
    P.children[1].replaceChildren(pv ? layout([...pv.e], -1) : ''); P.children[2].textContent = pv ? '= ' + group(pv.r) : '';
    if (P.dataset.t !== P.textContent) {
      P.dataset.t = P.textContent;
      P.style.fontSize = '';
      const need = P.children[1].scrollWidth + P.children[2].offsetWidth + 8, room = P.clientWidth - 62;
      if (need > room) P.style.fontSize = Math.max(12, 18 * room / need) + 'px';
    }
    $('undo').disabled = !S.un.length;
  }

  // 即時記憶：不必按 =，只要算式成立就寫入（同一條算式持續更新同一筆）
  function remember() {
    if (!E.isCalc(S.s)) return;
    const r = result();
    if (r == null) return;
    let h = S.live && hist.find(x => x.id === S.live);
    // 回推出來、還沒修改的舊算式不重複記
    if (!h && hist.some(x => x.e === E.trim(S.s) && x.r === r)) return;
    if (!h) { h = { id: Date.now() + Math.random() }; S.live = h.id; hist.unshift(h); }
    h.e = E.trim(S.s); h.r = r; h.t = Date.now();
    // 算式開頭若是上一題的答案，連同精確值一起記住
    h.a = S.ans && h.e.replace(/^⅟+/, '').startsWith(S.ans.s) ? S.ans : undefined;
    saveHist();
  }

  function calcKey(k) {
    err = '';
    if (k === 'undo') {
      const o = S.un.pop();
      if (o) { Object.assign(S, o); if (S.live) remember(); keep(); }
      return drawCalc();
    }
    const old = grab();
    if (k === 'C') { S.s = ''; S.c = 0; S.ans = null; S.live = 0; S.fresh = false; }
    else if (k === '=') {
      if (!S.s) return;
      try {
        const v = E.evaluate(S.s, S.ans);
        if (!v) return;
        if (E.isCalc(S.s)) {
          remember();
          const s = E.fmt(v);
          S.s = s; S.ans = { s, n: String(v.n), d: String(v.d) }; S.live = 0;
        }
        S.c = S.s.length; S.fresh = true;
      } catch (e) { err = e.message; }
    } else {
      // 剛按完 =：打數字就開新算式，打運算子就接著算
      if (S.fresh && S.c === S.s.length && /^(\d+|\.|√|π)$/.test(k)) { S.s = ''; S.c = 0; S.ans = null; }
      S.fresh = false;
      const nk = k === 'nCk' ? 'C' : k === 'nPk' ? 'P' : '';
      const o = E.input(S.s, S.c, nk || k);
      if (nk && o.s === S.s && o.s[o.c - 1] !== nk) toast(`先輸入 n，再按 ${nk}，最後輸入 k`);
      S.s = o.s; S.c = o.c;
      if (!S.s) { S.live = 0; S.ans = null; }
      remember();
    }
    if (old.s !== S.s) push(old);
    keep(); drawCalc();
  }
  bindKeys($('padc'), calcKey);

  /* 最上排左邊三顆可自選：長按，或從右上角選單更換 */
  const CP = c => `<i class="cp">${c}<i class="st"><i>n</i><i>k</i></i></i>`;
  const FK = { '√': ['√', '根號'], '^': ['xʸ', 'x 的 y 次方'], '⅟': ['<i class="fr"><i>1</i><i>x</i></i>', '分數，x 分之 1'], '^2': ['x²', '平方'], '^3': ['x³', '立方'], π: ['π', '圓周率'], nCk: [CP('C'), '組合'], nPk: [CP('P'), '排列'], '000': ['000', '三個 0'] };
  const FD = ['√', '^', '⅟'];
  let fk = load('fk', FD);
  if (!Array.isArray(fk) || fk.length !== 3 || !fk.every(k => FK[k])) fk = FD.slice();
  function drawFk() {
    fk.forEach((k, i) => { const b = $('padt').children[i]; if (b.dataset.k === k) return; b.dataset.k = k; b.setAttribute('aria-label', FK[k][1]); face(b.firstElementChild, FK[k][0]); });
  }
  drawFk();
  bindKeys($('padt'), calcKey, i => {
    const o = grab(), un = S.un.slice(), h = JSON.stringify(hist);
    return () => { Object.assign(S, o, { un }); hist = JSON.parse(h); err = ''; saveHist(); keep(); drawCalc(); pop('pick', i); };
  });

  // 點算式移動游標
  $('scr').addEventListener('click', e => {
    S.c = caret($('expr'), S.s.length, e.clientY, e.clientX); keep(); drawCalc();
  });

  const clock = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  // 把算式排成書寫的樣子：C、P 的 n 在右上、k 在右下，次方在右上；c 是游標位置（-1 不顯示）
  function layout(t, c) {
    const comma = new Set();
    for (let i = 0; i < t.length; i++) {
      if (!Sci.isNum(t[i])) continue;
      let j = i; while (/^\d$/.test(t[j] || '')) j++;
      if (!(t[i - 1] === 'E' || t[i - 2] === 'E')) for (let q = j - 3; q > i; q -= 3) comma.add(q - 1);
      while (Sci.isNum(t[j])) j++;
      i = j - 1;
    }
    const caretEl = () => { const e = el('span'); e.id = 'cur'; return e; };
    const put = (box, i, txt) => {
      const s = el('i', (Sci.isNum(t[i]) || t[i] === 'E' ? '' : 'o') + (comma.has(i) ? ' c' : ''), txt || Sci.face(t[i]));
      s.dataset.i = i; box.append(s);
      if (c === i + 1 && !/^[CP⅟]$/.test(t[i])) box.append(caretEl());
    };
    // 小格子：還沒填時顯示虛線框
    const slot = (cls, i, end, fill) => {
      const s = el('span', cls);
      if (c === i && i > 0 && /^[CP^⅟]$/.test(t[i - 1])) s.append(caretEl());
      if (end > i) fill(s, i, end); else { const h = el('i', 'ph'); h.dataset.i = i; s.append(h); }
      return s;
    };
    function atom(box, i, end) {
      while (t[i] === '√' && i < end) put(box, i++);
      if (!Sci.isOpen(t[i])) { for (; i < end; i++) put(box, i); return; }
      let j = i, d = 0;
      do { if (Sci.isOpen(t[j])) d++; else if (t[j] === ')') d--; j++; } while (d && j < end);
      put(box, i); run(box, i + 1, d ? j : j - 1);
      for (let k = d ? j : j - 1; k < end; k++) put(box, k);
    }
    function run(box, i, end) {
      while (i < end) {
        if (t[i] === '⅟') { // 幾分之一：1 在上、分母在下
          const e = Sci.powEnd(t, i + 1), w = el('span', 'fr');
          put(w, i, '1'); w.append(slot('', i + 1, e, run)); box.append(w);
          i = e; continue;
        }
        let j = Sci.atomEnd(t, i);
        if (j === i) {
          if (i && Sci.OPS.has(t[i]) && !Sci.OPS.has(t[i - 1])) box.append(el('wbr'));
          put(box, i++); continue;
        }
        let left = document.createDocumentFragment();
        const start = i;
        atom(left, i, j);
        while (t[j] === 'C' || t[j] === 'P') {
          const e = Sci.atomEnd(t, j + 1), w = el('span', 'cp'), st = el('span', 'st'), n = el('span');
          put(w, j); n.append(left);
          st.append(n, slot('', j + 1, e, atom)); w.append(st);
          left = w; j = e;
          if (e === t.length) break;
        }
        if (t[j] === 'root') { const u = el('span', 'up'); u.append(left); box.append(u); put(box, j, '√'); j++; }
        else {
          box.append(left);
          if (t[j] === '^') { const e = Sci.powEnd(t, j + 1); box.append(slot('up', j + 1, e, run)); j = e; }
        }
        i = Math.max(j, start + 1);
      }
    }
    const f = document.createDocumentFragment();
    if (c === 0) f.append(caretEl());
    run(f, 0, t.length);
    return f;
  }
  function caret(box, n, y0, x0) {
    let best = n, d = Infinity;
    for (const t of box.querySelectorAll('i')) for (const r of t.getClientRects()) {
      const dy = y0 < r.top ? r.top - y0 : y0 > r.bottom ? y0 - r.bottom : 0;
      for (const [x, j] of [[r.left, 0], [r.right, 1]]) { const q = dy * 1000 + Math.abs(x0 - x); if (q < d) { d = q; best = +t.dataset.i + (t.className === 'ph' ? 0 : j); } }
    }
    return best;
  }
  /* ---------- 頁面：首頁以外的都在 more.js，首頁畫好後才載入 ---------- */
  const PG = { calc: { icon: ICON.hist, name: '計算記憶', draw: drawCalc, key: calcKey, keys: /^(\d|[.+−×÷^%=C]|\(\)|back)$/, menu(item) {
    item('複製結果', () => copy(result()));
    item('自選按鍵', () => pop('pick', 0));
    item('清除全部記憶', () => { hist = []; S.live = 0; S.un = []; saveHist(); keep(); drawCalc(); toast('已清除記憶'); });
  } } };
  $('pv').onclick = () => pop('big');
  let want = '', loading = false;
  function more() {
    if (loading || PG.sci) return;
    loading = true;
    const x = el('script');
    x.src = '__MORE__';
    x.onload = x.onerror = () => { loading = false; if (PG.sci) { if (want) show(want); } else if (want) toast('載入失敗，請連上網路再試一次'); };
    document.head.append(x);
  }
  function show(p) {
    closeAll();
    if (!PG[p]) { want = p; $('title').textContent = TITLE[p]; $('calc').hidden = true; return more(); }
    want = ''; S.page = p;
    $('title').textContent = TITLE[p];
    $('calc').hidden = p !== 'calc'; $('sci').hidden = p !== 'sci'; $('conv').hidden = p === 'calc' || p === 'sci';
    const a = $('act'), g = PG[p];
    a.innerHTML = g.icon; a.setAttribute('aria-label', g.name);
    keep(); g.draw();
  }
  $('act').onclick = () => { if (!want) pop('act'); };
  $('nav').onclick = () => {
    closeAll(); $('shade').hidden = false;
    const d = $('drawer'); d.textContent = ''; d.append(el('b', '', '計算器'));
    for (const p of ['calc', 'sci', 'unit', 'cur']) {
      const b = el('button', (want || S.page) === p ? 'on' : '');
      b.innerHTML = p === 'calc' ? ICON.calc : p === 'sci' ? ICON.wrench : p === 'unit' ? ICON.ruler : svg('<circle cx="12" cy="12" r="9"/><path d="M15 8.5c-1-1.3-5.5-1.5-5.5 1s5.5 1.5 5.5 4-4.7 2.5-6 .8M12 5.5v13"/>');
      b.append(p === 'calc' ? '基礎計算' : TITLE[p]); b.onclick = () => show(p); d.append(b);
    }
    d.classList.add('on');
  };
  $('more').onclick = () => {
    closeAll(); $('shade').hidden = $('menu').hidden = false;
    const m = $('menu'); m.textContent = '';
    const item = (t, f) => { const b = el('button', '', t); b.onclick = () => { closeAll(); f(); }; m.append(b); };
    if (!want) PG[S.page].menu(item);
  };
  /* ---------- 主題：右上角按一下換下一個（底色要和 index.html 開頭那段一致） ---------- */
  const THEME = [
    ['moon', '月光石', '#f9f9fb', '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.8v1.6M12 19.6v1.6M2.8 12h1.6M19.6 12h1.6M5.5 5.5l1.1 1.1M17.4 17.4l1.1 1.1M5.5 18.5l1.1-1.1M17.4 6.6l1.1-1.1"/>'],
    ['dark', '黑曜石', '#141416', '<path d="M20 14.2A8.2 8.2 0 0 1 9.8 4a8.2 8.2 0 1 0 10.2 10.2z"/>'],
    ['tea', '奶茶', '#f7efe5', '<path d="M5.5 8h13l-1.4 12.5H6.9zM4.5 8h15M12 8l1.6-5.5h2.6"/><path d="M9.7 16.8v.01M12.2 17.4v.01M14.6 16.6v.01M11 14.4v.01M13.6 14.2v.01" stroke-width="2.4"/>']
  ];
  let theme = Math.max(0, THEME.findIndex(t => t[0] === load('theme', '')));
  function drawTheme() {
    const [id, name, bg, icon] = THEME[theme];
    document.documentElement.dataset.theme = id;
    document.querySelector('meta[name=theme-color]').content = bg;
    $('th').innerHTML = svg(icon);
    $('th').setAttribute('aria-label', `主題：${name}，按一下切換`);
    if (native && native.theme) setTimeout(() => native.theme(bg, id !== 'dark'), $('sp') && !$('sp').hidden ? 300 : 0); // APK 的狀態列跟著換色；等啟動畫面淡出再換
  }
  // iOS 26 起狀態列是取畫面頂端的顏色，而且只在頂端有固定元素出現或消失時才重新取色：放一條同色細條再移除
  function resample() {
    const d = el('div', 'tint');
    document.body.append(d);
    setTimeout(() => d.remove(), 300);
  }
  drawTheme();
  $('th').onclick = () => { closeAll(); theme = (theme + 1) % THEME.length; save('theme', THEME[theme][0]); drawTheme(); resample(); toast(THEME[theme][1]); };

  $('shade').onclick = $('sx').onclick = closeAll;
  // Android 返回鍵
  window.onBack = () => { if (closeAll()) return true; if (want || S.page !== 'calc') { show('calc'); return true; } return false; };

  // 實體鍵盤
  const KEYS = { '*': '×', '/': '÷', '-': '−', Enter: '=', Backspace: 'back', Delete: 'C', c: 'C', '(': '()', ')': '()' };
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') return closeAll();
    if (!$('shade').hidden || (e.key === 'Enter' && document.activeElement !== document.body)) return;
    const k = KEYS[e.key] || e.key;
    const g = PG[S.page];
    if (!want && g.keys.test(k)) { e.preventDefault(); g.key(k); }
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) saveHist(); });

  // iOS 主畫面模式若底部有一截不在可視範圍內，就不必再預留 Home 橫條的空間
  function inset() {
    const top = parseFloat(getComputedStyle(document.querySelector('header')).paddingTop);
    const gap = navigator.standalone && top > 0 && innerHeight > innerWidth ? Math.max(0, screen.height - innerHeight) : 0;
    document.documentElement.style.setProperty('--gap', gap + 'px');
  }
  inset(); addEventListener('resize', inset);

  window.App = { $, E, el, svg, ICON, S, DAY, N, load, save, keep, toast, closeAll, sheet, copy, group, clock, bindKeys, face, pad, layout, caret, push, grab, show, PG, FK, FD, drawFk, drawCalc, saveHist, remember,
    H: { get hist() { return hist; }, set hist(v) { hist = v; }, get fk() { return fk; }, set fk(v) { fk = v; }, set err(v) { err = v; } } };
  show(S.page);
  // 啟動畫面：畫好後停一下就淡出，全程都可以按鍵
  if ($('sp').hidden) $('sp').remove();
  else { setTimeout(() => $('sp').classList.add('go'), 280); setTimeout(() => $('sp').remove(), 620); }
  // 首頁已經可以用了，才載入其他頁面與離線快取
  requestAnimationFrame(() => setTimeout(more));
  const later = () => { if (!native && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js'); };
  if (document.readyState === 'complete') later(); else addEventListener('load', later);
})();
