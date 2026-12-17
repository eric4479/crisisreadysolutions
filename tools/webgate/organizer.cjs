const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const base = process.env.DEMO || 'http://127.0.0.1:4379';
(async()=>{
 const browser = await chromium.launch();
 try {
  const p = await browser.newPage({ viewport:{ width:390,height:844 }, reducedMotion:'reduce' });
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{ if(r.method()!=='GET')errors.push(r.method()) });
  p.setDefaultTimeout(4000);
  await p.goto(base+'/book/');
  assert.equal(await p.locator('#people').count(),1,'planner is available');
  const field=id=>p.locator('#'+id);
  assert.equal(await field('people').inputValue(),'12');
  assert.equal(await field('total').textContent(),'$660');
  await field('people').fill('0');
  await field('review').click();
  assert.ok(await field('people').evaluate(el=>!el.validity.valid));
  await field('people').fill('25');
  assert.match(await field('size-help').textContent(),/3 sessions/);
  await field('people').fill('12');
  await field('city').selectOption('mims');
  await field('date').fill('2000-01-01');
  await field('review').click();
  assert.ok(await field('date').evaluate(el=>!el.validity.valid));
  await field('date').fill('2038-01-22');
  await field('review').click();
  assert.match(await field('summary').innerText(),/Mims/);
  await field('back').click();
  assert.equal(await field('city').inputValue(),'mims');
  await field('review').click();
  await field('finish').click();
  await p.waitForURL('**/dashboard/**');
  await p.reload();
  await p.getByText('Demo purchase',{exact:true}).first().waitFor();
  assert.match(await p.locator('main').innerText(),/\$660/);
  const link=p.getByRole('link',{name:'Download renewal reminder'});
  assert.equal(await p.locator('.expires').count(),1,'expiry control');
  await p.locator('.expires').fill('2040-03-15');
  await p.getByRole('button',{name:'Set reminder'}).click();
  await p.reload();
  const downloading=p.waitForEvent('download');
  await link.click();
  const cal=require('node:fs').readFileSync(await (await downloading).path(),'utf8');
  assert.ok(cal.includes('DTSTART;VALUE=DATE:20400214\r\n'));
  assert.ok(cal.includes('TRIGGER:PT0S') && cal.includes('BEGIN:VALARM'));
  await p.getByRole('button',{name:'Clear reminder'}).click();
  assert.equal(await link.isVisible(),false);
  await p.getByRole('button',{name:'Change date'}).click();
  await p.locator('.new-date').fill('2038-01-25');
  await p.getByRole('button',{name:'Save date'}).click();
  await p.reload();
  await p.getByText(/Jan 25, 2038/).waitFor();
  for(const mode of ['quote','invoice']) {
    await p.goto(base+'/book/?course=pediatric-cpr-aed&city=titusville&route='+mode);
    assert.equal(await field('route').inputValue(),mode);
    assert.equal(await field('total').textContent(),'$420');
    await field('date').fill('2038-04-09');
    await field('review').click(); await field('finish').click();
    await p.waitForURL('**/dashboard/**');
    await p.getByText(new RegExp(mode+' request','i')).first().waitFor();
  }
  assert.equal(await p.locator('#plans article').count(),3);
  for(let i=0;i<3;i++){
    await p.getByRole('button',{name:'Remove plan'}).first().click();
    await p.getByRole('button',{name:'Confirm removal'}).click();
  }
  await p.reload();await p.getByText(/No saved plans/).waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS: calendar download, reminder opt-out, date edit, quote, invoice and removal');
  console.log('PASS: group estimate, date checks, review, simulated purchase and persisted dashboard');
 } finally {await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});