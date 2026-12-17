import { readFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
const page = (path='') => readFileSync(`dist/${path}index.html`,'utf8');
const graph = html => JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])['@graph'];

test('preview names the group recommendation and exposes matching FAQs without real checkout', () => {
  const home = page();
  assert.match(home, /around 12/i);
  assert.match(home, /noindex/);
  assert.match(home, /href="\/book\//);
  const entities = graph(home);
  assert.ok(entities.find(n=>n['@type']==='LocalBusiness').areaServed.includes('Central Florida'));
  const faqs = entities.find(n=>n['@type']==='FAQPage').mainEntity;
  assert.ok(faqs.length >= 4);
  for (const faq of faqs) for (const text of [faq.name,faq.acceptedAnswer.text]) assert.ok(home.replaceAll('&amp;', '&').includes(text), text);
});
test('course details use the six published rates and link to a preselected plan',()=>{
  const rates={'first-aid-cpr-aed':55,'cpr-aed':45,'cpr-aed-all-ages':45,'pediatric-cpr-aed':35,'pediatric-first-aid':30,bls:60};
  for (const [id,rate] of Object.entries(rates)) {
    assert.ok(existsSync(`dist/services/${id}/index.html`),id+' page');
    const html=page(`services/${id}/`);
    const course=graph(html).find(item=>item['@type']==='Course');
    assert.ok(html.includes(course.name.replaceAll('&','&amp;')) && html.includes('$'+rate) && html.includes('/book/?course='+id));
    assert.ok(page('services/').includes('/services/'+id+'/'));
  }
});
test('one business, linked service areas, original URL redirects and accurate credential language',()=>{
  for (const city of ['mims','titusville','orlando','cocoa','palm-bay','cape-canaveral','rockledge','melbourne']){
    const html=page(`locations/${city}/`);
    assert.ok(graph(html).some(n=>n['@type']==='Service'),city);
    assert.ok(html.includes('/book/?city='+city));
  }
  for(const name of ['terms','privacy','contact','about','services','why-aha','glossary']){
    assert.ok(readFileSync('dist/_redirects','utf8').includes(`/${name}.html /${name}/ 301`));
    assert.ok(graph(page(name+'/')).some(n=>n['@type']==='BreadcrumbList'));
  }
  assert.ok(page('glossary/').includes('Health &amp; Safety Institute'));
  assert.ok(!page('why-aha/').includes('30-40%'));
});
test('sitemap lists public pages, but never private demo tools',()=>{
  const xml = readFileSync('dist/sitemap-0.xml','utf8');
  assert.ok(!xml.includes('/dashboard/') && !xml.includes('/book/'));
  assert.ok(xml.includes('/services/cpr-aed/') && xml.includes('/locations/mims/'));
});
test('legacy redirect stubs', () => {
  for (const [file,target] of Object.entries({'services.html':'/services/','why-aha.html':'/why-aha/','glossary.html':'/glossary/','privacy.html':'/privacy/','terms.html':'/terms/'})) {
    const stub = readFileSync('dist/'+file,'utf8');
    assert.ok(stub.includes(`url=${target}`) && stub.includes('noindex'), file);
  }
});