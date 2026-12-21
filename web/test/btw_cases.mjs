// 買賣雙塔一致性：與 App TowerBookTest 相同案例驗證網頁版 btw* 純函數。
// 執行：node web/test/btw_cases.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(path.join(here, '..', 'app.js'), 'utf8');
const grab = (name) => { const i = src.indexOf('\nfunction ' + name + '('); if (i < 0) throw new Error('找不到 ' + name); const j = src.indexOf('\n}\n', i); return src.slice(i, j + 3); };
const names = ['btwClean', 'btwBest', 'btwJump', 'btwFresh', 'btwMinutes', 'btwScale', 'btwPush', 'btwPress', 'btwPressLabel', 'btwTick', 'btwVwap', 'btwLevel', 'btwTend', 'btwSay', 'btwSettle'];
const L = new Function('const BTW = { tape: {} };\n' + names.map(grab).join('\n') + '\nreturn {BTW,' + names.join(',') + '};')();
let fail = 0;
const t = (name, got, want) => { const a = JSON.stringify(got), b = JSON.stringify(want); if (a !== b) { fail++; console.log('✗ ' + name + '：' + a + ' ≠ ' + b); } else console.log('✓ ' + name); };
const tk = (tm, p, l, s) => ({ t: tm, p, l, s });

t('五檔整理', L.btwClean([0, 100, 99.5, NaN], [5, 3, 0, 2]), [[0, 5], [100, 3]]);
t('最多五檔', L.btwClean([8, 7, 6, 5, 4, 3, 2, 1], Array(8).fill(1)).length, 5);
t('最佳一檔略過市價', L.btwBest([[0, 5], [100, 3]]), 100);
t('賣一吃光', L.btwJump(99.5, 100, 100, 100.5, 100), 1);
t('賣方抽單', L.btwJump(99.5, 100, 99.5, 100.5, 99.5), 0);
t('買一吃光', L.btwJump(99.5, 100, 99, 99.5, 99.5), -1);
t('買方抽單', L.btwJump(99.5, 100, 99, 100, 100), 0);
t('鎖漲停', L.btwJump(109.5, 110, 110, null, 110), 1);
t('五檔清空', L.btwJump(99.5, 100, null, null, 100), 0);
t('第一次收到', L.btwJump(null, null, 99.5, 100, 100), 0);
t('沒有變化', L.btwJump(99.5, 100, 99.5, 100, 100), 0);
const a = tk(1, 100, 1, 1), b = tk(2, 100, 2, -1), c = tk(3, 100, 3, 1);
t('新成交由舊到新', L.btwFresh([c, b, a], a), [b, c]);
t('沒有新成交', L.btwFresh([c, b, a], c), []);
t('找不到上次那筆', L.btwFresh([c, b], a), []);
t('尚無基準', L.btwFresh([c], null), []);
const m = L.btwMinutes([tk(60000, 1, 5, 1), tk(61000, 1, 2, -1), tk(180000, 1, 4, 0), tk(0, 1, 9, 1)], 3);
t('每分鐘量', m, [{ t: 60000, o: 5, i: 2, x: 0 }, { t: 120000, o: 0, i: 0, x: 0 }, { t: 180000, o: 0, i: 0, x: 4 }]);
t('共用比例', L.btwScale([[100, 100], [99, 100]], [[101, 50]], 100), 0.5);
t('沒有掛單比例', L.btwScale([], [], 100), 0);
const T0 = Date.UTC(2026, 11, 21, 2, 0);
[[0, 100, 5], [0, 100, 5], [1000, 99.5, 3], [500, 100, 9]].forEach(([d, p, l]) => L.btwPush('X', { t: T0 + d, p, l, b: 99.5, a: 100 }));
t('逐筆去重、判內外盤、舊時間略過', L.BTW.tape.X, [tk(T0 + 1000, 99.5, 3, -1), tk(T0, 100, 5, 1)]);
L.btwPush('X', { t: T0 + 864e5, p: 101, l: 1, b: 0, a: 0 });
t('跨日清空', L.BTW.tape.X, [tk(T0 + 864e5, 101, 1, 0)]);

t('壓力', L.btwPress([[10, 40]], [[10.5, 60]]), 0.4);
t('壓力無掛單', L.btwPress([], []), null);
t('壓力標籤', [L.btwPressLabel(0.55), L.btwPressLabel(0.45), L.btwPressLabel(0.5)], [1, -1, 0]);
t('一檔價差', Math.round(L.btwTick([[6.41, 1], [6.40, 1]], [[6.42, 1]], 6.42) * 1e6) / 1e6, 0.01);
t('一檔價差備援', L.btwTick([], [], 100), 0.1);
t('均價', L.btwVwap([tk(1, 10, 1, 1), tk(2, 11, 1, -1)]), 10.5);
const N = 1000000, TK = Array.from({ length: 6 }, (_, i) => tk(N - i * 1000, 100, 10, i < 4 ? 1 : -1));
const t1 = L.btwTend(TK, N, [[99.5, 100]], [[100, 100]], [[N - 1, 1], [N - 2, 1], [N - 3, 1]], 100, 99, 0.5, false);
t('力道分數', [t1.score, t1.level, t1.f.map((x) => x.k).join()], [49, 2, 'flow,book,jump,vwap']);
t('力道解讀', L.btwSay(t1), '買方主動進攻，下方掛單也支撐得住');
t('成交不足', L.btwTend(TK.slice(0, 4), N, [], [], [], 100, null, 0.5, false), null);
t('超過 5 分鐘', L.btwTend(TK.map((x) => ({ ...x, t: N - 400000 })), N, [], [], [], 100, null, 0.5, false), null);
const t2 = L.btwTend(TK, N, [[99.5, 10]], [[100, 90]], [], 100, null, 0.5, true);
t('ETF 力道', [t2.score, t2.level, t2.f.length, L.btwSay(t2)], [16, 1, 3, '買方主動進攻，正在消化上方較重的賣壓']);
t('等級門檻', [L.btwLevel(-40), L.btwLevel(-39), L.btwLevel(-14), L.btwLevel(15)], [-2, -1, 0, 1]);
t('命中判定', [L.btwSettle({ d: 1, px: 100 }, 100.5), L.btwSettle({ d: 1, px: 100 }, 99.5), L.btwSettle({ d: -1, px: 100 }, 99.5), L.btwSettle({ d: 1, px: 100 }, 100)], [true, false, true, null]);

if (fail) { console.log(`網頁版買賣雙塔：${fail} 個案例失敗`); process.exit(1); }
console.log('網頁版買賣雙塔：全部案例通過');
