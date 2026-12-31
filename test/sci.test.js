const test = require('node:test'), assert = require('assert');
const { Sci: S } = require('../docs/sci.js');
const type = keys => { let o = { t: [], c: 0 }; for (const k of keys.split(' ')) o = S.input(o.t, o.c, k); return o.t; };
const ev = (keys, o) => S.fmt(S.evaluate(type(keys), o), o && o.eng);
const all = (list, o) => { for (const [k, r] of list) assert.strictEqual(ev(k, o), r, k); };
test('角度 DEG', () => all([['sin( 3 0', '0.5'], ['sin( 1 8 0', '0'], ['cos( 9 0', '0'], ['cos( 6 0', '0.5'], ['tan( 4 5', '1'], ['sin( − 3 0', '−0.5'], ['sin( 4 5', '0.707106781187'], ['asin( 0 . 5', '30'], ['acos( 0', '90'], ['atan( 1', '45'], ['sin( 3 9 0', '0.5'], ['sin( 3 0 () ² + cos( 3 0 () ²', '1']]));
test('弧度 RAD', () => all([['sin( π', '0'], ['cos( π', '−1'], ['sin( π ÷ 6', '0.5'], ['cos( π ÷ 2', '0'], ['tan( π ÷ 4', '1'], ['atan( 1', '0.785398163397'], ['sin( 1', '0.841470984808']], { deg: false }));
test('對數、次方、根號', () => all([['ln( e', '1'], ['log( 1 0 0 0', '3'], ['log2( 8', '3'], ['e^ 1', '2.71828182846'], ['ln( e^ 1 0 0', '100'], ['e^ 1 0 0', '2.68811714182E+43'], ['10^ − 3', '0.001'], ['2 ^ 1 0', '1024'], ['sqrt( 2 () ²', '2'], ['cbrt( − 8', '−2'], ['3 root 2 7', '3'], ['4 root 2', '1.189207115'], ['2 ^ 0 . 5', '1.41421356237'], ['− 2 ²', '−4'], ['4 ⁻¹', '0.25'], ['2 ³ ×', '8'], ['1 . 0 0 0 0 0 1 ^ 1 0 0 0', '1.00100049967'], ['log( 4 4 9 !', '997.585678445'], ['2 ^ 3 ^ 2', '512']]));
test('其他', () => all([['5 !', '120'], ['1 0 C 3', '120'], ['1 0 P 3', '720'], ['1 7 mod 5', '2'], ['− 7 mod 3', '2'], ['abs( − 5', '5'], ['sinh( 1', '1.17520119364'], ['1 . 5 E − 3 × 2', '0.003'], ['6 E 2 3', '6E+23'], ['1 0 0 + 1 0 %', '110'], ['0 . 1 + 0 . 2', '0.3'], ['1 ÷ 3 × 3', '1'], ['2 π', '6.28318530718'], ['2 ² 3', '12']]));
test('工程記號', () => { all([['1 2 3 4 5', '12.345E+3'], ['0 . 0 0 0 0 4 7', '47E-6'], ['9 9 9', '999'], ['1 0 0 0', '1E+3'], ['0 . 1', '100E-3'], ['− 1 5 0 0 0 0 0', '−1.5E+6'], ['1 E 9', '1E+9'], ['1 E − 9', '1E-9'], ['0', '0']], { eng: true }); });
test('Ans', () => assert.strictEqual(ev('Ans × 3', { ans: { n: '1', d: '3' } }), '1'));
test('錯誤', () => { for (const k of ['tan( 9 0', 'ln( 0', 'asin( 2', '1 ÷ 0', '0 ⁻¹', '2 . 5 !', 'sqrt( − 1', '5 mod 0', '9 9 9 !']) assert.throws(() => S.evaluate(type(k)), Error, k); assert.throws(() => S.evaluate(type('tan( π ÷ 2'), { deg: false })); });
test('輸入規則', () => {
  for (const [k, r] of [['5 sin(', '5×sin('], ['+ × 5', '5'], ['5 + × 2', '5×2'], ['5 E + 3', '5E3'], ['5 E − − 3', '5E−3'], ['sin( back', ''], ['1 . 2 . 3', '1.23'], ['0 0 5', '5'], ['E 3', '1E3'], ['sin( 3 0 () 2', 'sin(30)×2'], ['! 3 !', '3!']]) assert.strictEqual(type(k).join(''), r, k);
});
test('隨機按鍵不會打出「算式有誤」', () => {
  const K = '1 2 0 00 . E + − × ÷ ^ root mod C P () sin( ln( sqrt( π e Ans ! % ² ⁻¹ back'.split(' ');
  for (let n = 0; n < 20000; n++) {
    let o = { t: [], c: 0 };
    for (let i = 0; i < 12; i++) o = S.input(o.t, o.c, K[Math.random() * K.length | 0]);
    try { const v = S.evaluate(o.t); if (v) { S.fmt(v); S.fmt(v, true); } } catch (e) { assert.ok(!/有誤|不完整|格式/.test(e.message) && e.constructor === Error, o.t.join(' ') + ' → ' + e); }
  }
});
