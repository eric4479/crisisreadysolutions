export interface Location {
  slug: string;
  name: string;
  region: string;
  blurb: string;
}

export const locations: Location[] = [
  {
    slug: 'titusville',
    name: 'Titusville',
    region: 'Space Coast, Brevard County',
    blurb:
      'Crisis Ready Solutions brings on-site CPR, AED, and First Aid training to Titusville and the surrounding Space Coast communities, so your team can train in a familiar environment without leaving town.',
  },
  {
    slug: 'mims',
    name: 'Mims',
    region: 'Brevard County',
    blurb:
      'We provide personalized, on-site CPR and First Aid training throughout Mims and the neighboring Brevard County communities, flexible for your schedule and group size.',
  },
  {
    slug: 'cocoa',
    name: 'Cocoa',
    region: 'Brevard County, Space Coast',
    blurb:
      'Crisis Ready Solutions delivers HSI-certified, AHA-aligned training to Cocoa and the nearby Space Coast areas, coming to your workplace or preferred location.',
  },
  {
    slug: 'cape-canaveral',
    name: 'Cape Canaveral',
    region: 'Brevard County, Space Coast',
    blurb:
      'We offer on-site CPR, AED, and First Aid training for Cape Canaveral and the surrounding Space Coast locations, tailored to your team’s needs and schedule.',
  },
  {
    slug: 'rockledge',
    name: 'Rockledge',
    region: 'Brevard County',
    blurb:
      'Our instructors travel to Rockledge and the surrounding Brevard County communities to provide hands-on CPR, AED, and First Aid training right where you need it.',
  },
  {
    slug: 'melbourne',
    name: 'Melbourne',
    region: 'Brevard County, Space Coast',
    blurb:
      'Crisis Ready Solutions provides on-site training in Melbourne and the neighboring Space Coast communities, with flexible scheduling and group discounts for 6+ participants.',
  },
  {
    slug: 'palm-bay',
    name: 'Palm Bay',
    region: 'Brevard County',
    blurb:
      'We bring CPR, AED, and First Aid training to Palm Bay and the surrounding Brevard County areas, customizing each session to your industry and emergency planning needs.',
  },
  {
    slug: 'orlando',
    name: 'Orlando',
    region: 'Greater Orlando / Central Florida',
    blurb:
      'Beyond Brevard County, we also deliver on-site CPR and First Aid training throughout Greater Orlando and Central Florida, coming to your location across the region.',
  },
];
