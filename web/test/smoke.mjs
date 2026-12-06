// 網頁版冒煙測試（Playwright，webapp-testing）：逐頁開啟 /web?dev，截圖並收集 console 錯誤與未捕捉例外。
// 只由 .github/workflows/web-smoke.yml 手動觸發（不佔一般建置），結果在 Actions 產物 web-smoke。
// 用法：node web/test/smoke.mjs [網址]（預設發佈站 /web?dev）
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = process.argv[2] || 'https://claudeetf-line.locopy0121.workers.dev/web?dev';
const PAGES = ['', 'watch', 'hold', 'trades', 'div', 'analysis', 'dash', 'compare', 'screener', 'asearch', 'calendar', 'sim',
  'strategy', 'tools', 'alerts', 'market', 'news', 'cash', 'tax', 'member', 'settings', 's/2330', 's/AAPL'];
const SIZES = [['phone', 390, 844], ['desktop', 1366, 900]];
// 外部資料源被擋、未登入等屬預期，不算失敗
const IGNORE = /Failed to load resource|net::ERR_|status of 4\d\d|CORS|favicon|未登入|quota|429/i;

mkdirSync('smoke', { recursive: true });
const browser = await chromium.launch();
const report = [];
let bad = 0;
for (const [dev, w, h] of SIZES) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, locale: 'zh-TW', timezoneId: 'Asia/Taipei' });
  const page = await ctx.newPage();
  let errs = [];
  page.on('console', (m) => { if (m.type() === 'error' && !IGNORE.test(m.text())) errs.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => errs.push('例外：' + String(e && e.message || e).slice(0, 300)));
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(4000);
  for (const p of PAGES) {
    errs = [];
    await page.evaluate((h) => { location.hash = '#/' + h; }, p);
    await page.waitForTimeout(3500);
    const blank = await page.evaluate(() => { const v = document.querySelector('#view') || document.body; return (v.innerText || '').trim().length < 5; });
    const name = (dev + '_' + (p || 'home')).replace(/[^\w-]/g, '_');
    await page.screenshot({ path: 'smoke/' + name + '.png', fullPage: false });
    const ok = !errs.length && !blank;
    if (!ok) bad++;
    report.push({ dev, page: p || '總覽', ok, blank, errors: errs });
    console.log((ok ? '✓' : '✗') + ' ' + dev + ' #/' + p + (blank ? '（空白頁）' : '') + (errs.length ? '：' + errs[0] : ''));
  }
  await ctx.close();
}
await browser.close();
writeFileSync('smoke/report.json', JSON.stringify(report, null, 2));
console.log(`\n共 ${report.length} 頁次，異常 ${bad}`);
process.exit(bad ? 1 : 0);
