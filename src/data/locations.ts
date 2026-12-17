export interface Location {
  slug: string;
  name: string;
  region: string;
  blurb: string;
  planning: string;
}

export const locations: Location[] = [
  {
    slug: 'titusville',
    name: 'Titusville',
    region: 'Space Coast, Brevard County',
    planning: "For teams on different shifts, send the overlap between shifts and the number of people who can leave the floor together.",
    blurb:
      'Crisis Ready Solutions brings on-site CPR, AED, and First Aid training to Titusville and the surrounding Space Coast communities, so your team can train in a familiar environment without leaving town.',
  },
  {
    slug: 'mims',
    name: 'Mims',
    region: 'Brevard County',
    planning: "If you’re using a shared hall, check how early the room opens for setup and how much clear floor space is available.",
    blurb:
      'We provide personalized, on-site CPR and First Aid training throughout Mims and the neighboring Brevard County communities, with class planning around your schedule and group size.',
  },
  {
    slug: 'cocoa',
    name: 'Cocoa',
    region: 'Brevard County, Space Coast',
    planning: "For staff who work across several sites, choose a central room and send the headcount from each location.",
    blurb:
      'Crisis Ready Solutions delivers HSI-certified, AHA-aligned training to Cocoa and the nearby Space Coast areas, coming to your workplace or preferred location.',
  },
  {
    slug: 'cape-canaveral',
    name: 'Cape Canaveral',
    region: 'Brevard County, Space Coast',
    planning: "If your facility has controlled entry, include visitor check-in instructions and the time needed for equipment access.",
    blurb:
      'We offer on-site CPR, AED, and First Aid training for Cape Canaveral and the surrounding Space Coast locations, tailored to your team’s needs and schedule.',
  },
  {
    slug: 'rockledge',
    name: 'Rockledge',
    region: 'Brevard County',
    planning: "For clinics, ask your credentialing office whether it requires BLS from a specific provider before requesting dates.",
    blurb:
      'George Roat travels to Rockledge and the surrounding Brevard County communities to provide hands-on CPR, AED, and First Aid training right where you need it.',
  },
  {
    slug: 'melbourne',
    name: 'Melbourne',
    region: 'Brevard County, Space Coast',
    planning: "If you’re coordinating several departments, group staff by required skills before picking a shared class time.",
    blurb:
      'Crisis Ready Solutions provides on-site training in Melbourne and the neighboring Space Coast communities, with group quotes based on your course and class size.',
  },
  {
    slug: 'palm-bay',
    name: 'Palm Bay',
    region: 'Brevard County',
    planning: "For schools and childcare programs, check whether adult, child and infant coverage are all required.",
    blurb:
      'We bring CPR, AED, and First Aid training to Palm Bay and the surrounding Brevard County areas, customizing each session to your industry and emergency planning needs.',
  },
  {
    slug: 'orlando',
    name: 'Orlando',
    region: 'Greater Orlando / Central Florida',
    planning: "For venues in the Orlando area, confirm equipment drop-off, parking and travel arrangements before committing to a date.",
    blurb:
      'Beyond Brevard County, we also deliver on-site CPR and First Aid training throughout Greater Orlando and Central Florida, coming to your location across the region.',
  },
];
