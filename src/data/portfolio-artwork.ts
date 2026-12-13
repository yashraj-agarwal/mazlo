interface Artwork {
  file: string;
  alt: string;
  width: number;
  height: number;
  smallWidth: number;
}

export const projectArtwork: Partial<Record<string, Artwork[]>> = {
  tourplanner: [
    { file: 'tourplanner-studio', alt: 'Tour Planner destinations page displayed on a MacBook against orange upholstery', width: 2560, height: 1920, smallWidth: 960 },
  ],
  luxore: [
    { file: 'luxore-campaign', alt: 'LUXORÉ apparel campaign with yellow sportswear and the headline Dress Without Limits', width: 2556, height: 1377, smallWidth: 960 },
  ],
  'yashraj-design': [
    { file: 'portfolio-laptop', alt: 'Yash Raj Agarwal’s black and green portfolio on a MacBook set against ribbed concrete', width: 2560, height: 1920, smallWidth: 960 },
    { file: 'portfolio-colour', alt: 'An earlier portfolio homepage with a red, gold and cobalt gradient', width: 2554, height: 1311, smallWidth: 960 },
  ],
};

export const designWork = [
  {
    title: 'SuperFit',
    category: 'Fitness app onboarding',
    images: [
      { file: 'superfit-studio', alt: 'SuperFit’s orange welcome screen on an angled iPhone against a grey studio backdrop', width: 2560, height: 1920, smallWidth: 960 },
      { file: 'superfit-in-hand', alt: 'SuperFit welcome screen shown on a phone held in warm directional light', width: 1042, height: 1317, smallWidth: 760 },
    ],
  },
  {
    title: 'Fitness dashboard',
    category: 'Mobile app design',
    images: [
      { file: 'fitness-dashboard', alt: 'Workout discovery and daily training plan on a phone against a green background', width: 1016, height: 1600, smallWidth: 610 },
    ],
  },
  {
    title: 'University sign-in',
    category: 'Mobile app design',
    images: [
      { file: 'university-sign-in', alt: 'Blue university sign-in interface on a close-up silver iPhone', width: 2442, height: 2560, smallWidth: 916 },
    ],
  },
  {
    title: 'Efferd',
    category: 'Analytics dashboard',
    images: [
      { file: 'efferd-dashboard', alt: 'Efferd dark dashboard with revenue, sign-up metrics and channel sales charts', width: 1805, height: 1072, smallWidth: 960 },
    ],
  },
] satisfies { title: string; category: string; images: Artwork[] }[];

export type { Artwork };
