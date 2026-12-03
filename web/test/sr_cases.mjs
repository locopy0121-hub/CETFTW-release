// 支撐壓力關卡一致性：與 App SupportResistanceTest 相同案例驗證網頁版 srLevels。
// 執行：node web/test/sr_cases.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(path.join(here, '..', 'app.js'), 'utf8');
const grab = (name) => { const i = src.indexOf('\nfunction ' + name + '('); if (i < 0) throw new Error('找不到 ' + name); const j = src.indexOf('\n}\n', i); return src.slice(i, j + 3); };
const def = src.slice(src.indexOf('\nconst SR_DEF'), src.indexOf('\n', src.indexOf('\nconst SR_DEF') + 1));
const L = new Function(def + grab('srLevels') + '\nreturn { srLevels };')();
let fail = 0;
const t = (name, fn) => { const bad = []; try { fn((c, msg) => { if (!c) bad.push(msg); }); } catch (e) { bad.push(e.message); } if (bad.length) { fail++; console.log('✗ ' + name + '：' + bad.join('；')); } else console.log('✓ ' + name); };
const vs = (r) => r.rows.map((x) => x.v).join(',');
const bar = (d, h, l, c) => ({ d, h, l, c });
const OFF = { cdp: false, key: false, ma: false, bb: false, hl: false };
const cdpBars = [bar('2026-12-02', 100.2, 96.75, 97.305), bar('2026-12-03', 99, 97, 98)];

t('CDP 五價（基準＝不含今日）', (ok) => { const r = L.srLevels(cdpBars, 98, '2026-12-03', null, { ...OFF, cdp: true });
  ok(vs(r) === '101.34,99.03,97.89,95.58,94.44', vs(r)); ok(r.base === '2026-12-02', r.base); ok(r.res.v === 99.03 && r.sup.v === 97.89, 'nearest'); ok(r.rows[0].side === 'R' && r.rows[4].side === 'S', 'side'); });
t('今日不在資料內時以最後一根為基準', (ok) => { const r = L.srLevels(cdpBars, 98, '2026-12-04', null, { ...OFF, cdp: true }); ok(r.base === '2026-12-03', r.base); ok(r.rows[2].v === 98, vs(r)); ok(r.rows[2].side === 'P', r.rows[2].side); });
t('只看現價 ±2%', (ok) => { const r = L.srLevels(cdpBars, 98, '2026-12-03', null, { ...OFF, cdp: true, win: 2 }); ok(vs(r) === '99.03,97.89', vs(r)); });
t('三關價可由外部指定', (ok) => { const r = L.srLevels(cdpBars, 2.5, '2026-12-03', null, { ...OFF, key: true, keyLv: [3, 2, 1] }); ok(vs(r) === '3,2,1', vs(r)); ok(r.rows[0].names[0] === '三關價-上關', r.rows[0].names[0]); });
const five = [10, 11, 12, 13, 14].map((c, i) => bar('d' + i, c + 1, c - 1, c));
t('均線與 N 日高低', (ok) => { const r = L.srLevels(five, 12, 'x', null, { ...OFF, ma: true, hl: true }); ok(vs(r) === '15,12,9', vs(r)); ok(r.res.v === 15 && r.sup.v === 9, 'nearest'); ok(r.rows[1].side === 'P', r.rows[1].side); });
t('同價合併與共振', (ok) => { const flat = [0, 1, 2, 3, 4].map((i) => bar('d' + i, 10, 10, 10)); const r = L.srLevels(flat, 12, 'x', null, { ...OFF, ma: true, hl: true });
  ok(r.rows.length === 1, vs(r)); ok(r.rows[0].names.join('／') === '5日均價／5日最高價／5日最低價', r.rows[0].names.join('／')); ok(r.rows[0].n === 2, r.rows[0].n); ok(r.sup.v === 10 && r.res === null, 'nearest'); });
t('布林通道 20 日 ±1σ／±2σ', (ok) => { const bs = Array.from({ length: 20 }, (_, i) => bar('d' + i, i + 1, i + 1, i + 1)); const r = L.srLevels(bs, 10, 'x', null, { ...OFF, bb: true });
  ok(vs(r) === '22.03,16.27,4.73,-1.03'.split(',').filter((x) => +x > 0).join(','), vs(r)); });
t('共振距離內不同指標群', (ok) => { const r = L.srLevels(cdpBars, 98, '2026-12-03', null, { ...OFF, cdp: true, key: true, keyLv: [99.1, 98.5, 94.4], near: 0.5 });
  const nh = r.rows.find((x) => x.v === 99.03); ok(nh.n === 2, nh.n); const c = r.rows.find((x) => x.v === 97.89); ok(c.n === 1, c.n); });
t('資料不足回 null', (ok) => { ok(L.srLevels([bar('a', 1, 1, 1)], 1, 'x') === null, 'one bar'); ok(L.srLevels(cdpBars, 0, 'x') === null, 'price 0'); });

if (fail) { console.log(`網頁版支撐壓力：${fail} 個案例失敗`); process.exit(1); }
console.log('網頁版支撐壓力：全部案例通過');
