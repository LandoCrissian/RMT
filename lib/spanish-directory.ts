import type {Project} from './catalog';
import {legacyPrimary, type TaxonomyCategory} from './taxonomy';

const labels: Record<string,string> = {
  nft: 'NFT y coleccionables', gaming: 'Videojuegos', defi: 'Finanzas descentralizadas', trading: 'Mercados y análisis',
  ai: 'IA y agentes', apps: 'Aplicaciones y utilidades', devtools: 'Herramientas para desarrolladores',
  communities: 'Comunidades', art: 'Arte y entretenimiento', infrastructure: 'Infraestructura',
  education: 'Educación', tokens: 'Tokens',
};

export type SpanishListing = {slug: string; name: string; categories: string[]; cover: string | null; contain: boolean};
export type SpanishCategory = {id: string; name: string};

export function spanishDirectory(projects: readonly Project[], categories: readonly TaxonomyCategory[]) {
  const current = categories.filter(c => !c.archived).map(({id,name}) => ({id, name: Object.hasOwn(labels,id) ? labels[id] : name}));
  const approvedIds = new Set(current.map(c => c.id));
  const listings = projects.map((p): SpanishListing => ({
    slug: p.slug, name: p.name,
    categories: (p.classification ? [p.classification.primary, ...p.classification.secondary] : [legacyPrimary[p.category]])
      .filter(id => approvedIds.has(id)),
    cover: /^\/(?:projects|media)\/[\w/.-]+$/.test(p.cover) && !p.cover.split('/').includes('..') ? p.cover : null,
    contain: p.coverFit === 'contain',
  })).sort((a,b) => a.name.localeCompare(b.name, 'es') || a.slug.localeCompare(b.slug, 'es'));
  return {projects: listings, categories: current.filter(category => listings.some(p => p.categories.includes(category.id)))};
}

function normalize(text: string) {
  return text.normalize('NFKD').replace(/\p{M}/gu,'').toLocaleLowerCase('es').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}
export function spanishMatches(project: SpanishListing, categories: readonly SpanishCategory[], query: string, category: string) {
  if (category && !project.categories.includes(category)) return false;
  const text = normalize([project.name, project.slug, ...categories.filter(c => project.categories.includes(c.id)).map(c => c.name)].join(' '));
  return normalize(query).split(' ').every(term => text.includes(term));
}
