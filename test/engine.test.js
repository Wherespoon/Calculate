const test = require('node:test'), assert = require('assert');
const { Engine: E } = require('../src/engine.js'), { Bot } = require('../src/bot.js');
const ev = s => E.fmt(E.evaluate(s));
const type = keys => { let o = { s: '', c: 0 }; for (const k of keys) o = E.input(o.s, o.c, k); return o.s; };
test('運算', () => {
  for (const [s, r] of [['0.1+0.2', '0.3'], ['1÷3×3', '1'], ['2+3×4', '14'], ['100+10%', '110'], ['200−25%', '150'], ['200×10%', '20'], ['50%', '0.5'], ['2^3^2', '512'], ['−2^2', '−4'], ['2^−1', '0.5'], ['√9+1', '4'], ['√2^2', '2'], ['2(3+4)', '14'], ['(1+2', '3'], ['12+', '12'], ['1÷3', '0.333333333333333'], ['2÷3', '0.666666666666667'], ['99999999999×99999999999', '9.9999999998E+21'], ['1÷10000000000000', '1E-13'], ['1.5E+20×2', '3E+20'], ['5×−3', '−15'], ['999999999999999.9+0.05', '1E+15'], ['9^0.5', '3'], ['100+10%×2', '100.2']])
    assert.strictEqual(ev(s), r, s);
});
test('錯誤', () => { for (const s of ['1÷0', '√(0−4)', '9^99999', '(0−8)^0.5']) assert.throws(() => ev(s), undefined, s); });
test('接續上一題用精確值', () => {
  const v = E.evaluate('1÷3'), s = E.fmt(v), a = { s, n: String(v.n), d: String(v.d) };
  assert.strictEqual(E.fmt(E.evaluate(s + '×3', a)), '1');
  const w = { s: '−5', n: '-5', d: '1' };
  assert.strictEqual(E.fmt(E.evaluate('−5^2', w)), '25');
});
test('按鍵輸入規則', () => {
  for (const [k, r] of [[['0', '0', '5'], '5'], [['00', '00'], '0'], [['1', '+', '×', '2'], '1×2'], [['5', '×', '−', '3'], '5×−3'], [['5', '×', '−', '+'], '5+'], [['.', '5', '.', '1'], '0.51'], [['()', '1', '+', '2', '()', '3'], '(1+2)×3'], [['2', '()', '3'], '2×(3'], [['+', '×', '−', '4'], '−4'], [['%', '9', '%'], '9%'], [['5', '^2'], '5^2'], [['4', '^−1'], '4^−1'], [['3', 'back', 'back'], '']])
    assert.strictEqual(type(k), r, k.join(' '));
});
test('台銀匯率取最新一天、缺值為 0', () => {
  assert.deepStrictEqual(Bot.parse([{ date: '2026-12-30', cash_buy: 0.02, cash_sell: 0.024, spot_buy: -99, spot_sell: -99 }, { date: '2026-12-29', cash_buy: 1, cash_sell: 1, spot_buy: 1, spot_sell: 1 }]), { d: '2026-12-30', r: [0.02, 0, 0.024, 0] });
  assert.strictEqual(Bot.parse([]), null);
});
test('排列組合', () => {
  for (const [s, r] of [['49C6', '13983816'], ['10P3', '720'], ['5C0', '1'], ['3C5', '0'], ['1÷49C6', '0.0000000715112384201852'], ['5C2×3C1÷8C3', '0.535714285714286'], ['52C5', '2598960'], ['2×5C2', '20'], ['(2+3)P2', '20'], ['100C50', '1.00891344545564E+29'], ['10C', '10']]) assert.strictEqual(ev(s), r, s);
  for (const s of ['2.5C2', '(0−5)C2', '9999999C999999']) assert.throws(() => ev(s), undefined, s);
  assert.strictEqual(type(['1', '0', 'C', 'P', '3']), '10P3');
  assert.strictEqual(type(['C', '4', '9', 'C', '−', '6']), '49−6');
});
test('幾分之一', () => {
  for (const [k, s, r] of [['1 ⅟ 2', '⅟2', '0.5'], ['⅟ 4', '⅟4', '0.25'], ['4 ⅟ + 1', '⅟4+1', '1.25'], ['2 × 4 ⅟', '2×⅟4', '0.5'], ['() 2 + 3 () ⅟', '⅟(2+3)', '0.2'], ['√ 4 ⅟', '⅟√4', '0.5'], ['√ ⅟ 4', '√⅟4', '0.5'], ['⅟ + 3', '⅟3', '0.333333333333333'], ['8 ^ 3 ⅟', '8^⅟3', '2'], ['⅟ 2 ^2', '⅟2^2', '0.25'], ['5 0 % ⅟', '⅟50%', '2'], ['3 ⅟ × 3', '⅟3×3', '1']]) { const x = type(k.split(' ')); assert.strictEqual(x, s, k); assert.strictEqual(ev(x), r, k); }
  assert.throws(() => ev('⅟0'));
  const v = E.evaluate('2÷3'), a = { s: E.fmt(v), n: String(v.n), d: String(v.d) };
  assert.strictEqual(E.fmt(E.evaluate('⅟' + a.s, a)), '1.5');
  const K = '1 2 0 . + − × ÷ ^ ^2 √ π % () ⅟ back'.split(' ');
  for (let n = 0; n < 20000; n++) { let o = { s: '', c: 0 }; for (let i = 0; i < 12; i++) o = E.input(o.s, o.c, K[Math.random() * K.length | 0]); try { E.evaluate(o.s); } catch (e) { assert.ok(!/有誤|不完整|格式/.test(e.message) && e.constructor === Error, o.s + ' ' + e); } }
});
test('自選鍵：立方、000、組合排列', () => {
  for (const [k, r] of [['5 ^3', '125'], ['2 000', '2000'], ['000 5', '5'], ['5 C 2', '10'], ['2 × 5 P 2', '40'], ['2 ^ 5 C 2', '1024'], ['− 5 C 2', '−10'], ['1 ÷ 4 C 2', '0.166666666666667']]) assert.strictEqual(ev(type(k.split(' '))), r, k);
});
