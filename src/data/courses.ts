// Rates are list estimates, not payable amounts. Source: services.html on main b9a3821.
export type Course = {id:string; name:string; rate:number; time:string; description:string; practice:string; check:string};
export const courses:Course[] = [
  {id:'combined',name:'Adult First Aid + CPR/AED',rate:55,time:'4–6 hours',
    description:'For workplace teams that need both first aid and adult cardiac emergency training in one class.',
    practice:'Practice responding to an adult collapse, using an AED trainer and working through injuries such as cuts, burns and bleeding.',
    check:'Does your team work with children or infants? Confirm whether you also need pediatric coverage.'},
  {id:'adult',name:'Adult CPR/AED',rate:45,time:'2–3 hours',
    description:'For staff and volunteers who need to respond to adult cardiac emergencies.',
    practice:'Rehearse recognizing a possible cardiac arrest, calling for help, performing compressions on a manikin and using a training AED as a team.',
    check:'This option focuses on adults. Ask for all-ages training if children or infants are in your care.'},
  {id:'ages',name:'All-ages CPR/AED',rate:45,time:'3 hours',
    description:'For community groups, gyms and schools that serve adults, children and infants.',
    practice:'Work through CPR and AED scenarios for different age groups and learn how to respond to choking.',
    check:'This course covers CPR and AED skills. Ask if your licensing board also requires pediatric first aid.'},
  {id:'pediatric',name:'Pediatric CPR/AED',rate:35,time:'2.5 hours',
    description:'For caregivers, early learning teams and youth programs focused on children and infants.',
    practice:'Practice age-appropriate CPR and AED skills for child and infant emergencies with coaching and hands-on feedback.',
    check:'Confirm the ages you serve and any separate first aid requirement with your director.'},
  {id:'child-aid',name:'Pediatric First Aid',rate:30,time:'4 hours',
    description:'For teachers and childcare teams preparing for common childhood injuries and sudden illness.',
    practice:'Work through scenarios involving childhood injuries, recognizing when to seek help and coordinating care with other staff.',
    check:'This is a first aid course. Ask about pediatric CPR/AED if you need both credentials.'},
  {id:'bls',name:'Basic Life Support (BLS)',rate:60,time:'5 hours',
    description:'For clinical or professional teams whose credentialing requirements allow HSI Basic Life Support.',
    practice:'Practice coordinated resuscitation roles, team communication, CPR and AED skills in professional response scenarios.',
    check:'Some employers require a specific issuing organization. Confirm HSI BLS is accepted before you book.'}
];
export const courseById = (id:string) => courses.find(c=>c.id===id);
