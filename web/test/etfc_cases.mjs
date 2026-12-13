// ETF 收益分配組成：證交所 e添富配息清單解析、公告五項 → 所得類別、各期取值（公告／暫估）、二代健保分項（App 對應 EtfTaxCompTest，待送交）。
// 執行：node web/test/etfc_cases.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(path.join(here, '..', 'app.js'), 'utf8');
// 取出函數原文：單行函數取該行，多行取到下一個行首的 }
const grab = (name) => {
  const i = src.indexOf('\nfunction ' + name + '('); if (i < 0) throw new Error('找不到 ' + name);
  const eol = src.indexOf('\n', i + 1); const line = src.slice(i, eol);
  const bal = (s) => (s.match(/\{/g) || []).length - (s.match(/\}/g) || []).length;
  if (bal(line) === 0) return line + '\n';
  const j = src.indexOf('\n}\n', i); return src.slice(i, j + 3);
};
const ci = src.indexOf('\nconst TAXI'); const def = src.slice(ci, src.indexOf('\nfunction taxCompDef', ci));
const names = ['taxCompNorm', 'divGross', 'divNhi', 'divNhiComp', 'etfcRoc', 'etfcSum', 'etfcParse', 'etfcMerge', 'etfcMap', 'etfcDay', 'etfcShift', 'etfcPick'];
const L = new Function(def + names.map(grab).join('') + '\nreturn { ' + names.join(', ') + ' };')();
let fail = 0;
const t = (name, fn) => { const bad = []; try { fn((c, msg) => { if (!c) bad.push(msg); }); } catch (e) { bad.push(e.message); } if (bad.length) { fail++; console.log('✗ ' + name + '：' + bad.join('；')); } else console.log('✓ ' + name); };
const near = (a, b) => Math.abs(a - b) < 1e-6;
const J = (o) => JSON.stringify(o);

const comp = (a, b, c, d, e) => `預估收益分配組成占比資訊：<br>(1)股利所得占比 ${a} %<br>(2)利息所得占比 ${b} %<br>(3)收益平準金占比 ${c} %<br>(4)已實現資本利得占比 ${d} %<br>(5)其他所得占比 ${e} %<br>註：計算公式為【預估各組成項目分配之收益】/【預估收益分配金額】`;
const row = (s, n, ex, base, pay, amt, detail) => `<tr><td>${s}</td><td>${n}</td><td>${ex}</td><td>${base}</td><td>${pay}</td><td>${amt}</td><td><a href="#">詳細資料</a>${detail || ''}</td><td>115</td></tr>`;
const HTML = `<html><head><script>var x = '00999 假 115年01月01日';</script></head><body>
<select><option>00878 國泰永續高股息</option></select>
<table><thead><tr><th>證券代號</th><th>證券簡稱</th><th>除息交易日</th><th>收益分配基準日</th><th>收益分配發放日</th><th>收益分配金額</th><th>收益分配金標準</th><th>公告年度</th></tr></thead><tbody>
${row('00907', '永豐優息存股', '115年12月23日', '115年12月29日', '116年01月19日', '', '')}
${row('00878', '國泰永續高股息', '115年11月17日', '115年11月23日', '115年12月11日', '1.25', comp('8.00', '0.00', '0.00', '92.00', '0.00'))}
${row('00949', '復華日本龍頭', '115年11月18日', '115年11月24日', '115年12月14日', '3.02', comp('100.00', '0.00', '0.00', '0.00', '0.00'))}
${row('00878', '國泰永續高股息', '115年08月18日', '115年08月24日', '115年09月11日', '1.01', comp('15.00', '0.00', '10.00', '75.00', '0.00'))}
<tr><td>00717</td><td>富邦美國特別股</td><td>115年07月16日</td><td>115年07月22日</td><td>115年08月10日</td><td>0.141</td><td>詳細資料</td><td>115</td></tr>
<tr><td colspan="8">${comp('100.00', '0.00', '0.00', '0.00', '0.00')}</td></tr>
</tbody></table></body></html>`;

