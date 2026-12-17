import { courseById } from '../data/courses';
import { calendar, reminderDate } from './reminders';
import { cityName, showDate, store, today, type Plan } from './plans';

export async function dashboard() {
  const plans = document.getElementById('plans')!;
  const notice = document.getElementById('notice')!;
  const template = document.querySelector<HTMLTemplateElement>('#entry')!;
  const live = () => new URLSearchParams(location.search).get('saved');

  async function render(message = '') {
    plans.replaceChildren();
    let records: Plan[];
    try { records = await store.list(); }
    catch { notice.textContent = 'Unable to read demo plans. Allow browser storage and refresh.'; return; }
    const saved = records.some(r => r.id === live());
    notice.textContent = (message || (saved ? 'Plan saved. ' : '')) + 'Saved to the preview database for this browser. Nothing is charged.';
    if (!records.length) { plans.textContent = 'No saved plans yet. Start with a course and your team details.'; return; }

    for (const plan of records) {
      const row = template.content.cloneNode(true) as DocumentFragment;
      const card = row.querySelector('article')!;
      const el = (selector: string) => card.querySelector<HTMLElement>('.' + selector) ?? (document.createElement('span') as HTMLElement);
      const course = plan.course === 'custom' ? null : courseById(plan.course)!;
      el('tag').textContent = plan.route === 'checkout' ? 'Demo purchase' : plan.route === 'quote' ? 'Quote request' : 'Invoice request';
      el('h2').textContent = course ? course.name : 'Custom team need';
      el('where').textContent = `${cityName(plan.city)} · ${plan.people} participant${plan.people === 1 ? '' : 's'} · ${plan.trainers} trainer${plan.trainers > 1 ? 's' : ''} · ${plan.dates.map(showDate).join(', ')} · ${plan.period} (ET)`;
      el('subtotal').textContent = course ? `List estimate: $${(course.rate * plan.people).toLocaleString('en-US')}` : 'Custom plan — written quote required';
      const leadEl = el('lead'); if (leadEl) leadEl.textContent = `${plan.org} · ${plan.contact} · ${plan.email}${plan.phone ? ' · ' + plan.phone : ''}`;

      const expiry = el('expires') as HTMLInputElement;
      const date = el('new-date') as HTMLInputElement;
      const min = new Date(today()); min.setUTCDate(min.getUTCDate() + 1);
      expiry.min = date.min = min.toISOString().slice(0, 10);
      date.value = plan.dates[0] ?? '';
      if (plan.expiry) {
        expiry.value = plan.expiry;
        const due = reminderDate(plan.expiry);
        const expired = plan.expiry <= today();
        el('due').textContent = expired ? 'Card expiration reached. Check your renewed card.' : `Reminder: ${showDate(due)} · Card expires ${showDate(plan.expiry)}`;
        const link = el('calendar') as HTMLAnchorElement;
        link.hidden = expired;
        if (!expired) link.href = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(calendar(plan.id, due, course?.name ?? 'renewal'));
        el('reminder').hidden = false;
        el('renewal').hidden = true;
      }

      async function perform(work: () => void | Promise<void>, message: string) {
        try { await work(); await render(message + ' '); notice.tabIndex = -1; notice.focus(); }
        catch { el('feedback').textContent = 'Could not update the plan. Check the connection and refresh.'; }
      }
      el('change').onclick = () => { el('reschedule').hidden = !el('reschedule').hidden; if (!el('reschedule').hidden) date.focus(); };
      el('reschedule').onsubmit = async (e) => { e.preventDefault(); await perform(async () => store.update(plan.id, { dates: [date.value] }), 'Preferred date updated.'); };
      el('remove').onclick = () => { el('confirm').hidden = false; el('no').focus(); };
      el('no').onclick = () => { el('confirm').hidden = true; el('remove').focus(); };
      el('yes').onclick = async () => { await perform(async () => store.remove(plan.id), 'Plan removed.'); }
      el('renewal').onsubmit = async (e) => { e.preventDefault(); await perform(async () => store.update(plan.id, { expiry: expiry.value }), 'Renewal reminder saved. Download it to add it to your calendar.'); };
      el('clear').onclick = async () => { await perform(async () => store.update(plan.id, { expiry: undefined }), 'Reminder cleared.'); }
      plans.append(row);
    }
  }
  void render();
  window.addEventListener('pageshow', (e) => { if (e.persisted) void render(); });
  window.addEventListener('storage', () => void render());
}
