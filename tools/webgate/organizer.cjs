const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const base = process.env.DEMO || 'http://127.0.0.1:4379';
(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext();
  try {
    const errors = [];
    const newPage = async () => {
      const p = await context.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
      p.on('pageerror', e => errors.push(e.message));
      p.on('request', r => { if (r.method() !== 'GET' && !r.url().includes('/api/')) errors.push(r.method()); });
      p.setDefaultTimeout(4000);
      return p;
    };
    const f = (p, id) => p.locator('#' + id);
    const lead = async (p, org = 'Example Company', name = 'Dana Coordinator') => {
      await f(p, 'org').fill(org); await f(p, 'contact').fill(name); await f(p, 'email').fill('dana@example.com');
    };

    // 1. Estimate, capacity guidance and validation
    let p = await newPage();
    await p.goto(base + '/book/');
    assert.equal(await f(p, 'people').inputValue(), '12');
    assert.equal(await f(p, 'total').textContent(), '$660');
    await f(p, 'trainers').selectOption('2');
    assert.match(await f(p, 'size-help').textContent(), /two trainers|Two trainers/i);
    await f(p, 'trainers').selectOption('1');
    await f(p, 'people').fill('25');
    assert.match(await f(p, 'size-help').textContent(), /more than 12/);
    await f(p, 'people').fill('0');
    await f(p, 'review').click();
    assert.ok(await f(p, 'people').evaluate(el => !el.validity.valid));
    await f(p, 'people').fill('12');
    await f(p, 'city').selectOption('mims');
    await f(p, 'date').fill('2000-01-01');
    await f(p, 'review').click();
    assert.ok(await f(p, 'date').evaluate(el => !el.validity.valid));
    await p.close();

    // 2. Review, save, dashboard, renewal calendar, reschedule
    p = await newPage();
    await p.goto(base + '/book/');
    await f(p, 'people').fill('12');
    await f(p, 'city').selectOption('mims');
    await f(p, 'date').fill('2038-01-22');
    lead(p);
    await f(p, 'review').click();
    assert.match(await f(p, 'summary').innerText(), /Mims/);
    assert.match(await f(p, 'summary').innerText(), /1 trainer/);
    assert.match(await f(p, 'receipt-mini').innerText(), /Dana Coordinator/);
    await f(p, 'finish').click();
    await p.waitForURL('**/dashboard/**');
    await p.reload();
    assert.match(await p.locator('main').innerText(), /Example Company/);
    assert.match(await p.locator('main').innerText(), /Dana Coordinator/);
    const link = p.getByRole('link', { name: 'Download renewal reminder' });
    assert.equal(await p.locator('#plans article .expires').count(), 1);
    await p.locator('#plans article .expires').first().fill('2040-03-15');
    await p.getByRole('button', { name: 'Set reminder' }).click();
    await p.reload();
    const download = p.waitForEvent('download');
    await link.click();
    const ics = require('node:fs').readFileSync(await (await download).path(), 'utf8');
    assert.ok(ics.includes('DTSTART;VALUE=DATE:20400214\r\n') && ics.includes('BEGIN:VALARM'));
    await p.getByRole('button', { name: 'Clear reminder' }).click();
    await p.getByText(/Reminder cleared/).waitFor();
    await p.waitForTimeout(400);
    await p.reload();
    await p.getByRole('button', { name: 'Set reminder' }).waitFor();
    assert.equal(await p.locator('#plans article .reminder').first().isHidden(), true);
    assert.equal(await p.locator('#plans article .renewal').first().isVisible(), true);
    await p.getByRole('button', { name: 'Change date' }).click();
    await p.locator('#plans article .reschedule input').first().fill('2038-01-25');
    await p.getByRole('button', { name: 'Save date' }).first().click();
    await p.reload();
    await p.getByText(/Jan 25, 2038/).waitFor();
    await p.close();

    // 3. Quote and invoice routes with a second trainer
    for (const [mode, expected] of [['quote', '$420'], ['invoice', '$420']]) {
      p = await newPage();
      await p.goto(base + '/book/?course=pediatric-cpr-aed&city=titusville&route=' + mode + '&trainers=2');
      assert.equal(await f(p, 'route').inputValue(), mode);
      assert.equal(await f(p, 'trainers').inputValue(), '2');
      assert.equal(await f(p, 'total').textContent(), expected);
      await f(p, 'date').fill('2038-04-09');
      await lead(p, 'Mims Childcare');
      await f(p, 'review').click();
      assert.match(await f(p, 'summary').innerText(), /2 trainers/);
      await f(p, 'finish').click();
      await p.waitForURL('**/dashboard/**');
      await p.getByText(new RegExp(mode + ' request', 'i')).first().waitFor();
      await p.close();
    }

    // 4. Custom team need requires a description
    p = await newPage();
    await p.goto(base + '/book/');
    await f(p, 'course').selectOption('custom');
    assert.equal(await f(p, 'total').textContent(), '—');
    assert.equal(await f(p, 'need-wrap').isVisible(), true);
    await f(p, 'city').selectOption('titusville');
    await f(p, 'date').fill('2038-05-09');
    await lead(p);
    await f(p, 'review').click();
    assert.match(await f(p, 'error').innerText(), /Describe what your team needs/);
    await f(p, 'need').fill('First aid for 18 staff plus pediatric CPR for 6');
    await f(p, 'review').click();
    assert.match(await f(p, 'summary').innerText(), /Custom team need/);
    await p.close();

    // 5. Removal cleanup
    p = await newPage();
    await p.goto(base + '/dashboard/');
    assert.equal(await p.locator('#plans article').count(), 3);
    for (let i = 0; i < 3; i++) {
      await p.getByRole('button', { name: 'Remove plan' }).first().click();
      await p.getByRole('button', { name: 'Confirm removal' }).click();
    }
    await p.reload();
    await p.getByText(/No saved plans/).waitFor();
    await p.close();

    assert.deepEqual(errors, []);
    console.log('PASS: estimate, 1/2 trainers, capacity guidance, validation, review, dashboard, ICS, reschedule, quote/invoice, custom need, removal');
  } finally { await browser.close() }
})().catch(err => { console.error(err); process.exitCode = 1; });
