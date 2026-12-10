// 配息所得類別彙總一致性：與 App TaxIncomeTest 相同案例驗證網頁版 taxCompDef／taxCompNorm／taxIncome。
// 執行：node web/test/taxinc_cases.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(path.join(here, '..', 'app.js'), 'utf8');
const grab = (name) => { const i = src.indexOf('\nfunction ' + name + '('); if (i < 0) throw new Error('找不到 ' + name); const j = src.indexOf('\n}\n', i); return src.slice(i, j + 3); };
const ci = src.indexOf('\nconst TAXI'); const def = src.slice(ci, src.indexOf('\nfunction taxCompDef', ci));
const L = new Function(def + grab('taxCompDef') + grab('taxCompNorm') + grab('taxIncome') + '\nreturn { taxCompDef, taxCompNorm, taxIncome };')();
let fail = 0;
const t = (name, fn) => { const bad = []; try { fn((c, msg) => { if (!c) bad.push(msg); }); } catch (e) { bad.push(e.message); } if (bad.length) { fail++; console.log('✗ ' + name + '：' + bad.join('；')); } else console.log('✓ ' + name); };
const near = (a, b) => Math.abs(a - b) < 1e-6;
const J = (o) => JSON.stringify(o);

t('預設組成', (ok) => {
  ok(J(L.taxCompDef('TW_STOCK', 0.3)) === '{"54C":1}', 'stock'); ok(J(L.taxCompDef('TW_ETF_EQUITY', 0.3)) === '{"54C":0.3,"76W":0.7}', 'equity');
  ok(J(L.taxCompDef('TW_ETF_OPTION', 0)) === '{"OPT":1}', 'option'); ok(J(L.taxCompDef('TW_ETF_BOND', 0)) === '{"OS":1}', 'bond'); ok(near(L.taxCompDef('TW_ETF_OVERSEAS', 0.2)['54C'], 0.2), 'overseas');
});
t('正規化', (ok) => { const c = L.taxCompNorm({ '54C': 30, '76W': 50, EQ: 20, X: 99, '5A': -3 });
  ok(near(c['54C'], 0.3) && near(c['76W'], 0.5) && near(c.EQ, 0.2), J(c)); ok(!('5A' in c) && !('X' in c), 'keys'); ok(L.taxCompNorm({ '54C': 0 }) === null, 'null'); });
t('年度彙總', (ok) => {
  const r = L.taxIncome([{ s: '2330', gross: 10000, comp: { '54C': 1 } }, { s: '00919', gross: 40000, comp: { '54C': 0.3611, '76W': 0.6389 } }, { s: '00919', gross: 20000, comp: { '54C': 0.5, EQ: 0.5 } },
    { s: '00679B', gross: 300000, comp: { OS: 0.9, '5A': 0.1 } }, { s: '00940', gross: 5000, comp: { OPT: 1 } }], 250000);
  ok(near(r.total, 375000), 'total'); ok(near(r.div54c, 34444), 'div54c ' + r.div54c); ok(near(r.int5a, 30000), '5A'); ok(near(r.exempt, 40556), 'exempt ' + r.exempt);
  ok(near(r.overseas, 270000), 'os'); ok(near(r.nhiBase, 64444), 'nhi'); ok(near(r.savingUsed, 270000), 'used'); ok(near(r.interestTaxable, 10000), 'left'); ok(near(r.bySymbol['00919']['54C'], 24444), 'sym');
});
if (fail) { console.log(fail + ' 個案例失敗'); process.exit(1); } else console.log('配息所得類別：全部通過');
