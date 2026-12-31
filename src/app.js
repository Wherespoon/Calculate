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
    star: svg('<path d="M7 4h10v16l-5-4-5 4z"/>'),
    re: svg('<path d="M12 4v10M7.5 10l4.5 4.5 4.5-4.5M5 19.5h14"/>'),
    div: svg('<path d="M4 12h16"/><path d="M12 5v.01M12 19v.01" stroke-width="4.5"/>'),
    mul: svg('<path d="M6 6l12 12M18 6L6 18"/>'), sub: svg('<path d="M4 12h16"/>'), add: svg('<path d="M4 12h16M12 4v16"/>'), eq: svg('<path d="M4 8.5h16M4 15.5h16"/>'),
    swap: svg('<path d="M4.5 10a8 8 0 0 1 14-3.5M19 2.5v4.5h-4.5M19.5 14a8 8 0 0 1-14 3.5M5 21.5V17h4.5"/>'),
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
  if (!S.u || !UNITS[S.u[0]]) S.u = ['面積', 0, 2];
  S.cc = S.cc || ['KRW', 'TWD'];
  S.kind = S.kind == null ? 2 : S.kind;
  let hist = load('hist', []).filter(h => now - h.t < DAY);
  let fav = load('fav', []);
  let busy = false, tried = 0;
  const rates = load('rates2', { at: 0, c: {} });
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
  pad($('padv'), [N('7'), N('8'), N('9'), ['back', ICON.back, 'op', '刪除'], N('4'), N('5'), N('6'), ['swap', ICON.swap, 'op', '對調'], N('1'), N('2'), N('3'), ['calc', ICON.calc, 'op', '用計算機計算'], N('0'), N('00'), N('.'), ['C', 'C', 'op', '清除']]);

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
  function pickFk(i) {
    sheet('自選按鍵');
    const set = f => { fk = f; save('fk', fk); drawFk(); };
    fk.forEach((k, j) => { const b = el('button', j === i ? 'on' : ''); b.setAttribute('aria-label', `第 ${j + 1} 鍵：${FK[k][1]}`); face(b, FK[k][0]); b.onclick = () => pickFk(j); $('sc').append(b); });
    for (const k of Object.keys(FK)) {
      const b = el('button', fk[i] === k ? 'on' : ''), f = el('span', 'ff'), at = fk.indexOf(k);
      face(f, FK[k][0]); b.append(f, FK[k][1]);
      if (at >= 0) b.append(el('small', '', `第 ${at + 1} 鍵`));
      // 選到別顆正在用的，就兩顆對調
      b.onclick = () => { const n = fk.slice(); if (at >= 0) n[at] = n[i]; n[i] = k; set(n); pickFk(i); };
      $('sl').append(b);
    }
    const r = el('button', '', '恢復預設'); r.onclick = () => { set(FD.slice()); pickFk(i); }; $('sl').append(r);
  }
  drawFk();
  bindKeys($('padt'), calcKey, i => {
    const o = grab(), un = S.un.slice(), h = JSON.stringify(hist);
    return () => { Object.assign(S, o, { un }); hist = JSON.parse(h); err = ''; saveHist(); keep(); drawCalc(); pickFk(i); };
  });

  // 點算式移動游標
  $('scr').addEventListener('click', e => {
    S.c = caret($('expr'), S.s.length, e.clientY, e.clientX); keep(); drawCalc();
  });

  const math = (tag, cls, e) => { const x = el(tag, cls); x.append(layout([...e], -1)); return x; };
  const clock = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  // 把某條舊算式放回輸入區；原紀錄不動，之後的修改會另記一筆
  function recall(h) { push(grab()); S.s = h.e; S.c = h.e.length; S.ans = h.a || null; S.fresh = false; S.live = 0; err = ''; closeAll(); keep(); drawCalc(); }
  let pick = null;
  // 字太長先縮小：整條能塞進一行就一行，否則算式、結果各一行；小於 min 才換行
  function fit(boxes, base, min, gap) {
    const m = boxes.map(d => [d.clientWidth, d.querySelector('span').offsetWidth, d.querySelector('b').offsetWidth]);
    boxes.forEach((d, i) => {
      const [w, a, b] = m[i], one = (w - gap - 1) / (a + b) * base, two = x => Math.max(min, Math.min(base, (w - 1) / x * base)) + 'px';
      const f = d.querySelector('span').style, g = d.querySelector('b').style;
      if (one >= min) f.fontSize = g.fontSize = Math.min(base, one) + 'px';
      else { f.fontSize = two(a); g.fontSize = two(b); }
      f.whiteSpace = 'normal'; f.maxWidth = '100%';
    });
  }
  function showBig() {
    saveHist(); closeAll();
    if (!hist.length) return drawCalc();
    $('shade').hidden = $('big').hidden = false;
    const L = $('bl'); L.textContent = '';
    pick = hist.find(h => h.id !== S.live) || hist[0];
    let cur;
    for (const h of hist.slice().reverse()) {
      const b = el('button', h === pick ? 'on' : '');
      const d = el('div'); d.append(math('span', '', h.e), el('b', '', '=\u00a0' + group(h.r)));
      b.append(el('time', '', clock(h.t)), d);
      if (h === pick) cur = b;
      b.onclick = () => { cur.className = ''; cur = b; b.className = 'on'; pick = h; };
      L.append(b);
    }
    fit([...L.querySelectorAll('div')], 19, 13, 8);
    L.scrollTop = 1e6;
  }
  $('pv').onclick = showBig;
  $('bc').onclick = $('bx').onclick = closeAll;
  $('bo').onclick = () => recall(pick);

  function showHist() {
    saveHist(); sheet('計算記憶（保留一天）');
    const L = $('sl');
    if (!hist.length) return L.append(el('div', 'em', '還沒有記憶。輸入算式就會自動記下，不用按 =。'));
    for (const h of hist) {
      const row = el('div', 'h'), mid = el('div');
      const a = math('button', 'he', h.e), b = el('button', 'hr', '= ' + group(h.r)), x = el('button', 'hx', '✕');
      a.onclick = () => recall(h);
      b.onclick = () => {
        push(grab());
        const op = /[+−×÷^CP(√⅟]$/.test(S.s.slice(0, S.c));
        if (op) { const v = h.r[0] === '−' ? '(' + h.r + ')' : h.r; S.s = S.s.slice(0, S.c) + v + S.s.slice(S.c); S.c += v.length; S.fresh = false; remember(); }
        else { S.s = h.r; S.c = h.r.length; S.ans = null; S.live = 0; S.fresh = true; }
        use();
      };
      x.setAttribute('aria-label', '刪除這筆');
      x.onclick = () => { hist = hist.filter(y => y !== h); saveHist(); showHist(); drawCalc(); };
      mid.append(a, b);
      row.append(el('time', '', clock(h.t)), mid, x);
      L.append(row);
    }
    function use() { err = ''; closeAll(); keep(); drawCalc(); }
  }

  /* ---------- 工程計算（狀態與記憶都獨立，不影響基礎計算） ---------- */
  let X = load('sci', {}), xh = load('scih', []).filter(h => now - h.t < DAY), xe = '', two = false;
  if (!X.at || now - X.at > DAY) X = { deg: X.deg, eng: X.eng, two: X.two };
  two = !!X.two;
  X = Object.assign({ deg: true, eng: false, t: [], c: 0, ans: null, fresh: false, live: 0, un: [] }, X, { deg: X.deg !== false, eng: !!X.eng });
  const keepX = () => { X.at = Date.now(); save('sci', X); };
  const saveXh = () => { xh = xh.filter(h => Date.now() - h.t < DAY).slice(0, 200); save('scih', xh); };
  // 每個鍵：[按鍵, 字面, 2nd 按鍵, 2nd 字面, 讀音]
  const FN = [['2nd', '2nd'], ['deg', ''], ['undo', svg('<path d="M4 5v6h6M4.5 11C6.5 8 9.5 6.5 12.5 6.5c4 0 7 2.5 7.5 6.5"/>'), 0, 0, '復原'], ['Ans', 'Ans', 0, 0, '上一個答案'], ['back', ICON.back, 0, 0, '刪除'],
    ['sin(', 'sin', 'asin(', 'sin⁻¹'], ['cos(', 'cos', 'acos(', 'cos⁻¹'], ['tan(', 'tan', 'atan(', 'tan⁻¹'], ['ln(', 'ln', 'e^', 'eˣ'], ['log(', 'log', '10^', '10ˣ'],
    ['²', 'x²', '³', 'x³'], ['^', 'xʸ', 'root', 'ˣ√y'], ['sqrt(', '√', 'cbrt(', '³√'], ['!', 'n!', 'log2(', 'log₂'], ['⅟', '<i class="fr"><i>1</i><i>x</i></i>', 'abs(', '|x|', '倒數，x 分之 1'],
    ['π', 'π', 'sinh(', 'sinh'], ['e', 'e', 'cosh(', 'cosh'], ['E', 'EXP', 'tanh(', 'tanh'], ['C', '<i class="cp">C<i class="st"><i>n</i><i>k</i></i></i>', 'mod', 'mod', '組合，先輸入 n 再按'], ['P', '<i class="cp">P<i class="st"><i>n</i><i>k</i></i></i>', 'eng', 'ENG', '排列，先輸入 n 再按']];
  pad($('padf'), FN.map(f => [f[0], f[1], '', f[4]]));
  pad($('pads'), [['AC', 'C', 'op', '清除'], ['()', '( )', 'op', '括號'], ['%', '%', 'op'], ['÷', ICON.div, 'op', '除'], N('7'), N('8'), N('9'), ['×', ICON.mul, 'op', '乘'], N('4'), N('5'), N('6'), ['−', ICON.sub, 'op', '減'], N('1'), N('2'), N('3'), ['+', ICON.add, 'op', '加'], N('0'), N('00'), N('.'), ['=', ICON.eq, 'op eq', '等於']]);
  function drawFn() {
    FN.forEach((f, i) => {
      const b = $('padf').children[i], s = b.firstElementChild;
      if (f[2]) { b.dataset.k = two ? f[2] : f[0]; const q = two ? f[3] : f[1]; face(s, q); if (f[4] && !two) b.setAttribute('aria-label', f[4]); else b.removeAttribute('aria-label'); }
      if (f[0] === 'deg') { s.textContent = X.deg ? 'DEG' : 'RAD'; b.setAttribute('aria-label', '角度單位：' + (X.deg ? '度' : '弧度')); }
      b.classList.toggle('hi', !!(two && (f[0] === '2nd' || f[2] === 'eng' && X.eng)));
    });
  }
  const xval = () => { try { return Sci.evaluate(X.t, X); } catch (e) { return null; } };
  const xres = () => { const v = xval(); return v ? Sci.fmt(v, X.eng) : ''; };
  // 算式轉文字：數字加千分位
  const xtext = t => t.map(Sci.face).join('').replace(/E−/g, 'E-').replace(/\d+(\.\d*)?/g, (m, a, i, s) => (s[i - 1] === '.' || /E-?$/.test(s.slice(0, i)) || /log$/.test(s.slice(0, i)) ? m : group(m)));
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
  function drawSci() {
    const t = X.t, box = layout(t, X.fresh ? -1 : X.c);
    const x = $('se'), len = xtext(t).length;
    x.textContent = ''; x.append(box); x.className = len > 38 ? 's' : len > 17 ? 'm' : '';
    if (X.c === t.length) $('ss').scrollTop = 1e6;
    const r = $('sr'), v = xe || (X.fresh || Sci.isCalc(t) ? group(xres()) : '');
    r.textContent = v && !xe ? '= ' + v : v;
    r.className = xe ? 'er' : (X.fresh ? 'f ' : '') + (v.length > 21 ? 'l2' : v.length > 16 ? 'l1' : '');
    $('sm').textContent = '';
    $('sm').append(el('span', '', X.deg ? 'DEG 度' : 'RAD 弧度'), el('span', '', X.eng ? 'ENG 工程記號' : ''));
    $('padf').children[2].style.opacity = X.un.length ? '' : .4;
    drawFn();
  }
  function rememberX() {
    if (!Sci.isCalc(X.t)) return;
    const r = xres(), e = Sci.trim(X.t);
    if (!r) return;
    let h = X.live && xh.find(y => y.id === X.live);
    if (!h && xh.some(y => y.r === r && y.e.join() === e.join() && y.deg === X.deg)) return;
    if (!h) { h = { id: Date.now() + Math.random() }; X.live = h.id; xh.unshift(h); }
    Object.assign(h, { e, r, t: Date.now(), deg: X.deg, a: e.includes('Ans') ? X.ans : null });
    saveXh();
  }
  const grabX = () => ({ t: X.t, c: X.c, ans: X.ans, fresh: X.fresh, live: X.live });
  const pushX = o => { X.un.push(o); if (X.un.length > 50) X.un.shift(); };
  function sciKey(k) {
    xe = '';
    if (k === '2nd') { X.two = two = !two; keepX(); return drawFn(); } // 停在這一頁，再按一次才切回來
    const old = grabX();
    if (k === 'undo') { const o = X.un.pop(); if (o) Object.assign(X, o); }
    else if (k === 'deg') { X.deg = !X.deg; if (!X.fresh) rememberX(); else X.live = 0; }
    else if (k === 'eng') { X.eng = !X.eng; toast(X.eng ? '工程記號：開' : '工程記號：關'); }
    else if (k === 'AC') { X.t = []; X.c = 0; X.live = 0; X.fresh = false; }
    else if (k === '=') {
      if (X.fresh || !X.t.length) return;
      try {
        const v = Sci.evaluate(X.t, X);
        if (!v) return;
        rememberX();
        pushX(old);
        // 算式先留在畫面上，按下一個鍵時才把答案存進 Ans
        X.live = 0; X.fresh = true; X.c = X.t.length;
      } catch (e) { xe = e.message; }
    } else {
      if (X.fresh) { // 剛按完 =：運算子接著算，其他開新算式
        const v = xval();
        if (v) X.ans = { n: String(v.n), d: String(v.d) };
        X.fresh = false; X.live = 0;
        X.t = k === 'back' ? X.t : Sci.OPS.has(k) || /^[!%²³⅟]$/.test(k) ? ['Ans'] : [];
        if (k === 'back') X.ans = old.ans;
        X.c = X.t.length;
      }
      const o = Sci.input(X.t, X.c, k);
      if ((k === 'C' || k === 'P') && o.c === X.c && o.t.length === X.t.length && o.t[o.c - 1] !== k) toast(`先輸入 n，再按 ${k}，最後輸入 k`);
      X.t = o.t; X.c = o.c;
      if (!X.t.length) X.live = 0;
      rememberX();
    }
    if (k !== 'undo' && k !== '=' && old.t.join() !== X.t.join()) pushX(old);
    keepX(); drawSci();
  }
  bindKeys($('padf'), sciKey);
  bindKeys($('pads'), sciKey);
  function caret(box, n, y0, x0) {
    let best = n, d = Infinity;
    for (const t of box.querySelectorAll('i')) for (const r of t.getClientRects()) {
      const dy = y0 < r.top ? r.top - y0 : y0 > r.bottom ? y0 - r.bottom : 0;
      for (const [x, j] of [[r.left, 0], [r.right, 1]]) { const q = dy * 1000 + Math.abs(x0 - x); if (q < d) { d = q; best = +t.dataset.i + (t.className === 'ph' ? 0 : j); } }
    }
    return best;
  }
  $('ss').addEventListener('click', e => { X.c = caret($('se'), X.t.length, e.clientY, e.clientX); X.fresh = false; keepX(); drawSci(); });
  function showSciHist() {
    saveXh(); sheet('工程計算記憶（保留一天）');
    const L = $('sl');
    if (!xh.length) return L.append(el('div', 'em', '還沒有記憶。輸入算式就會自動記下，不用按 =。'));
    for (const h of xh) {
      const row = el('div', 'h'), mid = el('div'), x = el('button', 'hx', '✕');
      const trig = h.e.some(y => /^a?(sin|cos|tan)\($/.test(y));
      const a = el('button', 'he'), b = el('button', 'hr', '= ' + group(h.r));
      a.append(layout(h.e, -1), trig ? `　${h.deg ? 'DEG' : 'RAD'}` : '');
      a.onclick = b.onclick = () => { pushX(grabX()); X.t = h.e.slice(); X.c = X.t.length; X.deg = h.deg; if (h.a) X.ans = h.a; X.fresh = false; X.live = 0; xe = ''; closeAll(); keepX(); drawSci(); };
      x.setAttribute('aria-label', '刪除這筆');
      x.onclick = () => { xh = xh.filter(y => y !== h); saveXh(); showSciHist(); };
      mid.append(a, b); row.append(el('time', '', clock(h.t)), mid, x); L.append(row);
    }
  }

  /* ---------- 單位與貨幣 ---------- */
  const isU = () => S.page === 'unit';
  const KIND = ['現金買入', '即期買入', '現金賣出', '即期賣出'];
  // 某幣別的台銀牌價；該欄沒報價時改用同方向的另一欄（例如韓圓只有現金）
  function rate(c) {
    if (c === 'TWD') return { v: 1 };
    const x = rates.c[c];
    if (!x) return null;
    const r = x.r, k = S.kind, o = k ^ 1;
    return r[k] ? { v: r[k], d: x.d } : r[o] ? { v: r[o], d: x.d, alt: KIND[o] } : null;
  }
  // 把 x（字串）從第 a 欄換到另一欄；回傳分數
  function convert(x, a) {
    const v = E.R(x);
    if (isU()) {
      const f = UNITS[S.u[0]][S.u[1 + a]], t = UNITS[S.u[0]][S.u[2 - a]];
      return E.sub(E.div(E.mul(E.add(v, E.R(f[2] || '0')), E.R(f[1])), E.R(t[1])), E.R(t[2] || '0'));
    }
    const f = rate(S.cc[a]), t = rate(S.cc[1 - a]);
    return f && t ? E.div(E.mul(v, E.R(String(f.v))), E.R(String(t.v))) : null;
  }
  // 貨幣：1 以上取兩位小數，太小則取 4 位有效數字
  function money(v) {
    const a = v.n < 0n ? -v.n : v.n;
    if (a < v.d) return E.fmt(v, 4);
    const c = (a * 200n + v.d) / (v.d * 2n);
    return (v.n < 0n ? '−' : '') + (c / 100n) + (c % 100n ? '.' + String(c % 100n).padStart(2, '0').replace(/0$/, '') : '');
  }
  const out = v => (v ? (isU() ? E.fmt(v, 12) : money(v)) : '');

  function drawConv() {
    const u = isU(), val = u ? S.uv : S.cv, act = u ? S.ua : S.ca;
    $('l0').textContent = u ? '從單位' : '從貨幣'; $('l1').textContent = u ? '到單位' : '到貨幣';
    let other = '';
    try { other = val ? out(convert(val, act)) : ''; } catch (e) { other = '超出範圍'; }
    for (const i of [0, 1]) {
      $('u' + i).textContent = u ? UNITS[S.u[0]][S.u[1 + i]][0] : CURRENCY[S.cc[i]] || S.cc[i];
      const v = $('v' + i), t = group(i === act ? val : other);
      v.textContent = t;
      v.className = 'v' + (i === act ? ' on' : '') + (t.length > 13 ? ' s' : '');
      if (i === act) { const c = el('span'); c.id = 'cur'; v.append(c); }
    }
    const n = $('note'); n.textContent = '';
    if (u) {
      const c = UNITS[S.u[0]], one = E.fmt(convert('1', 0), 8);
      n.append(el('div', '', `* 1 ${c[S.u[1]][0]} = ${group(one)} ${c[S.u[2]][0]}`));
      drawStar();
    } else {
      const one = convert('1', 0);
      if (!one) n.append(el('div', '', busy ? '正在取得台銀匯率…' : '尚未取得台銀匯率，請連上網路後按右上角更新'));
      else {
        const rs = S.cc.map(rate), d = rs.map(x => x.d).filter(Boolean).sort()[0].split('-').map(Number);
        const alt = rs.map((x, i) => x.alt && `${CURRENCY[S.cc[i]]}採${x.alt}`).filter(Boolean);
        n.append(el('div', '', `台銀匯率 ${d[0]}年${d[1]}月${d[2]}日`));
        n.append(el('div', '', `* 1 ${S.cc[0]} = ${group(E.fmt(one, 5))} ${S.cc[1]}${alt.length ? `（${alt.join('、')}）` : ''}`));
      }
    }
  }
  function drawKind() {
    const k = $('kind'); k.textContent = '';
    if (isU()) return;
    [0, 2, 1, 3].forEach(i => { const b = el('button', S.kind === i ? 'on' : '', KIND[i]); b.onclick = () => { S.kind = i; keep(); drawKind(); drawConv(); }; k.append(b); });
  }
  function convKey(k) {
    const u = isU(), f = u ? 'uv' : 'cv';
    if (k === 'C') S[f] = '';
    else if (k === 'swap') { if (u) S.u = [S.u[0], S.u[2], S.u[1]]; else S.cc = [S.cc[1], S.cc[0]]; }
    else if (k === 'calc') {
      if (S[f]) { push(grab()); S.s = S[f]; S.c = S.s.length; S.ans = null; S.live = 0; S.fresh = true; }
      return show('calc');
    } else S[f] = E.input(S[f], S[f].length, k).s;
    keep(); drawConv();
  }
  bindKeys($('padv'), convKey);
  [0, 1].forEach(i => {
    // 點另一格就改成反向換算，沿用目前顯示的數字
    $('v' + i).onclick = () => {
      const a = isU() ? 'ua' : 'ca', f = isU() ? 'uv' : 'cv';
      if (S[a] === i) return;
      try { S[f] = S[f] ? out(convert(S[f], S[a])) : ''; } catch (e) { S[f] = ''; }
      S[a] = i; keep(); drawConv();
    };
    $('u' + i).onclick = () => (isU() ? pickUnit(i, S.u[0]) : pickCur(i));
  });
  function pickUnit(i, cat) {
    const old = $('sc').scrollLeft;
    sheet(i ? '到單位' : '從單位');
    for (const c of Object.keys(UNITS)) { const b = el('button', c === cat ? 'on' : '', c); b.onclick = () => pickUnit(i, c); $('sc').append(b); }
    $('sc').scrollLeft = old;
    UNITS[cat].forEach((x, j) => {
      const b = el('button', cat === S.u[0] && S.u[1 + i] === j ? 'on' : '', x[0]);
      b.onclick = () => {
        if (cat !== S.u[0]) { S.u = [cat, 0, 0]; S.u[1 + i] = j; S.u[2 - i] = j ? 0 : 1; }
        else { if (S.u[2 - i] === j) S.u[2 - i] = S.u[1 + i]; S.u[1 + i] = j; }
        closeAll(); keep(); drawConv();
      };
      $('sl').append(b);
    });
  }
  function pickCur(i) {
    sheet(i ? '到貨幣' : '從貨幣');
    for (const c of Object.keys(CURRENCY)) {
      const r = rate(c), b = el('button', S.cc[i] === c ? 'on' : '', `${CURRENCY[c]}　${c}`);
      b.append(el('small', '', c === 'TWD' ? '' : r ? (r.alt ? r.alt + ' ' : '') + r.v : '—'));
      b.onclick = () => { if (S.cc[1 - i] === c) S.cc[1 - i] = S.cc[i]; S.cc[i] = c; closeAll(); keep(); drawConv(); };
      $('sl').append(b);
    }
  }
  const same = f => f.join() === S.u.join();
  function drawStar() { const s = $('act').firstElementChild; if (s) s.style.fill = fav.some(same) ? 'currentColor' : 'none'; }

  /* ---------- 台銀匯率 ---------- */
  // 每天更新一次：換日，或手上資料還不是今天的且距上次抓取超過 3 小時，才重新抓
  const day = t => new Date(t + 288e5).toISOString().slice(0, 10);
  function refresh(manual) {
    const t = Date.now(), all = Object.keys(CURRENCY).filter(c => c !== 'TWD');
    const full = all.every(c => rates.c[c]), today = full && all.every(c => rates.c[c].d === day(t));
    if (busy || t - tried < (manual ? 5e3 : 6e4)) return;
    if (!manual && full && (today || (day(rates.at) === day(t) && t - rates.at < 108e5))) return;
    busy = true; tried = t;
    const first = S.cc.filter(c => c !== 'TWD');
    if (S.page === 'cur') drawConv();
    Bot.fetchAll([...first, ...all.filter(c => !first.includes(c))], (c, x) => { rates.c[c] = x; if (S.page === 'cur' && S.cc.includes(c)) drawConv(); }).then(n => {
      busy = false;
      if (n) { if (n === all.length) rates.at = t; save('rates2', rates); }
      if (manual) toast(n === all.length ? '台銀匯率已更新' : n ? '部分貨幣已更新，其餘稍後再試' : '更新失敗，請稍後再試');
      if (S.page === 'cur') drawConv();
    });
  }

  /* ---------- 頁面 ---------- */
  function show(p) {
    closeAll(); S.page = p;
    $('title').textContent = TITLE[p];
    $('calc').hidden = p !== 'calc'; $('sci').hidden = p !== 'sci'; $('conv').hidden = p === 'calc' || p === 'sci';
    const a = $('act');
    a.innerHTML = p === 'calc' || p === 'sci' ? ICON.hist : p === 'unit' ? ICON.star : ICON.re;
    a.setAttribute('aria-label', p === 'calc' || p === 'sci' ? '計算記憶' : p === 'unit' ? '加入常用' : '更新匯率');
    keep();
    if (p === 'calc') drawCalc(); else if (p === 'sci') drawSci(); else { drawKind(); drawConv(); }
    if (p === 'cur') refresh();
  }
  $('act').onclick = () => {
    if (S.page === 'calc') return showHist();
    if (S.page === 'sci') return showSciHist();
    if (S.page === 'cur') return refresh(true);
    const had = fav.some(same);
    fav = had ? fav.filter(f => !same(f)) : [S.u.slice(), ...fav];
    save('fav', fav); drawStar(); toast(had ? '已移除常用' : '已加入常用，可從右上角選單開啟');
  };
  $('nav').onclick = () => {
    closeAll(); $('shade').hidden = false;
    const d = $('drawer'); d.textContent = ''; d.append(el('b', '', '計算器'));
    for (const p of ['calc', 'sci', 'unit', 'cur']) {
      const b = el('button', S.page === p ? 'on' : '');
      b.innerHTML = p === 'calc' ? ICON.calc : p === 'sci' ? ICON.wrench : p === 'unit' ? ICON.ruler : svg('<circle cx="12" cy="12" r="9"/><path d="M15 8.5c-1-1.3-5.5-1.5-5.5 1s5.5 1.5 5.5 4-4.7 2.5-6 .8M12 5.5v13"/>');
      b.append(p === 'calc' ? '基礎計算' : TITLE[p]); b.onclick = () => show(p); d.append(b);
    }
    d.classList.add('on');
  };
  $('more').onclick = () => {
    closeAll(); $('shade').hidden = $('menu').hidden = false;
    const m = $('menu'); m.textContent = '';
    const item = (t, f) => { const b = el('button', '', t); b.onclick = () => { closeAll(); f(); }; m.append(b); };
    if (S.page === 'calc') {
      item('複製結果', () => copy(result()));
      item('自選按鍵', () => pickFk(0));
      item('清除全部記憶', () => { hist = []; S.live = 0; S.un = []; saveHist(); keep(); drawCalc(); toast('已清除記憶'); });
    } else if (S.page === 'sci') {
      item('複製結果', () => copy(xres()));
      item('清除工程計算記憶', () => { xh = []; X.live = 0; X.un = []; saveXh(); keepX(); drawSci(); toast('已清除記憶'); });
    } else {
      item('複製換算結果', () => copy($('v' + (1 - (isU() ? S.ua : S.ca))).textContent.replace(/,/g, '')));
      if (isU()) for (const f of fav) item(`常用：${UNITS[f[0]][f[1]][0]} → ${UNITS[f[0]][f[2]][0]}`, () => { S.u = f.slice(); keep(); drawConv(); });
    }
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
    if (native && native.theme) native.theme(bg, id !== 'dark'); // APK 的狀態列跟著換色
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
  window.onBack = () => { if (closeAll()) return true; if (S.page !== 'calc') { show('calc'); return true; } return false; };

  // 實體鍵盤
  const KEYS = { '*': '×', '/': '÷', '-': '−', Enter: '=', Backspace: 'back', Delete: 'C', c: 'C', '(': '()', ')': '()' };
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') return closeAll();
    if (!$('shade').hidden || (e.key === 'Enter' && document.activeElement !== document.body)) return;
    const k = KEYS[e.key] || e.key;
    if (S.page === 'sci') { if (/^(\d|[.+−×÷^%=!C]|\(\)|back)$/.test(k)) { e.preventDefault(); sciKey(k === 'C' ? 'AC' : k); } return; }
    if (S.page === 'calc' ? /^(\d|[.+−×÷^%=C]|\(\)|back)$/.test(k) : /^(\d|[.C]|back)$/.test(k)) { e.preventDefault(); (S.page === 'calc' ? calcKey : convKey)(k); }
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { saveHist(); if (S.page === 'cur') refresh(); } });

  // iOS 主畫面模式若底部有一截不在可視範圍內，就不必再預留 Home 橫條的空間
  function inset() {
    const top = parseFloat(getComputedStyle(document.querySelector('header')).paddingTop);
    const gap = navigator.standalone && top > 0 && innerHeight > innerWidth ? Math.max(0, screen.height - innerHeight) : 0;
    document.documentElement.style.setProperty('--gap', gap + 'px');
  }
  inset(); addEventListener('resize', inset);

  show(S.page);
  // 匯率與離線快取都等畫面開好、閒下來再做，不跟第一次載入搶網路
  const later = () => {
    if (S.page !== 'cur') setTimeout(refresh, 2000);
    if (!native && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
  };
  if (document.readyState === 'complete') later(); else addEventListener('load', later);
})();
