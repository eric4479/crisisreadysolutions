import {brand} from '../data/site';
import {courseById} from '../data/courses';
import {money,routes,store,cityName,showDate,today,type Plan,type Route} from './plans';
export function setupPlanner(){
  const $ = (id:string) => document.getElementById(id)!;
  const field = (id:string) => $(id) as HTMLInputElement | HTMLSelectElement;
  const details = $('planner') as HTMLFormElement;
  const params = new URLSearchParams(location.search);
  for(const key of ['city','course','route']) {
    const el=field(key) as HTMLSelectElement;
    if(Array.from(el.options).some(o=>o.value===params.get(key))) el.value=params.get(key)!;
  }
  const date = field('date') as HTMLInputElement;
  const tomorrow=new Date(today()); tomorrow.setUTCDate(tomorrow.getUTCDate()+1);
  date.min=tomorrow.toISOString().slice(0,10); date.max='9999-12-31';
  const count=field('people') as HTMLInputElement;
  const refresh=()=>{
    const course=courseById(field('course').value)!;
    const n=count.valueAsNumber;
    $('selection').textContent=course.name;
    $('duration').textContent=course.time+' per session · On site';
    $('formula').textContent=count.validity.valid ? `${n} × ${money(course.rate)}`:'List rate';
    $('total').textContent=count.validity.valid ? money(n*course.rate):'—';
    $('size-help').textContent=!count.validity.valid ? 'Enter a whole number from 1 to 9,999.' : n>brand.people ?
      `Consider ${Math.ceil(n/brand.people)} sessions of around ${brand.people} or fewer. George can confirm the split.` :
      `Around ${brand.people} is ideal for hands-on coaching. Individuals and smaller groups are welcome to ask.`;
  };
  const id=crypto.randomUUID();
  let plan: Plan | undefined;
  function step(review:boolean){
    $('stage').textContent=review?'Step 2 of 2 · Review':'Step 1 of 2 · Class details';
    $('title').textContent=review?(plan?.route==='checkout'?'Demo checkout':'Review request'):'Plan a class';
    details.hidden=review;
    $('confirmation').hidden=!review;
    $('title').focus();
  }
  details.oninput=refresh;
  details.onsubmit=e=>{
    e.preventDefault();
    if(date.value<=today()){ $('error').textContent='Please choose a future date.';return; }
    $('error').textContent='';
    plan={ id, course:field('course').value,people:count.valueAsNumber,city:field('city').value,
      date:date.value,period:field('period').value,route:field('route').value as Route };
    const mode=routes[plan.route];
    $('summary').textContent=`${courseById(plan.course)!.name} · ${plan.people} participant${plan.people===1?'':'s'} · ${cityName(plan.city)} · ${showDate(plan.date)} · ${plan.period} (ET). Date not reserved.`;
    $('finish').textContent=mode.action;
    $('explain').textContent=mode.note;
    step(true);
  };
  $('back').onclick=()=>step(false);
  $('finish').onclick=()=>{
    if(!plan)return;
    try { store.save(plan); location.assign('/dashboard/?saved='+plan.id); }
    catch { $('error').textContent='Nothing was saved. Check your date and enable browser storage, or contact George directly.'; }
  };
  details.hidden=false;refresh();
}
