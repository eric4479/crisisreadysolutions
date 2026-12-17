const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();
const mk=async()=>{const p=await b.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});p.setDefaultTimeout(4000);return p;};
const f=(p,id)=>p.locator('#'+id);
const lead=(p)=>{f(p,'org').fill('Example Company');f(p,'contact').fill('Dana Coordinator');f(p,'email').fill('dana@example.com');};
// page 1 like section 1
let p=await mk(); await p.goto('http://127.0.0.1:4379/book/');
await f(p,'trainers').selectOption('2'); await f(p,'people').fill('20'); await f(p,'trainers').selectOption('1'); await f(p,'people').fill('25'); await f(p,'people').fill('0'); await f(p,'review').click(); await f(p,'people').fill('12'); await f(p,'city').selectOption('mims'); await f(p,'date').fill('2000-01-01'); await f(p,'review').click(); await p.close();
// page 2 like section 2
p=await mk(); await p.goto('http://127.0.0.1:4379/book/');
await f(p,'people').fill('12'); await f(p,'city').selectOption('mims'); await f(p,'date').fill('2038-01-22'); lead(p);
console.log('valid:',await p.evaluate(()=>document.getElementById('planner').checkValidity()));
console.log(await p.evaluate(()=>[...document.getElementById('planner').elements].map(e=>[e.id,e.willValidate,e.validity.valid]).filter(x=>!x[2])));
await f(p,'review').click();
console.log('hidden:',JSON.stringify(await f(p,'confirmation').getAttribute('hidden')),'summary:',JSON.stringify(await f(p,'summary').innerText()));
await b.close()})();
