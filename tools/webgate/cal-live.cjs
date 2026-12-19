const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  const res = await p.goto('https://preview.crisisreadysolutions.com/schedule/', { waitUntil: 'networkidle' });
  await p.waitForSelector('.calendar .day', { timeout: 5000 });
  const days = await p.locator('.calendar .day:not(.empty)').count();
  const withClasses = await p.locator('.calendar .day.has-classes').count();
  await p.locator('.calendar .day.has-classes').first().click();
  const shown = await p.locator('#sessions article').count();
  const overflow = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  console.log(JSON.stringify({ status: res.status(), days, withClasses, shown, overflowPx: overflow, errors: errs }));
  await b.close();
})().catch((e) => { console.error('FAIL', e.message); process.exitCode = 1; });
