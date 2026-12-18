const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  for (const path of ['/', '/schedule/', '/admin/']) {
    const page = await browser.newPage();
    await page.goto('http://127.0.0.1:4379' + path, { waitUntil: 'networkidle' });
    const m = await page.evaluate(() => {
      const res = performance.getEntriesByType('resource');
      const sum = (re) => res.filter((r) => re.test(r.name)).reduce((s, r) => s + (r.transferSize || 0), 0);
      return {
        totalKB: Math.round(sum(/./) / 1024),
        jsKB: Math.round(sum(/\.js($|\?)/) / 1024),
        cssKB: Math.round(sum(/\.css($|\?)/) / 1024),
        resources: res.length,
        lcp: Math.round(performance.getEntriesByType('largest-contentful-paint').pop()?.startTime || 0)
      };
    });
    console.log(path, JSON.stringify(m));
    await page.close();
  }
  await browser.close();
})();
