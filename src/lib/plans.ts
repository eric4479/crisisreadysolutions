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
// Demo storage. Contact details stay in this browser until the live form hands them to email/CRM.
const key = 'crs.demo.plans.v2';
export const store = {
  list(): Plan[] {
    const saved = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (!Array.isArray(saved) || !saved.every(valid)) throw new Error('Invalid local plans');
    return saved;
  },
  remove(id: string) {
    localStorage.setItem(key, JSON.stringify(this.list().filter(p => p.id !== id)));
  },
  update(id: string, change: Partial<Pick<Plan, 'dates' | 'expiry'>>) {
    const entries = this.list();
    const plan = entries.find(p => p.id === id);
    if (!plan) throw new Error('Record no longer exists');
    Object.assign(plan, change);
    if ('dates' in change) {
      if (!change.dates || change.dates.length < 1 || change.dates.some(d => !dayValid(d) || d <= today())) throw new Error('Invalid date');
    }
    if (!valid(plan)) throw new Error('Invalid plan');
    localStorage.setItem(key, JSON.stringify(entries));
  },
  save(plan: Plan) {
    if (!valid(plan) || plan.dates.some(d => d <= today())) throw new Error('Invalid plan');
    const entries = this.list().filter(p => p.id !== plan.id);
    localStorage.setItem(key, JSON.stringify([plan, ...entries]));
  }
};