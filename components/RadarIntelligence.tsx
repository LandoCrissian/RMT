'use client';
import {useEffect,useState} from 'react';
import {Activity,ArrowUpRight,Rss} from 'lucide-react';
import type {RadarEvidence,RadarIntelEvent} from '../lib/radar-intelligence';

type Intelligence={data:RadarEvidence[];events:RadarIntelEvent[];marketplaceCoverage?:'pending'|'partial'};
export function useRadarIntelligence(){
 const [intel,setIntel]=useState<Intelligence|null>(null),[error,setError]=useState(false);
 useEffect(()=>{
  const controller=new AbortController();let pending=false;
  async function refresh(){
   if(controller.signal.aborted||pending||document.visibilityState!=='visible')return;
   pending=true;
   try{
    const res=await fetch('/api/mint-radar/intelligence',{cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(9000)])});
    if(!res.ok)throw Error();
    const data=await res.json() as Intelligence;
    if(!controller.signal.aborted){setIntel(data);setError(false);}
   }catch{if(!controller.signal.aborted)setError(true);}
   finally{pending=false;}
  }
  void refresh();const timer=window.setInterval(refresh,60_000);
  document.addEventListener('visibilitychange',refresh);
  return()=>{controller.abort();clearInterval(timer);document.removeEventListener('visibilitychange',refresh);};
 },[]);
 return {intel,error};
}
export function RadarIntelligence({intel,error,es,following}:{intel:Intelligence|null;error:boolean;es:boolean;following:ReadonlySet<string>|null}){
 const [expanded,setExpanded]=useState(false);
 const t=(en:string,sp:string)=>es?sp:en;
 const data=intel?.events.filter(e=>!following||following.has(e.projectId))??[];
 const labels={marketplace:t('OpenSea collection matched','Colección de OpenSea contrastada'),artwork:t('Collection art found','Arte de la colección detectado'),
  website:t('Website corroborated','Sitio web corroborado'),x:t('X profile corroborated','Perfil de X corroborado'),
  announcement:t('Published builder update','Actualización publicada del creador'),calendar:t('Published calendar entry','Evento publicado en el calendario')};
 const format=new Intl.DateTimeFormat(es?'es-US':'en-US',{dateStyle:'medium',timeStyle:'short'});
 return <section className="radar-intel" aria-labelledby="radar-intel-heading">
  <header><div><Activity size={17} aria-hidden="true"/><h3 id="radar-intel-heading">{following?t('Followed activity','Actividad de tus seguidos'):t('Latest intelligence','Últimos hallazgos')}</h3></div><span>{t('Source checked','Con fuente')}</span></header>
  {error&&<p className="radar-intel-note">{intel?t('Refresh unavailable. Showing the last loaded activity.','Actualización no disponible. Se muestra la última actividad cargada.'):t('Activity is temporarily unavailable.','La actividad no está disponible temporalmente.')}</p>}
  {!error&&!intel&&<p className="radar-intel-note" role="status">{t('Loading activity…','Cargando actividad…')}</p>}
  {!error&&intel&&!data.length&&<p className="radar-intel-note"><Rss size={14} aria-hidden="true"/>{t('No verified updates in this view yet.','Aún no hay novedades verificadas en esta vista.')}</p>}
  {!error&&intel?.marketplaceCoverage==='pending'&&!following&&<p className="radar-intel-note">{t('OpenSea matches have not been confirmed here yet.','Aún no se han confirmado coincidencias de OpenSea aquí.')}</p>}
  {data.length>0&&<ol>{data.slice(0,expanded?20:3).map(e=>{
   const external=e.href.startsWith('https://'), url=!external&&es?'/es'+e.href:e.href;
   return <li key={e.id}><a href={url} {...(external?{target:'_blank',rel:'noreferrer'}:{})}><span className="radar-intel-event"><strong>{e.name}</strong><small>{labels[e.kind]}{e.title?' · '+e.title:''}</small></span><time dateTime={new Date(e.at).toISOString()}>{format.format(e.at)}</time><ArrowUpRight size={14} aria-hidden="true"/></a></li>;
  })}</ol>}
  {data.length>3&&<button className="radar-intel-more" type="button" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>{expanded?t('Show less','Mostrar menos'):t('More activity','Más actividad')}</button>}
 </section>;
}
