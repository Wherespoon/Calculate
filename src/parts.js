// 算式的符號種類與分段，排版（app.js）和工程計算（sci.js）共用
(function (root) {
  'use strict';
  const FACE = { 'asin(': 'sin⁻¹(', 'acos(': 'cos⁻¹(', 'atan(': 'tan⁻¹(', 'cbrt(': '³√(', 'sqrt(': '√(', 'log2(': 'log₂(', root: 'ˣ√', mod: ' mod ' };
  const face = t => FACE[t] || t;
  const OPS = new Set(['+', '−', '×', '÷', '^', 'C', 'P', 'mod', 'root']);
  const POST = new Set(['!', '%', '²', '³', '⁻¹']);
  const isNum = t => /^[\d.]$/.test(t || ''), isOpen = t => /\($/.test(t || ''), isConst = t => t === 'π' || t === 'e' || t === 'Ans';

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

  root.Sci = { face, OPS, POST, isNum, isOpen, isConst, atomEnd, combEnd, powEnd };
})(typeof window === 'undefined' ? module.exports : window);
