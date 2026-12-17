import { brand } from '../data/site';
import { courseById } from '../data/courses';
import { locations } from '../data/locations';

export const regions = [...locations.map(({slug,name})=>({slug,name})),{slug:'other',name:'Other Central Florida location'}];
export const windows = ['Morning','Afternoon','Flexible'] as const;
export const routes = {
  checkout: {title:'Demo purchase', action:'Simulate purchase', note:'No card is required. This only simulates paying the list estimate. No charge, date hold or certificate will be issued.'},
  quote: {title:'Quote request', action:'Save demo quote request', note:'Save a request for a written group price. Nothing is sent to George.'},
  invoice: {title:'Invoice request', action:'Save demo invoice request', note:'Save a request for payment terms. No invoice will be issued or sent.'}
} as const;
export type Route = keyof typeof routes;
export type Plan = {id:string; course:string; city:string; date:string; period:string; people:number; route:Route; expiry?:string};
export const money = (dollars:number) => '$'+dollars.toLocaleString('en-US');
export const cityName = (slug:string)=>regions.find(r=>r.slug===slug)?.name;
export const today = () => new Intl.DateTimeFormat('sv-SE',{ timeZone:brand.zone }).format(new Date());
export const dayValid = (value:string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0,10)===value;
export const showDate = (iso:string)=>new Date(iso).toLocaleDateString('en-US',{dateStyle:'medium',timeZone:'UTC'});
export function valid(plan:Plan) {
  return !!plan && (plan.expiry===undefined || (typeof plan.expiry==='string' && dayValid(plan.expiry))) && typeof plan.id==='string' && /^[a-f0-9-]{36}$/.test(plan.id) && !!courseById(plan.course) && !!cityName(plan.city) &&
    typeof plan.date==='string' && dayValid(plan.date) && Number.isInteger(plan.people) && plan.people>0 && plan.people<=9999 &&
    windows.some(period=>period===plan.period) && typeof plan.route==='string' && Object.hasOwn(routes,plan.route);
}
// Device-only sandbox. Never collect contact details, participant names or card numbers.
const key = 'crs.demo.plans.v1';
export const store = {
  list():Plan[]{
    const saved = JSON.parse(localStorage.getItem(key)??'[]');
    if (!Array.isArray(saved) || !saved.every(valid)) throw new Error('Invalid local plans');
    return saved;
  },
  remove(id:string){
    localStorage.setItem(key,JSON.stringify(this.list().filter(p=>p.id!==id)));
  },
  update(id:string,change: Partial<Pick<Plan,'date'|'expiry'>>){
    const entries = this.list();
    const plan=entries.find(p=>p.id===id);
    if(!plan)throw new Error('Record no longer exists');
    Object.assign(plan,change);
    if(!valid(plan) || (change.date && change.date<=today()) || (change.expiry && change.expiry<=today())) throw new Error('Invalid date');
    localStorage.setItem(key,JSON.stringify(entries));
  },
  save(plan:Plan){
    if(!valid(plan) || plan.date<=today()) throw new Error('Invalid plan');
    const entries=this.list().filter(p=>p.id!==plan.id);
    localStorage.setItem(key,JSON.stringify([plan,...entries]));
  }
};
