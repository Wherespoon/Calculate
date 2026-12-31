// 工程計算：算式以「符號陣列」儲存（sin( 算一個符號，刪除時整個刪掉）。
// 四則與整數次方沿用 engine.js 的精確分數；三角、對數等才用浮點，結果顯示 12 位有效數字。
(function (root) {
  'use strict';
  const E = root.Engine || require('./engine.js').Engine;
  const PI = E.R('3.14159265358979323846'), EU = E.R('2.71828182845904523536'), ONE = { n: 1n, d: 1n }, ZERO = { n: 0n, d: 1n };
  const abs = v => ({ n: v.n < 0n ? -v.n : v.n, d: v.d }), int = x => ({ n: BigInt(x), d: 1n });
  const FACE = { 'asin(': 'sin⁻¹(', 'acos(': 'cos⁻¹(', 'atan(': 'tan⁻¹(', 'cbrt(': '³√(', 'sqrt(': '√(', 'log2(': 'log₂(', root: 'ˣ√', mod: ' mod ' };
  const face = t => FACE[t] || t;
  const OPS = new Set(['+', '−', '×', '÷', '^', 'C', 'P', 'mod', 'root']);
  const POST = new Set(['!', '%', '²', '³', '⁻¹']);
  const isNum = t => /^[\d.]$/.test(t || ''), isOpen = t => /\($/.test(t || ''), isConst = t => t === 'π' || t === 'e' || t === 'Ans';
  const isVal = t => isNum(t) || t === ')' || POST.has(t) || isConst(t);

  // 分母太長時收斂到 40 位有效數字，避免一直乘下去超出範圍
  const LIM = 10n ** 80n;
  const tidy = v => (v.d > LIM ? E.R(E.fmt(v, 40)) : v);
  const flo = f => { if (isNaN(f)) throw new Error('超出可計算範圍'); return E.fromFloat(f); };
  const flo15 = f => { if (!isFinite(f)) throw new Error('超出可計算範圍'); return E.R(String(Number(f.toPrecision(15)))); };
  function pow(a, b) {
    if (a.n === 0n && b.n < 0n) throw new Error('不能除以 0');
    if (b.d === 1n) try { return tidy(E.pow(a, b)); } catch (e) { /* 太長就改用浮點 */ }
    if (a.n < 0n && b.d !== 1n) throw new Error('負數不能開這個次方');
    return flo(Math.pow(E.num(a), E.num(b)));
  }
  // ⁿ√x；負數可開奇數次方根，剛好開得盡就給精確值
  function nroot(k, x) {
    if (k.n === 0n) throw new Error('不能開 0 次方根');
    const odd = k.d === 1n && k.n % 2n !== 0n;
    if (x.n < 0n && !odd) throw new Error('負數不能開偶數次方根');
    if (x.n === 0n) { if (k.n < 0n) throw new Error('不能除以 0'); return ZERO; }
    const f = Math.pow(E.num(abs(x)), 1 / E.num(k)), r = flo(f), near = flo(Number(f.toPrecision(14)));
    let v = r;
    if (k.d === 1n) try { const c = E.sub(E.pow(near, k), abs(x)); if (c.n === 0n) v = near; } catch (e) { /* 用近似值 */ }
    return x.n < 0n ? E.sub(ZERO, v) : v;
  }
  function floorDiv(a, b) { const n = a.n * b.d, d = a.d * b.n, q = n / d; return n % d !== 0n && (n < 0n) !== (d < 0n) ? q - 1n : q; }
  function mod(a, b) {
    if (b.n === 0n) throw new Error('不能除以 0');
    return E.sub(a, E.mul(b, int(floorDiv(a, b))));
  }
  function fact(v) {
    if (v.d !== 1n || v.n < 0n) throw new Error('階乘只能用 0 以上的整數');
    if (v.n > 449n) throw new Error('數字超出範圍');
    let x = 1n;
    for (let i = 2n; i <= v.n; i++) x *= i;
    return { n: x, d: 1n };
  }
  function log10(v) {
    if (v.n <= 0n) throw new Error('對數只能用正數');
    const m = /^([\d.]+)E([+-]\d+)$/.exec(E.fmt(v, 17));
    return m ? Math.log10(Number(m[1])) + Number(m[2]) : Math.log10(E.num(v));
  }
  const ln = v => { const x = E.num(v); return v.n > 0n && x > 1e-300 && x < 1e300 ? Math.log(x) : log10(v) * Math.LN10; };
  const lg2 = v => { const x = E.num(v); return v.n > 0n && x > 1e-300 && x < 1e300 ? Math.log2(x) : log10(v) / Math.LOG10E * Math.LOG2E; };

  const HALF = E.R('0.5'), S30 = [ZERO, HALF, null, ONE, null, HALF, ZERO, E.R('-0.5'), null, E.R('-1'), null, E.R('-0.5')];
  function sinDeg(x) {
    const r = mod(x, int(360));
    if (r.d === 1n && r.n % 30n === 0n) { const s = S30[Number(r.n / 30n)]; if (s) return s; }
    return flo15(Math.sin(E.num(r) * Math.PI / 180));
  }
  // 弧度：π 只能取近似值，sin(π) 這種理論上是 0 的結果要歸零
  const snap = (f, x) => (Math.abs(x) > 1 && Math.abs(x) < 1e6 && Math.abs(f) < 5e-16 * Math.abs(x) ? 0 : f);
  function trig(name, v, deg) {
    if (deg) {
      if (name === 'sin') return sinDeg(v);
      if (name === 'cos') return sinDeg(E.add(v, int(90)));
      const r = mod(v, int(180));
      if (r.d === 1n) {
        if (r.n === 90n) throw new Error('tan 在這個角度沒有定義');
        if (r.n === 0n) return ZERO;
        if (r.n === 45n) return ONE;
        if (r.n === 135n) return int(-1);
      }
      return flo15(Math.tan(E.num(r) * Math.PI / 180));
    }
    const x = E.num(v), s = snap(Math.sin(x), x), c = snap(Math.cos(x), x);
    if (name === 'sin') return flo15(s);
    if (name === 'cos') return flo15(c);
    if (c === 0) throw new Error('tan 在這個角度沒有定義');
    return s === 0 ? ZERO : flo15(Math.tan(x));
  }
  function call(f, v, deg) {
    const x = () => E.num(v);
    switch (f) {
      case '(': return v;
      case 'sin(': case 'cos(': case 'tan(': return trig(f.slice(0, 3), v, deg);
      case 'asin(': case 'acos(': case 'atan(': return flo15(Math[f.slice(0, 4)](x()) * (deg ? 180 / Math.PI : 1));
      case 'sinh(': case 'cosh(': case 'tanh(': return flo15(Math[f.slice(0, 4)](x()));
      case 'ln(': return flo15(ln(v));
      case 'log(': return flo15(log10(v));
      case 'log2(': return flo15(lg2(v));
      case 'sqrt(': return nroot(int(2), v);
      case 'cbrt(': return nroot(int(3), v);
      case 'abs(': return abs(v);
    }
    throw new Error('算式有誤');
  }

  // 去掉尾端還沒打完的符號
  function trim(t) {
    let n = t.length;
    while (n && (OPS.has(t[n - 1]) || t[n - 1] === '⅟' || isOpen(t[n - 1]) || t[n - 1] === 'E')) n--;
    return t.slice(0, n);
  }
  const isCalc = t => trim(t).some((x, i) => !(isNum(x) || x === 'E' || x === '−' && (i === 0 || t[i - 1] === 'E')));

  function evaluate(src, o) {
    const t = trim(src), deg = !o || o.deg !== false, ans = o && o.ans;
    let i = 0;
    if (!t.length) return null;
    function primary() {
      const c = t[i];
      if (c === undefined) throw new Error('算式不完整');
      if (isOpen(c)) { i++; const v = expr(); if (t[i] === ')') i++; return call(c, v, deg); }
      if (c === 'π') { i++; return PI; }
      if (c === 'e') { i++; return EU; }
      if (c === 'Ans') { i++; return ans ? { n: BigInt(ans.n), d: BigInt(ans.d) } : ZERO; }
      let s = '';
      while (isNum(t[i])) s += t[i++];
      if (!s) throw new Error('算式不完整');
      if (t[i] === 'E') {
        i++; s += 'E';
        if (t[i] === '−') { s += '-'; i++; }
        let e = '';
        while (/^\d$/.test(t[i] || '')) e += t[i++];
        if (!e) throw new Error('算式不完整');
        s += e;
      }
      return E.R(s);
    }
    function postfix() {
      let v = primary(), pct = false;
      for (; POST.has(t[i]); i++) {
        const c = t[i];
        pct = c === '%';
        v = c === '%' ? E.div(v, int(100)) : c === '!' ? fact(v) : c === '²' ? pow(v, int(2)) : c === '³' ? pow(v, int(3)) : E.div(ONE, v);
      }
      return { v, pct };
    }
    function unary() {
      if (t[i] === '⅟') { i++; return { v: E.div(ONE, unary().v) }; }
      if (t[i] === '−') { i++; const u = unary(); return { v: E.sub(ZERO, u.v), pct: u.pct }; }
      const b = comb();
      if (t[i] === '^') { i++; return { v: pow(b.v, unary().v) }; }
      if (t[i] === 'root') { i++; return { v: nroot(b.v, unary().v) }; }
      return b;
    }
    // C、P 的 n、k 是寫在右上、右下的小格子，所以結合得最緊：2^5C2 = 2^(5C2)、−5C2 = −(5C2)
    function comb() {
      let a = postfix();
      while (t[i] === 'C' || t[i] === 'P') { const p = t[i++] === 'P'; a = { v: E.choose(a.v, postfix().v, p) }; }
      return a;
    }
    function term() {
      let a = unary();
      for (;;) {
        const c = t[i];
        if (c === '×') { i++; a = { v: tidy(E.mul(a.v, unary().v)) }; }
        else if (c === '÷') { i++; a = { v: tidy(E.div(a.v, unary().v)) }; }
        else if (c === 'mod') { i++; a = { v: mod(a.v, unary().v) }; }
        else if (isNum(c) || isOpen(c) || isConst(c) || c === '⅟') a = { v: tidy(E.mul(a.v, unary().v)) };
        else return a;
      }
    }
    function expr() {
      let a = term().v;
      while (t[i] === '+' || t[i] === '−') {
        const p = t[i++], b = term(), r = b.pct ? E.mul(a, b.v) : b.v; // 100+10% = 110，與基礎計算相同
        a = tidy(p === '+' ? E.add(a, r) : E.sub(a, r));
      }
      return a;
    }
    const v = expr();
    if (i < t.length) throw new Error('算式有誤');
    return v;
  }

  // 排版用：從 i 開始的一個項目到哪裡結束（數字、常數、括號，含後面的 ! ² 等）
  function atomEnd(t, i) {
    let j = i;
    while (t[j] === '√') j++;
    const from = j;
    if (isOpen(t[j])) { let d = 0; do { if (isOpen(t[j])) d++; else if (t[j] === ')') d--; j++; } while (d && j < t.length); }
    else if (isConst(t[j])) j++;
    else {
      while (isNum(t[j])) j++;
      if (j > from && t[j] === 'E') { j++; if (/^[+−-]$/.test(t[j] || '')) j++; while (isNum(t[j])) j++; }
    }
    if (j === from) return i;
    while (POST.has(t[j])) j++;
    return j;
  }
  function combEnd(t, i) { let j = atomEnd(t, i); while (j > i && (t[j] === 'C' || t[j] === 'P')) j = atomEnd(t, j + 1); return j; }
  function powEnd(t, i) {
    while (t[i] === '−' || t[i] === '⅟') i++;
    const j = combEnd(t, i);
    return j > i && (t[j] === '^' || t[j] === 'root') ? powEnd(t, j + 1) : j;
  }

  // 顯示：一般最多 12 位有效數字（15 位內的整數完整顯示）；eng 為工程記號，指數固定是 3 的倍數
  function fmt(v, eng) {
    if (!eng || v.n === 0n) return v.d === 1n && abs(v).n < 10n ** 15n ? E.fmt(v) : E.fmt(v, 12);
    const r = E.R(E.fmt(v, 12)), a = abs(r); // 先四捨五入，999.9999999999 才會正確進位
    let e = Math.floor((a.n.toString().length - a.d.toString().length) / 3) * 3 + 3;
    const p10 = k => (k >= 0 ? { n: 10n ** BigInt(k), d: 1n } : { n: 1n, d: 10n ** BigInt(-k) });
    let m = E.div(r, p10(e));
    while (abs(m).n < m.d) { e -= 3; m = E.div(r, p10(e)); }
    return E.fmt(m, 12) + (e ? 'E' + (e < 0 ? '-' : '+') + Math.abs(e) : '');
  }

  function atomStart(t, j) {
    while (POST.has(t[j - 1])) j--;
    if (t[j - 1] === ')') { let d = 0; do { j--; if (t[j] === ')') d++; else if (isOpen(t[j])) d--; } while (d && j > 0); return j; }
    if (isConst(t[j - 1])) return j - 1;
    while (isNum(t[j - 1])) j--;
    const e = t[j - 1] === '−' && t[j - 2] === 'E' ? j - 2 : t[j - 1] === 'E' ? j - 1 : -1;
    if (e >= 0) { j = e; while (isNum(t[j - 1])) j--; }
    return j;
  }

  // 在游標 c 輸入按鍵 k；規則與基礎計算一致：不讓使用者打出無效算式
  function input(t, c, k) {
    let L = t.slice(0, c);
    const Rt = t.slice(c), p = L[L.length - 1], val = isVal(p), same = { t, c }, done = () => ({ t: L.concat(Rt), c: L.length });
    if (k === 'back') { L.pop(); return done(); }
    if (t.length >= 150) return same;
    // 目前這個數字（游標左邊）
    let a = L.length;
    while (a && isNum(L[a - 1])) a--;
    const n = L.slice(a).join(''), sign = L[a - 1] === '−' && L[a - 2] === 'E', exp = L[a - 1] === 'E' || sign;
    const mul = () => { if (val) L.push('×'); };
    if (/^\d+$/.test(k)) {
      if (exp ? n.length >= 3 : n.length >= 30) return same;
      if (exp && k === '00' && n.length > 1) k = '0';
      if (val && !isNum(p)) L.push('×');
      if (n === '0') { if (/^0+$/.test(k)) return same; L.pop(); }
      if (!n && k === '00') k = '0';
      L.push(...k);
    } else if (k === '.') {
      let j = 0;
      while (/^\d$/.test(Rt[j] || '')) j++;
      if (exp || n.includes('.') || Rt[j] === '.') return same;
      if (!n) { mul(); L.push('0'); }
      L.push('.');
    } else if (k === 'E') {
      if (exp || p === 'E' || (n && (Rt[0] === 'E' || isNum(Rt[0])))) return same;
      if (!n) { mul(); L.push('1'); }
      L.push('E');
    } else if (exp && !n) { // 指數還沒打數字時，只接受負號
      if (k !== '−' || sign) return same;
      L.push('−');
    } else if (k === '⅟') {
      if (n && isNum(Rt[0])) { let q = c; while (isNum(t[q])) q++; return input(t, q, k); } // 游標在數字中間時，先移到數字後面
      if (!val) { if (p === 'C' || p === 'P') return same; L.push(k); return done(); }
      // 已經有數字：整個放到分母；C、P 連同 n、k 一起
      let s = atomStart(L, L.length);
      while (L[s - 1] === 'C' || L[s - 1] === 'P') s = atomStart(L, s - 1);
      const x = L.slice(s);
      L = L.slice(0, s).concat(k, x.join('') === '1' ? [] : x); // 剛打的是 1：變成「1 / 空格」
    } else if (POST.has(k)) {
      if (!val) return same;
      L.push(k);
    } else if (k === '()') {
      const open = L.filter(isOpen).length - L.filter(x => x === ')').length;
      if (val && open > 0) L.push(')'); else { mul(); L.push('('); }
    } else if (OPS.has(k)) {
      if (val) L.push(k);
      else if (k === '−') { if (p === '−') return same; if (p === '+' || p === 'C' || p === 'P') L.pop(); L.push(k); }
      else {
        let j = L.length;
        while (j && OPS.has(L[j - 1])) j--;
        if (!j || isOpen(L[j - 1]) || L[j - 1] === '⅟') return same;
        L = L.slice(0, j); L.push(k);
      }
    } else { mul(); L.push(...(k === 'e^' ? ['e', '^'] : k === '10^' ? ['1', '0', '^'] : [k])); }
    return done();
  }

  root.Sci = { evaluate, input, fmt, isCalc, trim, face, isNum, isOpen, OPS, atomEnd, combEnd, powEnd };
})(typeof window === 'undefined' ? module.exports : window);
