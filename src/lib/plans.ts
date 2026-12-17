import { brand } from '../data/site';
import { courseById } from '../data/courses';
import { locations } from '../data/locations';

export const regions = [...locations.map(({slug,name})=>({slug,name})),{slug:'other',name:'Other Central Florida location'}];
export const windows = ['Morning','Afternoon','Flexible'] as const;
export const trainers = [1,2] as const;
export type Trainers = (typeof trainers)[number];
/** One trainer runs hands-on stations for about 12 participants. */
export const CAPACITY_PER_TRAINER = 12;
export const capacityFor = (t: Trainers) => CAPACITY_PER_TRAINER * t;
export const routes = {
  checkout: {title:'Demo purchase', action:'Simulate purchase', note:'No card is required. This only simulates paying the list estimate. No charge, date hold or certificate will be issued.'},
  quote: {title:'Quote request', action:'Save demo quote request', note:'Save a request for a written group price. Nothing is sent to George.'},
  invoice: {title:'Invoice request', action:'Save demo invoice request', note:'Save a request for payment terms. No invoice will be issued or sent.'}
} as const;
export type Route = keyof typeof routes;
export type Plan = {
  id: string; course: string; city: string; dates: string[]; period: string;
  people: number; trainers: Trainers; route: Route;
  org: string; contact: string; email: string; phone?: string; need?: string; cohort?: boolean;
  expiry?: string;
};
export const money = (dollars:number) => '$'+dollars.toLocaleString('en-US');
export const cityName = (slug:string)=>regions.find(r=>r.slug===slug)?.name;
export const today = () => new Intl.DateTimeFormat('sv-SE',{ timeZone:brand.zone }).format(new Date());
export const dayValid = (value:string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0,10)===value;
export const showDate = (iso:string)=>new Date(iso).toLocaleDateString('en-US',{dateStyle:'medium',timeZone:'UTC'});
export const isValidEmail = (value:string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
export function leadProblem(p: Plan): string | null {
  if (!p.org.trim()) return 'Enter the organization name for this request.';
  if (!p.contact.trim()) return 'Enter the name of the person who will coordinate the training.';
  if (!isValidEmail(p.email)) return 'Enter a valid email address for the group organizer.';
  if (!p.dates.length) return 'Choose at least one preferred date.';
  if (p.dates.some(d => !dayValid(d) || d <= today())) return 'All preferred dates must be in the future.';
  if (p.course === 'custom' && !(p.need ?? '').trim()) return 'Describe what your team needs before you can request a custom plan.';
  if (p.cohort && p.people < 1) return 'Add at least one participant to help fill a class.';
  return null;
}
export function valid(plan:Plan) {
  if (!plan) return false;
  if (!(plan.expiry === undefined || (typeof plan.expiry === 'string' && dayValid(plan.expiry)))) return false;
  if (!/^[a-f0-9-]{36}$/.test(plan.id)) return false;
  if (plan.course !== 'custom' && !courseById(plan.course)) return false;
  if (!cityName(plan.city)) return false;
  if (!Array.isArray(plan.dates) || plan.dates.length < 1 || plan.dates.length > 3) return false;
  if (plan.dates.some(d => !dayValid(d) || d <= today())) return false;
  if (!Number.isInteger(plan.people) || plan.people < 1 || plan.people > 9999) return false;
  if (!trainers.includes(plan.trainers)) return false;
  if (!windows.some((w) => w === plan.period)) return false;
  if (typeof plan.route !== 'string' || !Object.hasOwn(routes, plan.route)) return false;
  return leadProblem(plan) === null;
}
// Server-side persistence, keyed by a per-browser device id. The preview keeps
// plans in SQLite so a saved class survives a reload; localStorage is only a
// fallback when the API is unreachable (e.g. a static host without the server).
const key = 'crs.demo.plans.v2';
const device = (() => {
  try {
    let saved = localStorage.getItem('crs.device');
    if (!saved) { saved = crypto.randomUUID(); localStorage.setItem('crs.device', saved); }
    return saved;
  } catch { return `anon-${Math.random().toString(36).slice(2)}`; }
})();

function readLocal(): Plan[] {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(saved) ? saved.filter(valid) : [];
  } catch { return []; }
}

let cache: Plan[] | null = null;
let hydrated: Promise<void> | null = null;

export function ready(): Promise<void> {
  if (!hydrated) hydrated = (async () => {
    try {
      const res = await fetch(`/api/plans?device=${encodeURIComponent(device)}`, { headers: { accept: 'application/json' } });
      if (res.ok) {
        const data = (await res.json()) as { plans?: Plan[] };
        cache = Array.isArray(data.plans) ? data.plans.filter(valid) : readLocal();
        return;
      }
    } catch { /* fall through to local copy */ }
    cache = readLocal();
  })();
  return hydrated;
}

async function post(plan: Plan): Promise<void> {
  const res = await fetch('/api/plans', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ device, plan })
  });
  if (!res.ok) throw new Error('Could not save to the server');
}

async function del(id: string): Promise<void> {
  const res = await fetch(`/api/plans/${encodeURIComponent(id)}?device=${encodeURIComponent(device)}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Could not remove the plan');
}

export const store = {
  async list(): Promise<Plan[]> {
    await ready();
    return cache ?? [];
  },
  async save(plan: Plan): Promise<void> {
    if (!valid(plan) || plan.dates.some(d => d <= today())) throw new Error('Invalid plan');
    cache = [plan, ...(cache ?? []).filter(p => p.id !== plan.id)];
    await post(plan);
  },
  async update(id: string, change: Partial<Pick<Plan, 'dates' | 'expiry'>>): Promise<void> {
    const entries = [...(cache ?? [])];
    const plan = entries.find(p => p.id === id);
    if (!plan) throw new Error('Record no longer exists');
    Object.assign(plan, change);
    if ('dates' in change) {
      if (!change.dates || change.dates.length < 1 || change.dates.some(d => !dayValid(d) || d <= today())) throw new Error('Invalid date');
    }
    if (!valid(plan)) throw new Error('Invalid plan');
    cache = entries;
    await post(plan);
  },
  async remove(id: string): Promise<void> {
    cache = (cache ?? []).filter(p => p.id !== id);
    await del(id);
  }
};