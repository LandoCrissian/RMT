import {storefrontReady} from '@/lib/storefront-readiness';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import Hub from '@/components/Hub';
import {projectAlternates, type PublicLanguage} from '@/lib/public-locales';
import {projectCopy} from '@/lib/spanish-project-copy';
import { projectMetadata, shareCardPlan } from '@/lib/project-sharing';
import { projectShowcase } from '@/lib/server/project-showcase';
import { database } from '@/lib/server/runtime';


// React's request-scoped cache shares the public lookup between metadata and the
// page render. There is no persistent cache that could preserve a suspended listing.
const loadShowcase = cache((slug: string) => projectShowcase(database(), slug));
export type ProjectPageProps = {params: Promise<{slug: string}>};

export async function projectPageMetadata({params}: ProjectPageProps, language: PublicLanguage): Promise<Metadata> {
  const {slug} = await params;
  const showcase = await loadShowcase(slug);
  if (!showcase) return {title: language==='es'?'Proyecto no disponible | RMT':'Project unavailable | RMT', robots: {index: false, follow: false}};
  const project=showcase.project;
  const localized=projectCopy(project,'description',language).trim().slice(0,200);
  const base=projectMetadata(project);
  if(!storefrontReady(project))base.robots={index:false,follow:true};
  const alternates=projectAlternates(slug,language);
  if(language==='en')return {...base,alternates};
  const imageAlt=shareCardPlan(project).kind==='fallback'
    ? 'RMT — descubre proyectos, videojuegos y herramientas creativas' : `Arte de ${project.name} en su tarjeta de RMT`;
  const images=(items:unknown)=>Array.isArray(items)?items.map(item=>item&&typeof item==='object'?{...item,alt:imageAlt}:item):[];
  return {...base,description:localized,alternates,openGraph:{...base.openGraph,url:alternates.canonical,description:localized,images:images(base.openGraph?.images)},twitter:{...base.twitter,description:localized,images:images(base.twitter?.images)}};
}

export async function renderProjectPage({params}: ProjectPageProps, language: PublicLanguage) {
  const {slug} = await params;
  const showcase = await loadShowcase(slug);
  if (!showcase) notFound();
  return <Hub language={language} initialProjectId={showcase.project.id} initialProjects={showcase.projects} initialCategories={showcase.categories} />;
}
