export const recognitionGroups = ['Awards', 'Rankings', 'Finals', 'Academics', 'Project leadership', 'Credentials'] as const;
export type RecognitionGroup = typeof recognitionGroups[number];

export type Recognition = {
  id: string;
  title: string;
  result: string;
  year: number;
  group: RecognitionGroup;
  description: string;
  source: { label: string; url: string };
  photo?: { src: string; alt: string; credit: string };
};

const profile = 'https://lk.linkedin.com/in/ashidu-dissanayake-2b3609279';
const gh = 'https://github.com/ashiduDissanayake/ashiduDissanayake';

export const recognitions: Recognition[] = [
  {
    id: 'slaai', title: 'SLAAI International Conference on AI', result: 'Best Presenter Award', year: 2026, group: 'Awards',
    description: 'Team HydraPath was recognized in the Core AI and Machine Learning track for “A Road State Error Taxonomy for Flood Road Segmentation in UAV Imagery”.',
    source: { label: 'University announcement', url: 'https://cse.mrt.ac.lk/achievements/slaai-icai2026-3' },
    photo: { src: '/media/hydrapath-poster.webp', alt: 'HydraPath’s research poster describing the road accessibility project', credit: 'Project poster · HydraPath research team' }
  },
  {
    id: 'duothan', title: 'Duothan 5.0', result: 'Champion', year: 2025, group: 'Awards',
    description: 'Team Scope placed first in the inter-university hackathon organized by the IEEE Student Branch at NSBM Green University.',
    source: { label: 'Organizer announcement', url: 'https://www.linkedin.com/posts/ieeesbnsbm_ieee-ieeensbm-csnsbm-activity-7355232482121670657-BEqn' },
    photo: { src: '/media/duothan-champions.webp', alt: 'Official Duothan 5.0 winners graphic with a photograph of Team Scope onstage', credit: 'Winners graphic and team photograph · IEEE NSBM' }
  },
  {
    id: 'devthon-2', title: 'Devthon 2.0', result: 'First runner-up', year: 2025, group: 'Awards',
    description: 'Team Scope built Influenz, a platform designed to connect brands with influencers.',
    source: { label: 'Team project and result', url: 'https://lk.linkedin.com/in/hiruna-jayasinghe-a02542299' }
  },
  {
    id: 'sliot', title: 'SLIoT Challenge', result: 'National finalist', year: 2025, group: 'Finals',
    description: 'Reached the Open Category finals with VeloCiti, an RFID ticketing prototype for public transport. My CV records a top-seven finish.',
    source: { label: 'Teammate’s project and result', url: 'https://lk.linkedin.com/in/sehan-dissanayake' }
  },
  {
    id: 'resumerover', title: 'ResumeRover', result: 'Group lead · résumé parsing', year: 2025, group: 'Project leadership',
    description: 'The team credited me as Group 9 lead. I also contributed to the gateway integration for the recruitment platform.',
    source: { label: 'Team repository and credits', url: 'https://github.com/ResumeRover/Main' }
  },
  {
    id: 'devquest', title: 'DevQuest · SLIIT CODEFEST', result: 'Merit Award', year: 2024, group: 'Awards',
    description: 'Team Scope-B earned a Merit Award in the backend development competition. The 2024 edition’s award ceremony took place in January 2025.',
    source: { label: 'Award listing on LinkedIn', url: profile }
  },
  {
    id: 'japuraxtreme', title: 'JapuraXtreme 1.0', result: 'First runner-up', year: 2024, group: 'Awards',
    description: 'Placed second with Team Scope at the University of Sri Jayewardenepura’s coding competition.',
    source: { label: 'Teammate’s award listing', url: 'https://lk.linkedin.com/in/sehan-dissanayake' }
  },
  {
    id: 'moraxtreme', title: 'MoraXtreme 9.0', result: 'Second runner-up', year: 2024, group: 'Awards',
    description: 'Team Scope placed third at the December final of the University of Moratuwa’s algorithmic coding competition.',
    source: { label: 'Award listing on GitHub', url: gh }
  },
  {
    id: 'minixtreme', title: 'MiniXtreme', result: 'Third place', year: 2024, group: 'Awards',
    description: 'Placed third at the undergraduate competitive programming event.',
    source: { label: 'Award listing on LinkedIn', url: profile }
  },
  {
    id: 'ieeextreme', title: 'IEEEXtreme 18.0', result: '619th worldwide', year: 2024, group: 'Rankings',
    description: 'Team Kaputas also placed 43rd in Sri Lanka and 10th among University of Moratuwa teams.',
    source: { label: 'Official leaderboard', url: 'https://ieeextreme.org/ieeextreme-18-0-ranking/' }
  },
  {
    id: 'hackx', title: 'HackX 9.0', result: 'Finalist', year: 2024, group: 'Finals',
    description: 'Reached the final with Sensory Journey.',
    source: { label: 'Award listing on LinkedIn', url: profile }
  },
  {
    id: 'devthon-1', title: 'Devthon 1.0', result: 'Finalist', year: 2024, group: 'Finals',
    description: 'Reached the final with Team BrainLeft.',
    source: { label: 'Award listing on LinkedIn', url: profile }
  },
  {
    id: 'tech-triathlon', title: 'Rootcode Tech Triathlon', result: 'Semifinalist', year: 2024, group: 'Finals',
    description: 'Team Matrix Mavericks built and pitched TripSuthra, a travel planning platform.',
    source: { label: 'Teammate’s project post', url: 'https://www.linkedin.com/posts/thishani-dissanayake-1519aa281_tripsuthra-techtriathlon-srilankatourism-activity-7302646251508879360-HYZR' }
  },
  {
    id: 'deans-list', title: 'University of Moratuwa', result: 'Dean’s List · six semesters', year: 2026, group: 'Academics',
    description: 'Earned Dean’s List recognition across all six completed semesters. Cumulative GPA: 3.91/4.00 in my current CV.',
    source: { label: 'Education and profile', url: gh }
  },
  {
    id: 'advanced-level', title: 'GCE Advanced Level · Physical Science', result: '36th island rank · 2nd district rank', year: 2022, group: 'Academics',
    description: 'National and district exam placements reported in my CV.',
    source: { label: 'Education background', url: profile }
  },
  ...([
    ['frontend', 'Front-End Web Development', 2024, 'University of Moratuwa · June 2024'],
    ['advanced-python', 'Advanced Python Programming', 2024, 'University of Moratuwa · April 2024'],
    ['web-design', 'Web Design for Beginners', 2024, 'University of Moratuwa · January 2024'],
    ['python-beginners', 'Python for Beginners', 2023, 'University of Moratuwa · November 2023'],
    ['intro-c', 'Introduction to C', 2023, 'Sololearn · October 2023'],
    ['intro-python', 'Introduction to Python', 2023, 'Sololearn · October 2023']
  ] as const).map(([id, title, year, description]): Recognition => ({
    id, title, year, description, result: 'Course completion', group: 'Credentials',
    source: { label: 'Public credentials', url: profile }
  }))
];
