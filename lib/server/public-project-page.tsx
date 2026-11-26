import {storefrontReady} from '@/lib/storefront-readiness';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import Hub from '@/components/Hub';
import {projectAlternates, type PublicLanguage} from '@/lib/public-locales';
import {projectCopy} from '@/lib/spanish-project-copy';
import { projectMetadata } from '@/lib/project-sharing';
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
  const localized=projectCopy(project,'description',language);
  const base=projectMetadata(project);
  if(!storefrontReady(project))base.robots={index:false,follow:true};
  const alternates=projectAlternates(slug,language);
  if(language==='en')return {...base,alternates};
  return {...base,description:localized,alternates,openGraph:{...base.openGraph,url:alternates.canonical,description:localized},twitter:{...base.twitter,description:localized}};
}

export async function renderProjectPage({params}: ProjectPageProps, language: PublicLanguage) {
  const {slug} = await params;
  const showcase = await loadShowcase(slug);
  if (!showcase) notFound();
  return <Hub language={language} initialProjectId={showcase.project.id} initialProjects={showcase.projects} initialCategories={showcase.categories} />;
}