t('解析證交所配息清單', (ok) => {
  const d = L.etfcParse(HTML);
  ok(J(Object.keys(d).sort()) === J(['00717', '00878', '00907', '00949']), 'keys ' + J(Object.keys(d)));
  ok(J(d['00878'][1]) === J(['2026-11-17', '2026-12-11', 1.25, 8, 0, 0, 92, 0]), '00878 ' + J(d['00878']));
  ok(d['00878'][0][0] === '2026-08-18' && d['00878'][0][5] === 10, '依除息日排序');
  ok(J(d['00907'][0]) === J(['2026-12-23', '2027-01-19', 0, 0, 0, 0, 0, 0]), '待公告 ' + J(d['00907']));
  ok(d['00717'][0][3] === 100, '組成在下一列也能對到 ' + J(d['00717']));
  ok(L.etfcRoc('116年01月19日') === '2027-01-19' && L.etfcRoc('x') === '', '民國日期');
});
t('合併：已公告不被待公告覆蓋，新公告會更新', (ok) => {
  const a = { '00878': [['2026-11-17', '2026-12-11', 1.25, 8, 0, 0, 92, 0]] };
  const m1 = L.etfcMerge(a, { '00878': [['2026-11-17', '2026-12-11', 0, 0, 0, 0, 0, 0], ['2027-02-17', '2027-03-11', 0, 0, 0, 0, 0, 0]] });
  ok(m1['00878'].length === 2 && m1['00878'][0][3] === 8, J(m1));
  const m2 = L.etfcMerge(m1, { '00878': [['2027-02-17', '2027-03-11', 0.9, 20, 0, 0, 80, 0]] }); ok(m2['00878'][1][3] === 20, J(m2));
});
t('公告五項 → 所得類別', (ok) => {
  const r = ['d', 'p', 1, 30, 10, 20, 35, 5];
  const e = L.etfcMap('TW_ETF_EQUITY', r); ok(near(e['54C'], 0.3) && near(e['5A'], 0.1) && near(e.EQ, 0.2) && near(e['76W'], 0.4), 'equity ' + J(e));
  const o = L.etfcMap('TW_ETF_OVERSEAS', r); ok(near(o.OS, 0.8) && near(o.EQ, 0.2) && !o['54C'], 'overseas ' + J(o));
  const b = L.etfcMap('TW_ETF_BOND', ['d', 'p', 1, 0, 100, 0, 0, 0]); ok(near(b.OS, 1), 'bond');
  const p = L.etfcMap('TW_ETF_OPTION', r); ok(near(p.OPT, 0.05) && near(p['76W'], 0.35), 'option ' + J(p));
  ok(L.etfcMap('TW_ETF_EQUITY', ['d', 'p', 0, 0, 0, 0, 0, 0]) === null, 'pending → null');
});
t('各期取值：公告／發放日／75 天內／暫估／無資料', (ok) => {
  const rows = [['2026-02-17', '2026-03-11', 0.5, 20, 0, 0, 80, 0], ['2026-05-18', '2026-06-11', 0.5, 40, 0, 0, 60, 0], ['2026-08-18', '2026-09-11', 1.01, 10, 0, 0, 90, 0],
    ['2026-11-17', '2026-12-11', 1.25, 8, 0, 0, 92, 0], ['2027-02-17', '2027-03-11', 0, 0, 0, 0, 0, 0]];
  const a = L.etfcPick(rows, 'TW_ETF_EQUITY', '2026-11-17'); ok(a.st === 'ok' && near(a.c['54C'], 0.08), 'ex ' + J(a));
  const b = L.etfcPick(rows, 'TW_ETF_EQUITY', '2026/12/11'); ok(b.st === 'ok' && b.r[0] === '2026-11-17', 'pay');
  const c = L.etfcPick(rows, 'TW_ETF_EQUITY', '2026-12-15'); ok(c.st === 'ok' && c.r[0] === '2026-11-17', '75 天內 ' + J(c));
  const d = L.etfcPick(rows, 'TW_ETF_EQUITY', ''); ok(d.st === 'est' && d.n === 4 && near(d.c['54C'], (0.2 + 0.4 + 0.1 + 0.08) / 4), '最新期待公告→近 4 期均值 ' + J(d));
  const e = L.etfcPick(rows, 'TW_ETF_EQUITY', '2026-03-11'); ok(e.st === 'ok', 'first');
  const f = L.etfcPick(rows.slice(0, 2), 'TW_ETF_EQUITY', '2025-12-01'); ok(f.st === 'est' && f.n === 2, '更早期別無資料→取最早幾期 ' + J(f));
  ok(L.etfcPick([], 'TW_ETF_EQUITY', '') === null && L.etfcPick([['2026-01-01', '2026-02-01', 0, 0, 0, 0, 0, 0]], 'TW_ETF_EQUITY', '') === null, 'none');
});
t('驗收：00878 600 股 × 1.25（54C 8%、76W 92%）', (ok) => {
  const g = L.divGross(600, 1.25); const c = L.etfcPick(L.etfcParse(HTML)['00878'], 'TW_ETF_EQUITY', '2026-12-11').c;
  const a54 = Math.round(g * c['54C']); ok(g === 750 && a54 === 60 && g - a54 === 690, `g ${g} 54C ${a54}`); ok(L.divNhiComp(g, c) === 0, 'nhi');
});
t('驗收：00949 海外 ETF 大額配息不扣健保', (ok) => {
  const c = L.etfcPick(L.etfcParse(HTML)['00949'], 'TW_ETF_OVERSEAS', '').c; ok(near(c.OS, 1) && !c['54C'], J(c));
  ok(L.divNhiComp(L.divGross(100000, 3.02), c) === 0, 'nhi');
});
t('二代健保：54C、5A 各自單次 ≥ 2 萬', (ok) => {
  ok(L.divNhiComp(25000, { '54C': 0.6, '5A': 0.4 }) === 0, '15000＋10000 都未達');
  ok(L.divNhiComp(50000, { '54C': 0.6, '5A': 0.4 }) === Math.round(30000 * 0.0211) + Math.round(20000 * 0.0211), '30000＋20000 都達');
  ok(L.divNhiComp(20000, { '54C': 1 }) === 422 && L.divNhiComp(19999, { '54C': 1 }) === 0, '門檻含 2 萬');
});
if (fail) { console.log(fail + ' 個案例失敗'); process.exit(1); } else console.log('ETF 收益分配組成：全部通過');
