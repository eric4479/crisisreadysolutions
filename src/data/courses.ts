// Rates are list estimates, not payable amounts. Source: services.html on main b9a3821.
export type Course = {id:string; name:string; rate:number; time:string; description:string; practice:string; check:string};
export const courses:Course[] = [
  {id:'first-aid-cpr-aed',name:'HSI Adult First Aid/CPR w/AED',rate:55,time:'4–6 hours',
    description:'First aid plus adult CPR and AED skills in one class, for workplace teams that need both.',
    practice:'Work through injuries such as bleeding, burns and fractures, then practise adult compressions, AED use and coordinated team response.',
    check:'This course covers adult CPR. If your team also works with children or infants, compare HSI CPR/AED All Ages.'},
  {id:'cpr-aed',name:'HSI Adult CPR/AED',rate:45,time:'2–3 hours',
    description:'CPR and AED skills for adults, for staff and volunteers who may need to respond to a cardiac emergency.',
    practice:'Rehearse recognising a possible cardiac arrest, calling for help, compressions on a manikin and using a training AED as a team.',
    check:'This course focuses on adults. Choose HSI CPR/AED All Ages if children or infants are in your care.'},
  {id:'cpr-aed-all-ages',name:'HSI CPR/AED All Ages',rate:45,time:'3 hours',
    description:'CPR for adults, children and infants, for community groups, gyms, schools and families.',
    practice:'Practise CPR and AED skills for each age group and learn how to respond to a choking emergency.',
    check:'This course covers CPR and AED skills. Ask if your licensing board also requires pediatric first aid.'},
  {id:'pediatric-cpr-aed',name:'HSI Pediatric CPR/AED',rate:35,time:'2.5 hours',
    description:'Child and infant CPR with AED training for caregivers, early learning teams and youth programmes.',
    practice:'Practise child and infant CPR and AED skills with coaching and feedback, in the room you would actually respond in.',
    check:'Confirm the ages you serve, and any separate first aid requirement, with your director.'},
  {id:'pediatric-first-aid',name:'HSI Pediatric First Aid',rate:30,time:'4 hours',
    description:'Pediatric-focused first aid skills for teachers and childcare teams preparing for common childhood injuries.',
    practice:'Work through childhood injury scenarios, recognising when to seek help and coordinating care with other staff.',
    check:'This is a first aid course. Ask about pediatric CPR/AED if you need both credentials.'},
  {id:'bls',name:'Basic Life Support (BLS)',rate:60,time:'5 hours',
    description:'Professional BLS course content for clinical and professional teams whose credentialing allows HSI BLS.',
    practice:'Practise coordinated resuscitation roles, team communication, CPR and AED skills in professional response scenarios.',
    check:'Some employers require a specific issuing organisation. Confirm HSI BLS is accepted before you book.'}
];
export const courseById = (id:string) => courses.find(c=>c.id===id);