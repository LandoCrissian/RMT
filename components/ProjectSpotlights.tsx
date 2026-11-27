'use client';

import {usePublicLocale} from './PublicLocaleContext';
import {type CSSProperties} from 'react';
import {ArrowUpRight, Bookmark, Check} from 'lucide-react';
import type {Project} from '@/lib/catalog';
import {responsiveProjectArt} from '@/lib/responsive-project-art';
import {spotlightFor, spotlightImage} from '@/lib/spotlight';
import './spotlight.css';
import {projectCopy} from '@/lib/spanish-project-copy';
import {projectPath} from '@/lib/project-sharing';
import {followPublicLink} from './public-link';
import DiscoveryCarousel from './DiscoveryCarousel';

type Props = {
  projects: Project[];
  saved: string[];
  canSave: boolean;
  onOpen: (project: Project) => void;
  onSave: (project: Project) => void;
};

export default function ProjectSpotlights({projects, saved, canSave, onOpen, onSave}: Props) {
  const {language,t,path}=usePublicLocale();
  return <DiscoveryCarousel kind="featured" title={t('Featured projects')} action={null} empty={null}
    slides={projects.map((project, at) => {
        const settings = spotlightFor(project);
        const image = spotlightImage(project, settings.artwork);
        const flock = project.id === 'lammbs' && settings.artwork === 'flock';
        const bookmarked = saved.includes(project.id);
        return {id:project.id,content:
          <article className={'hero-card spot-card' + (flock ? ' spot-flock' : '')}
            style={{'--spot-accent':settings.accent} as CSSProperties}>
            {image.startsWith('/')&&!image.startsWith('//') && <img className={'spot-background' + (settings.artwork === 'logo' || (settings.artwork === 'cover' && project.coverFit === 'contain') ? ' spot-contain' : '')}
              src={image} {...responsiveProjectArt(image,'(max-width: 760px) calc(100vw - 28px), (max-width: 1000px) calc(100vw - 40px), min(1100px, calc(100vw - 280px))')} alt="" loading={at === 0 ? 'eager' : 'lazy'} fetchPriority={at === 0 ? 'high' : undefined} decoding="async" onError={e=>{e.currentTarget.hidden=true;}} />}
            {flock && <img className="spot-character" src="/projects/lammb-character.webp" {...responsiveProjectArt('/projects/lammb-character.webp','(max-width: 700px) 42vw, 350px')} alt="" loading="lazy" decoding="async" />}
            <div className="spot-shade" />
            <div className="spot-copy">
              <span className="spot-label">{project.name}</span>
              <h3>{t(settings.headline)}</h3>
              <p>{settings.description===project.tagline?projectCopy(project,'tagline',language):t(settings.description)}</p>
              <div className="spot-actions">
                <a className="button button-lime hero-project-trigger" href={path(projectPath(project))} onClick={event => followPublicLink(event, () => onOpen(project))}>{settings.cta==='Explore '+project.name?t('Explore')+' '+project.name:t(settings.cta)} <ArrowUpRight size={17}/></a>
                <button type="button" className={'button hero-save' + (bookmarked ? ' is-saved' : '')} disabled={!canSave} aria-pressed={bookmarked}
                  aria-label={t(bookmarked ? 'Remove {project} from library' : 'Save {project} to library').replace('{project}',project.name)} onClick={() => onSave(project)}>
                  {bookmarked ? <Check size={17}/> : <Bookmark size={17}/>}
                </button>
              </div>
            </div>
            {project.id === 'lammbs' && <span className="spot-disclosure">{t("RMT creator project")}</span>}
          </article>
        };
      })}/>;
}
