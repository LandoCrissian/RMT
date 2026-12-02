'use client';
import {ArrowUpRight} from 'lucide-react';
import type {Project} from '@/lib/catalog';
import {projectCopy} from '@/lib/spanish-project-copy';
import DiscoveryCarousel from './DiscoveryCarousel';
import {OutskirtsSpotlight} from './OutskirtsSpotlight';
import {usePublicLocale} from './PublicLocaleContext';
import {isSpotlight,spotlightFor,spotlightImage} from '@/lib/spotlight';
import './ecosystem-design.css';

export default function EcosystemSpotlight({builder,href,onOpen}:{builder?:Project;href?:string;onOpen:React.MouseEventHandler<HTMLAnchorElement>}){
 const {language,t}=usePublicLocale();
 const settings=builder&&isSpotlight(builder)?spotlightFor(builder):undefined;
 const slides=[{id:'outskirts',content:<OutskirtsSpotlight lang={language}/>}];
 if(builder&&settings&&href){
  const artwork=spotlightImage(builder,settings.artwork);
  slides.push({id:builder.id,content:<section className="outskirts-spotlight ecosystem-builder" aria-labelledby="spotlight-builder-title" style={{'--builder-accent':settings.accent} as React.CSSProperties}>
   <div className="outskirts-spotlight-art"><img src={artwork} alt="" loading="lazy" decoding="async"/></div>
   <div className="outskirts-spotlight-copy">
    <p className="outskirts-kicker"><span/>{t('Featured builder')} <i/> Robinhood Chain</p>
    <h2 id="spotlight-builder-title">{settings.headline}</h2>
    <p lang={language==='es'&&builder.spotlight?'en':undefined}>{builder.spotlight?settings.description:projectCopy(builder,'tagline',language)}</p>
    <a className="outskirts-action outskirts-primary" href={href} onClick={onOpen}>{builder.spotlight?settings.cta:t('Explore builder profile')}<ArrowUpRight size={17} aria-hidden="true"/></a>
   </div>
  </section>});
 }
 return <DiscoveryCarousel kind="ecosystem" title={t('Game and builder spotlights')} slides={slides} action={null} empty={null}/>;
}
