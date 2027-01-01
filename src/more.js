// 首頁以外的頁面：工程計算、單位換算、貨幣換算。首頁顯示後才載入，共用元件由 app.js 的 window.App 提供。
(function () {
  'use strict';
  const { $, E, el, svg, ICON, S, DAY, N, load, save, keep, toast, closeAll, sheet, copy, group, clock, bindKeys, face, pad, layout, caret, push, grab, show, PG, H, FK, FD, drawFk, drawCalc, saveHist, remember } = window.App;
  const Sci = window.Sci, UNITS = window.UNITS, CURRENCY = window.CURRENCY, now = Date.now();
  Object.assign(ICON, {
    star: svg('<path d="M7 4h10v16l-5-4-5 4z"/>'),
    re: svg('<path d="M12 4v10M7.5 10l4.5 4.5 4.5-4.5M5 19.5h14"/>'),
    swap: svg('<path d="M4.5 10a8 8 0 0 1 14-3.5M19 2.5v4.5h-4.5M19.5 14a8 8 0 0 1-14 3.5M5 21.5V17h4.5"/>'),
  });
  if (!S.u || !UNITS[S.u[0]]) S.u = ['面積', 0, 2];
  S.cc = S.cc || ['KRW', 'TWD'];
  S.kind = S.kind == null ? 2 : S.kind;
  let fav = load('fav', []);
  let busy = false, tried = 0;
  const rates = load('rates2', { at: 0, c: {} });

  pad($('padv'), [N('7'), N('8'), N('9'), ['back', ICON.back, 'op', '刪除'], N('4'), N('5'), N('6'), ['swap', ICON.swap, 'op', '對調'], N('1'), N('2'), N('3'), ['calc', ICON.calc, 'op', '用計算機計算'], N('0'), N('00'), N('.'), ['C', 'C', 'op', '清除']]);

  /* ---------- 基礎計算的彈出清單（H 是 app.js 裡的記憶、自選鍵與錯誤訊息） ---------- */
  function pickFk(i) {
    sheet('自選按鍵');
    const set = f => { H.fk = f; save('fk', f); drawFk(); };
    H.fk.forEach((k, j) => { const b = el('button', j === i ? 'on' : ''); b.setAttribute('aria-label', `第 ${j + 1} 鍵：${FK[k][1]}`); face(b, FK[k][0]); b.onclick = () => pickFk(j); $('sc').append(b); });
    for (const k of Object.keys(FK)) {
      const b = el('button', H.fk[i] === k ? 'on' : ''), f = el('span', 'ff'), at = H.fk.indexOf(k);
      face(f, FK[k][0]); b.append(f, FK[k][1]);
      if (at >= 0) b.append(el('small', '', `第 ${at + 1} 鍵`));
      // 選到別顆正在用的，就兩顆對調
      b.onclick = () => { const n = H.fk.slice(); if (at >= 0) n[at] = n[i]; n[i] = k; set(n); pickFk(i); };
      $('sl').append(b);
    }
    const r = el('button', '', '恢復預設'); r.onclick = () => { set(FD.slice()); pickFk(i); }; $('sl').append(r);
  }
  const math = (tag, cls, e) => { const x = el(tag, cls); x.append(layout([...e], -1)); return x; };
  // 把某條舊算式放回輸入區；原紀錄不動，之後的修改會另記一筆
  function recall(h) { push(grab()); S.s = h.e; S.c = h.e.length; S.ans = h.a || null; S.fresh = false; S.live = 0; H.err = ''; closeAll(); keep(); drawCalc(); }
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
    if (!H.hist.length) return drawCalc();
    $('shade').hidden = $('big').hidden = false;
    const L = $('bl'); L.textContent = '';
    pick = H.hist.find(h => h.id !== S.live) || H.hist[0];
    let cur;
    for (const h of H.hist.slice().reverse()) {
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
    $('bc').onclick = $('bx').onclick = closeAll;
  $('bo').onclick = () => recall(pick);

  function showHist() {
    saveHist(); sheet('計算記憶（保留一天）');
    const L = $('sl');
    if (!H.hist.length) return L.append(el('div', 'em', '還沒有記憶。輸入算式就會自動記下，不用按 =。'));
    for (const h of H.hist) {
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
      x.onclick = () => { H.hist = H.hist.filter(y => y !== h); saveHist(); showHist(); drawCalc(); };
      mid.append(a, b);
      row.append(el('time', '', clock(h.t)), mid, x);
      L.append(row);
    }
    function use() { H.err = ''; closeAll(); keep(); drawCalc(); }
  }
  Object.assign(PG.calc, { act: showHist, big: showBig, pick: pickFk });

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
    window.Bot.fetchAll([...first, ...all.filter(c => !first.includes(c))], (c, x) => { rates.c[c] = x; if (S.page === 'cur' && S.cc.includes(c)) drawConv(); }).then(n => {
      busy = false;
      if (n) { if (n === all.length) rates.at = t; save('rates2', rates); }
      if (manual) toast(n === all.length ? '台銀匯率已更新' : n ? '部分貨幣已更新，其餘稍後再試' : '更新失敗，請稍後再試');
      if (S.page === 'cur') drawConv();
    });
  }

  /* ---------- 註冊頁面 ---------- */
  const num = /^(\d|[.C]|back)$/;
  const conv = { key: convKey, keys: num, menu(item) {
    item('複製換算結果', () => copy($('v' + (1 - (isU() ? S.ua : S.ca))).textContent.replace(/,/g, '')));
    if (isU()) for (const f of fav) item(`常用：${UNITS[f[0]][f[1]][0]} → ${UNITS[f[0]][f[2]][0]}`, () => { S.u = f.slice(); keep(); drawConv(); });
  } };
  PG.sci = { icon: ICON.hist, name: '計算記憶', act: showSciHist, draw: drawSci, key: k => sciKey(k === 'C' ? 'AC' : k), keys: /^(\d|[.+−×÷^%=!C]|\(\)|back)$/, menu(item) {
    item('複製結果', () => copy(xres()));
    item('清除工程計算記憶', () => { xh = []; X.live = 0; X.un = []; saveXh(); keepX(); drawSci(); toast('已清除記憶'); });
  } };
  PG.unit = Object.assign({ icon: ICON.star, name: '加入常用', draw() { drawKind(); drawConv(); }, act() {
    const had = fav.some(same);
    fav = had ? fav.filter(f => !same(f)) : [S.u.slice(), ...fav];
    save('fav', fav); drawStar(); toast(had ? '已移除常用' : '已加入常用，可從右上角選單開啟');
  } }, conv);
  PG.cur = Object.assign({ icon: ICON.re, name: '更新匯率', draw() { drawKind(); drawConv(); refresh(); }, act() { refresh(true); } }, conv);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && S.page === 'cur') refresh(); });
  // iPhone、iPad 的啟動圖：加入主畫面時，系統會讀取符合這支手機尺寸的圖
  if ('standalone' in navigator && !navigator.standalone) {
    const w = Math.min(screen.width, screen.height), h = Math.max(screen.width, screen.height), l = el('link');
    l.rel = 'apple-touch-startup-image'; l.href = `splash/${w}x${h}x${devicePixelRatio}.png`;
    document.head.append(l);
  }
  setTimeout(refresh, 2000);
})();
