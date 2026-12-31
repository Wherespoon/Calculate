// 臺灣銀行每日牌告匯率。資料由 FinMind 開放資料 API 彙整（台銀網站本身不允許網頁跨站讀取）。
// 每種貨幣：{d:'日期', r:[現金買入, 即期買入, 現金賣出, 即期賣出]}；台銀沒報價的欄位為 0
(function (root) {
  'use strict';
  const API = 'https://api.finmindtrade.com/api/v4/data?dataset=TaiwanExchangeRate';
  function parse(rows) {
    const x = (rows || []).slice().sort((a, b) => (a.date < b.date ? -1 : 1)).pop();
    if (!x) return null;
    const r = [x.cash_buy, x.spot_buy, x.cash_sell, x.spot_sell].map(v => (Number(v) > 0 ? Number(v) : 0)); // 缺值為 -99
    return r.some(v => v) ? { d: x.date, r } : null;
  }
  // 依序抓 codes，每拿到一種就呼叫 got(code, 資料)；回傳成功筆數
  async function fetchAll(codes, got) {
    const start = new Date(Date.now() - 16 * 864e5).toISOString().slice(0, 10), todo = codes.slice(); // 16 天可涵蓋春節連假
    let ok = 0, stop = false;
    async function worker() {
      while (todo.length && !stop) {
        const c = todo.shift(), ac = new AbortController(), t = setTimeout(() => ac.abort(), 12000);
        try {
          const q = await fetch(`${API}&data_id=${c}&start_date=${start}`, { signal: ac.signal });
          if (!q.ok) { stop = true; break; }
          const p = parse((await q.json()).data);
          if (p) { got(c, p); ok++; }
        } catch (e) { stop = true; } finally { clearTimeout(t); }
      }
    }
    await Promise.all([worker(), worker(), worker(), worker()]);
    return ok;
  }
  root.Bot = { parse, fetchAll };
})(typeof window === 'undefined' ? module.exports : window);
