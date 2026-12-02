'use client';
import {useState} from 'react';
import {showcaseArtwork} from '@/lib/showcase-artwork';
import {approvedMediaUrl} from '@/lib/premium-experience';
import type {Project} from '@/lib/catalog';
import {usePublicLocale} from './PublicLocaleContext';

type Media={image?:string;label:string;alt?:string};
export default function ProjectMediaArchive({project,destinations}:{project:Project;destinations:Media[]}){
 const {t}=usePublicLocale(),[shown,setShown]=useState(4);
 const art=showcaseArtwork(project).image;
 const entries:Media[]=[{image:art,label:project.name},{image:project.artwork?.logo?.url??project.logo,label:t('Project icon')},...destinations];
 const seen=new Set<string>();
 const items=entries.filter(item=>{if(!approvedMediaUrl(item.image)||seen.has(item.image))return false;seen.add(item.image);return true;});
 if(!items.length)return null;
 return <details className="premium-media">
  <summary><span>{t('Project artwork')}</span><small>{items.length}</small></summary>
  <div className="premium-media-grid">{items.slice(0,shown).map(item=><figure key={item.image}><a href={item.image} target="_blank" rel="noopener noreferrer" aria-label={t('Open artwork')+' · '+item.label}><img src={item.image} alt={item.alt||''} loading="lazy" decoding="async"/></a><figcaption>{t(item.label)}</figcaption></figure>)}</div>
  {shown<items.length&&<button className="button button-outline" type="button" onClick={()=>setShown(n=>n+8)}>{t('Show more artwork')}</button>}
 </details>;
}
