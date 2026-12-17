const {chromium}=require('playwright');
const url=process.argv[2];
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:390,height:812}});
await p.goto(url);
await p.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
const r=await p.evaluate(async()=>{const x=await axe.run(document);return x.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({t:n.target,h:n.html.slice(0,170)}))}))});
console.log(JSON.stringify(r,null,2));await b.close();})();
