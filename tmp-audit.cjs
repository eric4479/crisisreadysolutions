const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:390,height:844}});
await p.goto('http://127.0.0.1:4379/terms/');await p.addScriptTag({path:'dist/axe.js'});
const r=await p.evaluate(async()=>{const x=await axe.run(document);return x.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({t:n.target,h:n.html.slice(0,170)}))}))});
console.log(JSON.stringify(r,null,1));await b.close()})();
