// 計算核心：全程用 BigInt 分數運算，所以 0.1+0.2=0.3、1÷3×3=1，不會有浮點誤差。
(function (root) {
  'use strict';
  const MAX = 10n ** 1000n, P = 15;
  const abs = a => (a < 0n ? -a : a);
  function gcd(a, b) { while (b) { const t = a % b; a = b; b = t; } return a; }
  function q(n, d) {
    if (d === 0n) throw new Error('不能除以 0');
    if (d < 0n) { n = -n; d = -d; }
    const g = gcd(abs(n), d);
    if (g > 1n) { n /= g; d /= g; }
    if (abs(n) > MAX || d > MAX) throw new Error('數字超出範圍');
    return { n, d };
  }
  const add = (a, b) => q(a.n * b.d + b.n * a.d, a.d * b.d);
  const sub = (a, b) => q(a.n * b.d - b.n * a.d, a.d * b.d);
  const mul = (a, b) => q(a.n * b.n, a.d * b.d);
  const div = (a, b) => q(a.n * b.d, a.d * b.n);
  // "12.5"、"1.5E-7"、"400/121"
  function R(s) {
    s = String(s).replace(/−/g, '-');
    const sl = s.indexOf('/');
    if (sl > 0) return div(R(s.slice(0, sl)), R(s.slice(sl + 1)));
    const m = /^(-?)(\d*)\.?(\d*)(?:[eE]([+-]?\d+))?$/.exec(s);
    if (!m || !(m[2] + m[3])) throw new Error('格式錯誤');
    const e = Number(m[4] || 0) - m[3].length;
    if (Math.abs(e) > 1000) throw new Error('數字超出範圍');
    let n = BigInt(m[2] + m[3]);
    if (m[1]) n = -n;
    return e >= 0 ? q(n * 10n ** BigInt(e), 1n) : q(n, 10n ** BigInt(-e));
  }
  const num = v => Number(fmt(v, 17).replace('−', '-'));
  function fromFloat(f) {
    if (!isFinite(f)) throw new Error('數字超出範圍');
    return R(String(f));
  }
  function pow(a, b) {
    if (b.d === 1n && abs(b.n) <= 5000n) {
      const e = abs(b.n), size = Math.max(abs(a.n).toString().length, a.d.toString().length);
      if (a.n !== 0n && size * Number(e) > 8000) throw new Error('數字超出範圍');
      const r = { n: a.n ** e, d: a.d ** e };
      return b.n < 0n ? q(r.d, r.n) : q(r.n, r.d);
    }
    const f = Math.pow(num(a), num(b));
    if (isNaN(f)) throw new Error('無法計算');
    return fromFloat(f);
  }
  function sqrt(a) {
    if (a.n < 0n) throw new Error('負數不能開根號');
    return fromFloat(Math.sqrt(num(a)));
  }

  // 組合 C(n,r)、排列 P(n,r)
  function choose(a, b, perm) {
    if (a.d !== 1n || b.d !== 1n || a.n < 0n || b.n < 0n) throw new Error('C、P 只能用 0 以上的整數');
    const n = a.n;
    let r = b.n, x = 1n;
    if (r > n) return { n: 0n, d: 1n };
    if (!perm && r > n - r) r = n - r;
    for (let i = 1n; i <= r; i++) {
      x = perm ? x * (n - i + 1n) : x * (n - i + 1n) / i;
      if (x > MAX) throw new Error('數字超出範圍');
    }
    return { n: x, d: 1n };
  }

  // 轉成最多 p 位有效數字的字串
  function fmt(v, p) {
    p = p || P;
    if (v.n === 0n) return '0';
    const neg = v.n < 0n ? '−' : '', n = abs(v.n), d = v.d;
    if (d === 1n && n < 10n ** 18n && p === P) return neg + n;
    let e = n.toString().length - d.toString().length;
    if (e >= 0 ? n < d * 10n ** BigInt(e) : n * 10n ** BigInt(-e) < d) e--;
    const k = p - 1 - e;
    let num = n, den = d;
    if (k >= 0) num *= 10n ** BigInt(k); else den *= 10n ** BigInt(-k);
    let s = ((num * 2n + den) / (den * 2n)).toString();
    if (s.length > p) { s = s.slice(0, p); e++; }
    s = s.replace(/0+$/, '');
    if (e >= p || e < -9) return neg + s[0] + (s.length > 1 ? '.' + s.slice(1) : '') + 'E' + (e < 0 ? '-' : '+') + Math.abs(e);
    if (e < 0) return neg + '0.' + '0'.repeat(-e - 1) + s;
    if (s.length <= e + 1) return neg + s + '0'.repeat(e + 1 - s.length);
    return neg + s.slice(0, e + 1) + '.' + s.slice(e + 1);
  }

  // 去掉尾端還沒打完的符號，讓「12+」也能即時預覽
  function trim(s) { return s.replace(/[+−×÷^CP√(⅟]+$/, ''); }
  // 是否真的是一個算式（不只是一個數字）
  const isCalc = s => /[+−×÷^CP%√⅟]/.test(trim(s).replace(/^−/, ''));

  // ans：上一次按 = 的精確值，避免 1÷3= 之後 ×3 變成 0.999…
  function evaluate(src, ans) {
    const s = trim(src);
    let i = 0;
    if (!s) return null;
    const lead = /^⅟*/.exec(s)[0].length; // 對上一題答案取倒數時，也要用精確值
    function primary() {
      if (i === lead && ans && s.startsWith(ans.s, lead) && !/[\d.E]/.test(s[lead + ans.s.length] || '')) {
        i = lead + ans.s.length;
        return { n: BigInt(ans.n), d: BigInt(ans.d) };
      }
      const c = s[i];
      if (c === '(') {
        i++;
        const v = expr();
        if (s[i] === ')') i++;
        return v;
      }
      if (c === '√') { i++; return sqrt(s[i] === '⅟' ? unary().v : primary()); }
      if (c === 'π') { i++; return R('3.14159265358979323846'); }
      const m = /^(?:\d+\.?\d*|\.\d+)(?:E[+-]\d+)?/.exec(s.slice(i));
      if (!m) throw new Error('算式不完整');
      i += m[0].length;
      return R(m[0]);
    }
    function postfix() {
      let v = primary(), pct = false;
      while (s[i] === '%') { i++; v = div(v, { n: 100n, d: 1n }); pct = true; }
      return { v, pct };
    }
    function unary() {
      if (s[i] === '⅟') { i++; return { v: div({ n: 1n, d: 1n }, unary().v), pct: false }; }
      if (s[i] === '−' && !(i === 0 && ans && s.startsWith(ans.s))) {
        i++;
        const u = unary();
        return { v: { n: -u.v.n, d: u.v.d }, pct: u.pct };
      }
      const b = comb();
      if (s[i] === '^') { i++; return { v: pow(b.v, unary().v), pct: false }; }
      return b;
    }
    // C、P 的 n、k 寫在右上、右下的小格子，結合得最緊：2^5C2 = 2^(5C2)、−5C2 = −(5C2)
    function comb() {
      let a = postfix();
      while (s[i] === 'C' || s[i] === 'P') { const p = s[i++] === 'P'; a = { v: choose(a.v, postfix().v, p) }; }
      return a;
    }
    function term() {
      let a = unary();
      for (;;) {
        const c = s[i];
        if (c === '×') { i++; a = { v: mul(a.v, unary().v) }; }
        else if (c === '÷') { i++; a = { v: div(a.v, unary().v) }; }
        else if (c && /[\d.(√π⅟]/.test(c)) a = { v: mul(a.v, unary().v) };
        else return a;
      }
    }
    function expr() {
      let a = term().v;
      while (s[i] === '+' || s[i] === '−') {
        const o = s[i++], b = term();
        // 100+10% = 110
        const r = b.pct ? mul(a, b.v) : b.v;
        a = o === '+' ? add(a, r) : sub(a, r);
      }
      return a;
    }
    const v = expr();
    if (i < s.length) throw new Error('算式有誤');
    return v;
  }

  // 依游標位置輸入一個按鍵；規則：不讓使用者打出無效算式
  function input(s, c, k) {
    let L = s.slice(0, c);
    const Rt = s.slice(c), p = L.slice(-1), done = () => ({ s: L + Rt, c: L.length });
    const cur = /(?:\d+\.?\d*|\.\d+)(?:E[+-]?\d*)?$/.exec(L), n = cur ? cur[0] : '';
    const value = /[\d.)%π]/.test(p);
    if (k === 'back') {
      L = /E[+-]?\d*$/.test(L) ? L.replace(/E[+-]?\d*$/, '') : L.slice(0, -1);
      return done();
    }
    if (s.length >= 200) return { s, c };
    if (k === '⅟') {
      const more = /^[\d.]*/.exec(Rt)[0]; // 游標在數字中間時，先移到數字後面
      if (more && n) return input(s, c + more.length, k);
      if (!value) return p === 'C' || p === 'P' ? { s, c } : { s: L + k + Rt, c: c + 1 };
      let a = L.length;
      while (L[a - 1] === '%') a--;
      if (L[a - 1] === ')') { let d = 0; do { a--; if (L[a] === ')') d++; else if (L[a] === '(') d--; } while (d && a > 0); }
      else if (L[a - 1] === 'π') a--;
      else a -= /(?:\d+\.?\d*|\.\d+)(?:E[+-]?\d*)?$/.exec(L.slice(0, a))[0].length;
      while (L[a - 1] === '√') a--;
      // 剛打的是 1：直接變成「1 / 空格」，等著輸入分母
      const x = L.slice(a);
      L = L.slice(0, a) + k + (x === '1' ? '' : x);
      return done();
    }
    if (/^\d+$/.test(k)) {
      if (/[)%π]/.test(p)) L += '×';
      if (/E/.test(n) || n.length >= 30) return { s, c };
      if (n === '0') { if (/^0+$/.test(k)) return { s, c }; L = L.slice(0, -1); }
      if (!n && /^0+$/.test(k)) k = '0';
      L += k;
    } else if (k === '.') {
      const after = /^\d*\.?/.exec(Rt)[0];
      if (/[.E]/.test(n) || /\./.test(after)) return { s, c };
      if (/[)%π]/.test(p)) L += '×';
      L += n ? '.' : '0.';
    } else if (k === '%') {
      if (!value) return { s, c };
      L += k;
    } else if (k === '()') {
      const open = L.split('(').length - L.split(')').length;
      L += !value ? '(' : open > 0 ? ')' : '×(';
    } else if (k === '√' || k === 'π') {
      L += (value ? '×' : '') + k;
    } else { // 運算子
      if (value) L += k;
      else if (k[0] === '−') { if (p !== '−' && p !== '√') L = /[+CP]/.test(p) ? L.slice(0, -1) + k : L + k; }
      else {
        const base = L.replace(/[+−×÷^CP]+$/, '');
        if (!base || /[(√⅟]$/.test(base)) return { s, c };
        L = base + k;
      }
    }
    return done();
  }

  root.Engine = { R, add, sub, mul, div, pow, choose, num, fromFloat, fmt, evaluate, input, isCalc, trim };
})(typeof window === 'undefined' ? module.exports : window);
