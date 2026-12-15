import {scoutProjects} from './scout-projects';
import { additionalProjects } from './curated-projects';
import {recentCollections} from './recent-collections';
import {release003Projects} from './release003-projects';
import {novemberCollections} from './november-collections';

export type Category = 'Games' | 'Music' | 'Tools' | 'Community';

export type PublicArtwork = {id: string; url: string; width: number; height: number; mime: 'image/png' | 'image/jpeg' | 'image/webp'};

export type Project = {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  category: Category;
  classification?: import('./taxonomy').Classification;
  website: string;
  launchUrl: string;
  launchLabel: string;
  /** Project-owned public profile from the reviewed listing. */
  officialXProfile?: string;
  links: { label: string; url: string; type?: string }[];
  collections?: { name: string; url: string; chain?: string; relationship?: string }[];
  stage?: 'starting' | 'building' | 'beta' | 'live';
  sourceStatus?: 'confirmed' | 'details-pending';
  initials: string;
  accent: string;
  cover: string;
  coverFit?: 'cover' | 'contain';
  coverAspectRatio?: number;
  coverBackground?: string;
  logo?: string;
  /** Date first added to the RMT directory, not the collection launch date. */
  listedAt?: string;
  artwork?: {logo?: PublicArtwork; banner?: PublicArtwork};
  /** Explicit administrator selection; omitted retains the existing discovery default. */
  featured?: boolean;
  spotlight?: import('./spotlight').Spotlight;
  presentation?: import('./project-presentation').ProjectPresentation;
  /** Origin of the currently published editorial content when it has been edited. */
  contentOrigin?: 'owner' | 'admin';
  claimed: boolean;
  source: 'curated' | 'community';
};

// Public, unclaimed directory entries. Sources and artwork attribution:
// docs/catalog-sources.md. A listing never implies a partnership or audit.
const curatedCatalog: Project[] = [
  {
    id: 'vamps', slug: 'vamps', name: 'VAMPS',
    tagline: 'A little after dark. A lot to explore.',
    description: 'Explore the VAMPS community through Shadow Crypt, its VTuber Studio, and Tenvek creator software. Each experience opens on the developer’s own site; access requirements vary by application.',
    category: 'Games', website: 'https://vamps.wtf/',
    launchUrl: 'https://games.vamps.wtf/', launchLabel: 'Open games',
    links: [
      { label: 'Shadow Crypt', url: 'https://games.vamps.wtf/', type: 'Game' },
      { label: 'VTuber Studio', url: 'https://play.vamps.wtf/studio', type: 'Creative tool' },
      { label: 'Tenvek', url: 'https://tenvek.com/', type: 'Software · alpha' },
      { label: 'Official website', url: 'https://vamps.wtf/', type: 'Community' },
      { label: 'VAMPS on X', url: 'https://x.com/VampsOnChain', type: 'Social' },
    ],
    initials: 'V', accent: '#c69cff', cover: '/projects/vamps-scene.webp', coverAspectRatio: 1.777778, claimed: false, source: 'curated',
  },
  {
    id: 'lammbs', slug: 'lammbs', name: 'LAMMBs',
    tagline: 'Meet the flock. Follow your curiosity.',
    description: 'Discover the LAMMB Genesis collection and its community. This directory links to the project’s existing public pages. Additional experiences can be added when their release links are confirmed.',
    category: 'Community', website: 'https://lammb.fun/',
    launchUrl: 'https://lammb.fun/', launchLabel: 'Visit LAMMBs',
    links: [
      { label: 'Official website', url: 'https://lammb.fun/', type: 'Community' },
      { label: 'Genesis collection', url: 'https://lammb.fun/genesis/', type: 'Explore' },
      { label: 'Collection on OpenSea', url: 'https://opensea.io/collection/lammbs-59693791', type: 'External collection' },
    ],
    initials: 'L', accent: '#d5f59b', cover: '/projects/lammb-character.webp', coverAspectRatio: 1, coverFit: 'contain', claimed: false, source: 'curated',
  },
  {
    id: 'suited-apes', slug: 'suited-apes', name: 'Suited Apes Society',
    tagline: 'Step into the society.',
    description: 'Find Suited Apes experiences, including Ape Fight Club and JungleTree, the community’s directory of official destinations. Individual applications may require a wallet or eligible NFT.',
    category: 'Games', website: 'https://suitedapes.com/',
    launchUrl: 'https://suitedapes.com/jungletree/', launchLabel: 'Explore apps',
    links: [
      { label: 'JungleTree', url: 'https://suitedapes.com/jungletree/', type: 'App directory' },
      { label: 'Ape Fight Club', url: 'https://fightclub.suitedapes.com/', type: 'Game · wallet required' },
      { label: 'Official website', url: 'https://suitedapes.com/', type: 'Community' },
      { label: 'Suited Ape Society on X', url: 'https://x.com/TheSuitedApes', type: 'Social' },
    ],
    collections: [
      {name:'Suited Ape Society',url:'https://opensea.io/collection/suited-ape-society',chain:'Robinhood Chain',relationship:'Primary collection'},
      {name:'Mutant Broker Apes',url:'https://opensea.io/collection/officialmutantape',chain:'Robinhood Chain',relationship:'Related collection'},
    ],
    initials:'SA', accent:'#b9d351', cover:'/projects/suited-apes-official-hero.webp', logo:'/projects/suited-apes-official-logo.webp', coverAspectRatio:16/9, claimed:false, source:'curated',
  },
  ...additionalProjects,
  ...recentCollections,
  ...novemberCollections,
  ...release003Projects,
  ...scoutProjects,
];

export const seedProjects: Project[] = curatedCatalog.map(project => ({
  ...project,
  officialXProfile: project.officialXProfile ?? project.links.find(link => link.type === 'Social' && /^https:\/\/(?:www\.)?(?:x|twitter)\.com\//i.test(link.url))?.url,
}));

export function getSeedProjects(): Project[] { return seedProjects; }

export function projectMatchesCategory(project: Project, category: string): boolean {
  if (category === 'All projects') return true;
  if (project.category === category) return true;
  if (category === 'Tools') return project.links.some(link => /tool|software|directory/i.test(link.type ?? ''));
  return false;
}
