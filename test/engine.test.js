const test = require('node:test'), assert = require('assert');
const { Engine: E } = require('../docs/engine.js'), { Bot } = require('../docs/bot.js');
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
