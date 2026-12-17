import { brand } from '../data/site';
import { courseById } from '../data/courses';
import { capacityFor, cityName, isValidEmail, money, leadProblem, routes, showDate, store, today, windows, type Plan, type Route } from './plans';
export function setupPlanner() {
  const $ = (id: string) => document.getElementById(id)!;
  const field = (id: string) => $(id) as HTMLInputElement | HTMLSelectElement;
  const details = $('planner') as HTMLFormElement;
  const params = new URLSearchParams(location.search);
  const setSelect = (id: string, value: string | null) => {
    const el = field(id) as HTMLSelectElement;
    if (value && [...el.options].some(o => o.value === value)) el.value = value;
  };
  setSelect('city', params.get('city'));
  setSelect('course', params.get('course'));
  setSelect('route', params.get('route'));
  setSelect('trainers', params.get('trainers'));
  const date = $('date') as HTMLInputElement;
  const date2 = $('date2') as HTMLInputElement;
  const date3 = $('date3') as HTMLInputElement;
  const tomorrow = new Date(today()); tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  for (const input of [date, date2, date3]) { input.min = tomorrow.toISOString().slice(0, 10); input.max = '9999-12-31'; }
  if (params.get('date')) date.value = params.get('date')!;
  const count = $('people') as HTMLInputElement;
  const trainersEl = $('trainers') as HTMLSelectElement;
  const needWrap = $('need-wrap') as HTMLElement;
  const need = $('need') as HTMLTextAreaElement;
  const cohortEl = $('cohort') as HTMLSelectElement;
  const cohortHelp = $('cohort-help') as HTMLElement;

  const dateInputs: HTMLInputElement[] = [date, date2, date3];
  const dates = () => dateInputs.map(i => i.value).filter(v => v && v > today());

  function refresh() {
    const course = field('course').value === 'custom' ? null : courseById(field('course').value);
    const people = count.valueAsNumber;
    const trainerCount = Number(trainersEl.value) as 1 | 2;
    const capacity = capacityFor(trainerCount);
    if (course) {
      $('selection').textContent = course.name;
      $('duration').textContent = `${course.time} · On site · ${trainerCount} trainer${trainerCount > 1 ? 's' : ''}`;
      if (Number.isInteger(people) && people > 0) {
        $('formula').textContent = `${people} × ${money(course.rate)}`;
        $('total').textContent = money(people * course.rate);
      } else { $('formula').textContent = 'List rate'; $('total').textContent = '—'; }
    } else {
      $('selection').textContent = 'Custom team need';
      $('duration').textContent = 'Requires a written plan';
      $('formula').textContent = 'No list rate';
      $('total').textContent = '—';
    }
    needWrap.hidden = field('course').value !== 'custom';
    const joining = cohortEl.value === 'cohort';
    cohortHelp.textContent = joining ? 'You are helping fill an open class. It needs a minimum of 8 confirmed to run; up to 24 with two trainers.' : 'You are booking a group. One trainer covers about 12; two trainers can cover about 24.';
    if (joining) {
      const left = Math.max(0, 12 - people);
      $('size-help').textContent = `No minimum. You are booking ${people} seat${people === 1 ? '' : 's'} of about 12.`;
      $('fill-progress').textContent = left ? `Invite ${left} more to fill this session to about 12.` : 'This session is full for one trainer. Add a second trainer or choose another date.';
      $('copy-invite').hidden = false;
    } else {
      $('fill-progress').textContent = '';
      $('copy-invite').hidden = true;
    }
    let hint: string;
    if (field('course').value === 'custom') hint = 'Describe what your team needs. George turns it into a written plan.';
    else if (!Number.isInteger(people) || people < 1) hint = 'Enter a whole number from 1 to 9,999.';
    else if (people > capacity) hint = `${people} participants is more than ${capacity} with ${trainerCount} trainer${trainerCount > 1 ? 's' : ''}. Add a trainer or plan separate sessions.`;
    else if (people > 12) hint = `${trainerCount > 1 ? 'Two trainers keep about 12 participants each' : 'One trainer covers up to 12'}, so ${people} participants fit within your trainer count.`;
    else hint = 'Around 12 participants is ideal for hands-on coaching, with one or two trainers traveling. Ask about smaller groups.';
    $('size-help').textContent = hint;
  }

  let plan: Plan | undefined;

  function step(review: boolean) {
    $('stage').textContent = review ? 'Step 2 of 2 · Review' : 'Step 1 of 2 · Class details';
    $('title').textContent = review ? (plan!.route === 'checkout' ? 'Demo checkout' : 'Review request') : 'Plan a class';
    details.hidden = review;
    $('confirmation').hidden = !review;
    $('title').focus();
  }

  $('copy-invite').onclick = async () => {
    const people = count.valueAsNumber;
    const left = Math.max(0, 12 - people);
    const url = `${location.origin}/book/?course=${field('course').value}&city=${field('city').value}&people=${people}&join=1`;
    const text = left
      ? `Hi — I'm booking a CPR/First Aid class on ${showDate(date.value)} at ${cityName(field('city').value)}. ${people} seat${people === 1 ? '' : 's'} filled, need ${left} more to reach about 12. Join here: ${url}`
      : `Hi — I've booked a CPR/First Aid class on ${showDate(date.value)} at ${cityName(field('city').value)} for about 12. Join here: ${url}`;
    try { await navigator.clipboard.writeText(text); $('copy-invite').textContent = 'Invite link copied'; }
    catch { $('copy-invite').textContent = 'Copy this link: ' + url; }
    setTimeout(() => { $('copy-invite').textContent = 'Copy invite link'; }, 4000);
  };
  details.addEventListener('input', refresh);
  field('course').addEventListener('change', refresh);
  details.addEventListener('submit', (event) => {
    event.preventDefault();
    const text = (id: string) => ($(id) as HTMLInputElement).value;
    const lead = {
      org: text('org'), contact: text('contact'), email: text('email'),
      phone: text('phone').trim(), need: text('need').trim()
    };
    const draft: Plan = {
      id: crypto.randomUUID(), course: field('course').value, city: field('city').value,
      dates: dates(), period: text('period') as typeof windows[number],
      people: count.valueAsNumber, trainers: Number(trainersEl.value) as 1 | 2, cohort: cohortEl.value === 'cohort',
      route: field('route').value as Route, ...lead
    };
    const problem = leadProblem(draft);
    if (problem) { $('error').textContent = problem; return; }
    $('error').textContent = '';
    plan = draft;
    const mode = routes[plan.route];
    const dateList = plan.dates.map(showDate).join(', ');
    $('summary').textContent = `${plan.course === 'custom' ? 'Custom team need' : courseById(plan.course)!.name} · ${plan.people} participant${plan.people === 1 ? '' : 's'} · ${plan.trainers} trainer${plan.trainers > 1 ? 's' : ''} · ${cityName(plan.city)} · ${plan.period} (ET) · ${dateList} · ${lead.org}. Not reserved.`;
    $('receipt-mini').innerHTML = `<p>${lead.contact} · ${lead.email}${lead.phone ? ' · ' + lead.phone : ''}</p>`;
    $('finish').textContent = mode.action;
    $('explain').textContent = mode.note;
    step(true);
  });
  $('back').onclick = () => step(false);
  $('finish').onclick = async () => {
    if (!plan) return;
    try { await store.save(plan); location.assign('/dashboard/?saved=' + plan.id); }
    catch { $('error').textContent = 'Nothing was saved. Check your connection, or contact George directly.'; }
  };
  details.hidden = false;
  refresh();
}
