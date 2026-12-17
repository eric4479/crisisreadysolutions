export const brand = {
  name: 'Crisis Ready Solutions LLC', url: 'https://crisisreadysolutions.com/',
  phone: '(740) 334-7077', tel: '+174****7077', email: 'info@crisisreadysolutions.com',
  facebook: 'https://www.facebook.com/Crisis-Ready-Solutions-llc-61569373581001/',
  people: 12, zone: 'America/New_York', mode: 'demo'
} as const;
export const eligibility = 'HSI certification follows successful completion and is typically valid for two years. Training aligns with current American Heart Association guidelines. Confirm acceptance with your employer or credentialing body.';
export type Answer = {q:string; a:string};
export const answers: Answer[] = [
  {q:'Where can my team take an on-site class?', a:'George Roat comes to your workplace, school or community space in Titusville, Mims and across Central Florida. Share your city and preferred date so he can confirm travel and space needs.'},
  {q:'How many people should we schedule together?', a:'Plan for around 12 people per class to leave room for hands-on practice and individual feedback. Smaller groups and individuals can ask about options. Larger teams can plan separate sessions by shift.'},
  {q:'How much does group CPR training cost?', a:'Listed rates run from $30 to $60 per person depending on the course, for example $45 for HSI CPR/AED All Ages. Group pricing can differ, so request a written quote with your headcount, location and course before purchasing.'},
  {q:'How long does certification last?', a:eligibility},
  {q:'Will this meet our workplace requirements?', a:'Training can support workplace safety and OSHA-related training needs. An HSI card is not an AHA-issued card. Ask your safety officer or licensing board which provider, course and age groups they require.'},
  {q:'Can our organization request an invoice?', a:'Choose the invoice request when planning your class. George confirms the course, location, price, date and payment terms directly before booking.'}
];