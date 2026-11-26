'use client';

import {useEffect,useState} from 'react';
import {Activity,ArrowUpRight,ChevronDown} from 'lucide-react';
import type {RadarEvidence,RadarIntelEvent,RadarMetrics} from '../lib/radar-intelligence';

type Intelligence={data:RadarEvidence[];events:RadarIntelEvent[];timeline?:RadarIntelEvent[];monitoring?:{projectId:string;metrics:RadarMetrics}[];collector?:{at:number;state:'observed'|'waiting'|'delayed'};marketplaceCoverage?:'pending'|'partial'};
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

const batchSize=8;
type FollowScope={kind:'all'}|{kind:'loading'|'guest'|'unavailable'}|{kind:'followed';ids:ReadonlySet<string>};
export function RadarIntelligence({intel,error,es,scope}:{intel:Intelligence|null;error:boolean;es:boolean;scope:FollowScope}){
 const [limit,setLimit]=useState(batchSize);
 const t=(en:string,sp:string)=>es?sp:en;
 const data=scope.kind==='all'?intel?.events??[]:scope.kind==='followed'?(intel?.timeline??intel?.events??[]).filter(e=>scope.ids.has(e.projectId)):[];
 const labels={...lifecycleLabels(es),marketplace:t('Exact contract matched on OpenSea','Contrato exacto identificado en OpenSea'),artwork:t('Collection artwork found on OpenSea','Arte de la colección encontrado en OpenSea'),
  website:t('Reviewed website matched on OpenSea','Sitio web revisado y corroborado en OpenSea'),x:t('Reviewed X profile matched on OpenSea','Perfil de X revisado y corroborado en OpenSea'),
  announcement:t('Published builder update','Actualización publicada del creador'),calendar:t('Published calendar entry','Evento publicado en el calendario')};
 const date=new Intl.DateTimeFormat(es?'es-US':'en-US',{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'});
 const count=new Intl.NumberFormat(es?'es-US':'en-US').format(data.length);
 const summary=scope.kind==='loading'||!intel&&!error&&(scope.kind==='all'||scope.kind==='followed')?t('Loading…','Cargando…'):
  scope.kind==='guest'?t('Sign-in required','Requiere iniciar sesión'):
  scope.kind==='unavailable'||!intel&&error?t('Unavailable','No disponible'):
  error?t('Last loaded','Última carga'):
  data.length===1?t('1 update','1 novedad'):count+' '+t('updates','novedades');
 const note=scope.kind==='guest'?t('Sign in to see activity from the projects you follow.','Inicia sesión para ver la actividad de los proyectos que sigues.'):
  scope.kind==='loading'?t('Loading your followed projects…','Cargando los proyectos que sigues…'):
  scope.kind==='unavailable'?t('Followed projects could not be loaded.','No se pudieron cargar los proyectos que sigues.'):
  error?(intel?t('Refresh unavailable. Showing the last loaded activity.','Actualización no disponible. Se muestra la última actividad cargada.'):t('Activity is temporarily unavailable.','La actividad no está disponible temporalmente.')):
  !intel?t('Loading activity…','Cargando actividad…'):
  !data.length?(scope.kind==='followed'&&!scope.ids.size?t('Follow a project from its mint details to see its activity here.','Sigue un proyecto desde el detalle de su acuñación para ver su actividad aquí.'):t('No sourced updates in this view yet.','Aún no hay novedades con fuente en esta vista.')):null;
 return <details className="radar-intel">
  <summary>
   <Activity size={17} aria-hidden="true"/>
   <strong>{scope.kind==='all'?t('Radar activity','Actividad del radar'):t('Followed activity','Actividad de proyectos seguidos')}</strong>
   <span>{summary}</span><ChevronDown size={15} aria-hidden="true" className="radar-intel-chevron"/>
  </summary>
  {note&&<p className="radar-intel-note" role="status">{note}</p>}
  {!error&&scope.kind==='all'&&intel?.marketplaceCoverage&&<p className="radar-intel-note">
   {intel.marketplaceCoverage==='pending'?t('OpenSea matches have not been confirmed here yet.','Aún no se han confirmado coincidencias de OpenSea aquí.'):
    t('OpenSea coverage is partial. Missing details do not mean a collection is unavailable.','La cobertura de OpenSea es parcial. Que falten datos no significa que una colección no esté disponible.')}
  </p>}
  {!error&&scope.kind==='all'&&intel?.collector?.state==='delayed'&&<p className="radar-intel-note">{t('OpenSea checks are delayed. Existing evidence stays dated.','La consulta de OpenSea está demorada. La evidencia conserva su fecha.')}</p>}
  {data.length>0&&<>
   <p className="radar-intel-note">{t('Recorded matches and published updates. Times in UTC.','Coincidencias registradas y novedades publicadas. Horas en UTC.')}</p>
   <ol>{data.slice(0,limit).map(e=>{
    const external=e.href.startsWith('https://'), url=!external&&es?'/es'+e.href:e.href;
    return <li key={e.id}><a href={url} {...(external?{rel:'noreferrer'}:{})}>
     <span className="radar-intel-event"><strong>{e.title||e.name}</strong><small>{e.title?e.name+' · ':''}{labels[e.kind]}</small></span>
     <time dateTime={new Date(e.at).toISOString()}>{date.format(e.at)}</time><ArrowUpRight size={14} aria-hidden="true"/>
    </a></li>;
   })}</ol>
   {data.length>batchSize&&<div className="radar-intel-actions">
    <span role="status">{t('Showing','Mostrando')} {Math.min(limit,data.length)} {t('of','de')} {count}</span>
    <button className="radar-intel-more" type="button" onClick={()=>setLimit(n=>n>=data.length?batchSize:n+batchSize)}>{limit>=data.length?t('Show fewer updates','Mostrar menos novedades'):t('Show more updates','Mostrar más novedades')}</button>
   </div>}
  </>}
 </details>;
}

export function lifecycleLabels(es:boolean){
 const t=(en:string,sp:string)=>es?sp:en;
 return {configuration:t('Verified public mint terms changed','Cambió la configuración pública verificada'),discovered:t('Added to Radar after contract screening','Añadido al radar tras comprobar el contrato'),
  schedule:t('Public schedule verified on-chain','Horario público verificado en cadena'),
  'mint-open':t('Public mint observed open','Acuñación pública observada abierta'),
  'mint-exhausted':t('Collection reported sold out at check','Colección indicada como agotada al consultar'),
  'mint-observed':t('Finalized mint activity observed','Actividad de acuñación finalizada observada')};
}
export function RadarProjectTimeline({events,es}:{events:RadarIntelEvent[];es:boolean}){
 if(!events.length)return null;
 const t=(en:string,sp:string)=>es?sp:en, date=new Intl.DateTimeFormat(es?'es-US':'en-US',{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'});
 const labels:Record<RadarIntelEvent['kind'],string>={...lifecycleLabels(es),
  marketplace:t('OpenSea contract match','Coincidencia de contrato en OpenSea'),artwork:t('Collection artwork','Arte de la colección'),
  website:t('Website corroborated','Sitio web corroborado'),x:t('X profile corroborated','Perfil de X corroborado'),
  announcement:t('Builder update','Novedad del creador'),calendar:t('Published calendar entry','Evento publicado')};
 return <section className="radar-lifecycle" aria-label={t('Project timeline','Cronología del proyecto')}>
  <strong>{t('Project timeline','Cronología del proyecto')}</strong>
  <small>{t('Evidence recorded in UTC. Activity is not a launch or eligibility guarantee.','Evidencia registrada en UTC. La actividad no garantiza el lanzamiento ni la elegibilidad.')}</small>
  <ol>{events.map(e=>{
   const external=e.href.startsWith('https://');
   return <li key={e.id}><a href={external?e.href:(es?'/es':'')+e.href} {...(external?{rel:'noreferrer'}:{})}>{e.title??labels[e.kind]} <ArrowUpRight size={13} aria-hidden="true"/></a>{e.previousHref&&<a href={e.previousHref} rel="noreferrer">{t('Previous evidence','Evidencia anterior')}</a>}<time dateTime={new Date(e.at).toISOString()}>{date.format(e.at)}</time>{e.changes?.length&&<small>{e.changes.map(v=>({price:t('Price','Precio'),time:t('Schedule','Horario'),cap:t('Wallet cap','Límite por billetera'),fee:t('Fee','Comisión')})[v]).join(' · ')}</small>}</li>;
  })}</ol>
 </section>;
}
