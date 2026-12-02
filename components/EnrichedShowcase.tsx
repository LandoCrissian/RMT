import {usePublicLocale} from './PublicLocaleContext';
import {ArrowLeft, ArrowUpRight, Layers3} from 'lucide-react';
import {useState,type ReactNode} from 'react';
import {roleLabel} from '@/lib/premium-experience';
import {showcaseArtwork} from '@/lib/showcase-artwork';
import {projectCopy,translatedProjectCopy} from '@/lib/spanish-project-copy';
import type {Project} from '@/lib/catalog';
import {projectCategoryLabels} from '@/lib/project-search';
import type {enrichProject} from '@/lib/project-enrichment';
import {LinkOptions, type DestinationLink} from './LinkOptions';
import {stageLabel} from './studio-shared';
import './enriched-showcase.css';
import {followPublicLink} from './public-link';

type Enrichment = ReturnType<typeof enrichProject>;
type Destination = Enrichment['destinations'][number];

export function ShowcaseHero({project, enrichment, experiences, logo, onBack, standalone}: {
  project: Project; enrichment: Enrichment; experiences: Destination[]; logo: ReactNode; onBack: () => void; standalone: boolean;
}) {
  const Heading = standalone ? 'h1' : 'h2';
  const {language,t,path}=usePublicLocale();
  const {image,mode}=showcaseArtwork(project);
  const [failed,setFailed]=useState<string>();
  const cover=image!==failed?image:undefined;
  const specimen = cover && !project.presentation?.hero && (project.coverAspectRatio ?? 0) > 4
    ? experiences.find(link=>link.image && /gallery/i.test(link.type || '')) : undefined;
  const chain = project.collections?.[0]?.chain;
  return <header className={'project-hero project-hero-'+(cover?mode:'none')+(specimen?' project-hero-gallery':'')}>
    {cover && <div className="project-hero-art">
      {mode==='preserve' && <img className="project-hero-ambient" src={cover} alt="" aria-hidden="true" decoding="async"/>}
      <img className="project-hero-image" src={cover} alt="" loading="eager" fetchPriority="high" decoding="async" onError={()=>setFailed(cover)}/>
      {specimen && <img className="project-hero-specimen" src={specimen.image} alt={specimen.alt||''} decoding="async"/>}
    </div>}
    <div className="project-hero-shade" aria-hidden="true"/>
    <div className="project-hero-toolbar">
      <a href={path('/')} className="showcase-back" onClick={event => followPublicLink(event, onBack)}><ArrowLeft size={16}/> {t("Back to RMT")}</a>
      {chain && <span><Layers3 size={14}/>{chain}</span>}
    </div>
    <div className="project-hero-heading">
      <div className="enriched-meta">{logo}<span>{project.classification ? t(projectCategoryLabels(project)[0]) : t(enrichment.categoryLabel || project.category)}</span>
          {project.id === 'lammbs' && <span>{t("RMT creator project")}</span>}
          {project.stage && <span>{t(stageLabel(project.stage))}</span>}
      </div>
      <Heading id="project-title" tabIndex={-1}>{project.name}</Heading>
      {project.tagline && project.tagline !== enrichment.shortDescription && <p lang={language==='es'&&!translatedProjectCopy(project,'tagline')?'en':undefined}>{projectCopy(project,'tagline',language)}</p>}
    </div>
  </header>;
}

export function ShowcaseExperiences({items, intro, onOptions}: {
  items: Destination[]; intro: string; onOptions: (link:DestinationLink) => void;
}) {
  const {t,language}=usePublicLocale();
  if (!items.length) return null;
  return <section className="showcase-destinations enriched-experiences" aria-labelledby="experience-heading">
    <div className="showcase-section-heading"><h3 id="experience-heading" tabIndex={-1}>{t(items.length === 1 ? 'Project experience' : 'Explore the experiences')}</h3></div>
    {intro && language==='en' && <p className="enriched-intro">{intro}</p>}
    <div className={'enriched-grid' + (items.length === 1 ? ' enriched-feature' : '')}>
      {items.map(link => <article className="enriched-stop experience-entry" data-destination-kind={roleLabel(link.type).toLowerCase()} key={link.url}>
        <a href={link.url} className="enriched-stop-link" target="_top" rel="noopener noreferrer">
          {link.image && <div className="enriched-stop-art"><img src={link.image} alt={link.alt || ''} loading="lazy" decoding="async" /></div>}
          <div className="enriched-stop-copy">
            {link.type && <small>{t(link.type)}</small>}
            <h4>{t(link.label)}<ArrowUpRight size={16}/></h4>
            {link.copy && <p lang={language==='es'?'en':undefined}>{link.copy}</p>}
          </div>
        </a>
        <LinkOptions href={link.url} label={link.label} onOpen={onOptions}/>
      </article>)}
    </div>
  </section>;
}
