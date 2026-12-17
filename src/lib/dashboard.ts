import {today,store,cityName,showDate,routes,money} from './plans';
import {courseById} from '../data/courses';
import {calendar,reminderDate} from './reminders';
export function dashboard(){
  const plans=document.getElementById('plans')!;
  const notice=document.getElementById('notice')!;
  const template=document.querySelector<HTMLTemplateElement>('#entry')!;
  function render(message=''){
  plans.replaceChildren();
  try {
    const records=store.list();
    if(!records.length)plans.textContent='No saved plans yet. Start with a course and your group size.';
    const saved = records.some(r=>r.id===new URLSearchParams(location.search).get('saved'));
    notice.textContent=(message || (saved?'Plan saved. ':''))+'Demo records only. No dates reserved, money collected or messages sent.';
    for(const plan of records){
      const row=template.content.cloneNode(true) as DocumentFragment;
      const course=courseById(plan.course)!;
      row.querySelector('.tag')!.textContent=routes[plan.route].title;
      row.querySelector('h2')!.textContent=course.name;
      row.querySelector('.where')!.textContent=`${cityName(plan.city)} · ${plan.people} participant${plan.people===1?'':'s'} · Requested ${showDate(plan.date)} · ${plan.period} (ET)`;
      row.querySelector('.subtotal')!.textContent=`List estimate: ${money(course.rate*plan.people)}`;
      const card = row.querySelector('article')!;
      const el = (selector:string)=>card.querySelector<HTMLElement>('.'+selector)!;
      const expiry=el('expires') as HTMLInputElement;
      const date=el('new-date') as HTMLInputElement;
      const min=new Date(today()); min.setUTCDate(min.getUTCDate()+1);
      expiry.min=date.min=min.toISOString().slice(0,10);
      date.value=plan.date;
      if(plan.expiry){
        expiry.value=plan.expiry;
        const due=reminderDate(plan.expiry);
        const expired=plan.expiry<=today();
        el('due').textContent=expired?'Card expiration reached. Check your renewed card.':`Reminder: ${showDate(due)} · Card expires ${showDate(plan.expiry)}`;
        const link=el('calendar') as HTMLAnchorElement;
        link.hidden=expired;
        if(!expired) link.href='data:text/calendar;charset=utf-8,'+encodeURIComponent(calendar(plan.id,due,course.name));
        el('reminder').hidden=false;
        el('renewal').hidden=true;
      }
      function perform(work:()=>void,message:string){
        try { work();render(message+' ');notice.tabIndex=-1;notice.focus(); }
        catch { el('feedback').textContent='Could not update the plan. Check the date, allow storage and refresh.'; }
      }
      el('change').onclick=()=>{el('reschedule').hidden=!el('reschedule').hidden;if(!el('reschedule').hidden)date.focus()};
      el('reschedule').onsubmit=e=>{e.preventDefault();perform(()=>store.update(plan.id,{date:date.value}),'Preferred date updated.')};
      el('remove').onclick=()=>{el('confirm').hidden=false;el('no').focus()};
      el('no').onclick=()=>{el('confirm').hidden=true;el('remove').focus()};
      el('yes').onclick=()=>perform(()=>store.remove(plan.id),'Plan removed.');
      el('renewal').onsubmit=e=>{e.preventDefault();perform(()=>store.update(plan.id,{expiry:expiry.value}),'Renewal reminder saved. Download it to add it to your calendar.')};
      el('clear').onclick=()=>perform(()=>store.update(plan.id,{expiry:undefined}),'Local reminder cleared.');
      plans.append(row);
    }
  } catch { notice.textContent='Unable to read demo plans. Make sure your browser allows local storage.'; }
  }
  render();
  window.addEventListener('pageshow',e=>{if(e.persisted)render()});
  window.addEventListener('storage',()=>render());
}
