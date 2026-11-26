'use client';

import {useEffect,useId,useRef,useState,type ReactNode} from 'react';
import {ArrowRight, ChevronDown, ChevronUp} from 'lucide-react';
import type {Project} from '@/lib/catalog';
import {HOME_ARRIVALS_INITIAL,HOME_ARRIVALS_STEP} from '@/lib/project-discovery';

export default function RecentProjectShelf({projects,now,es,onBrowse,renderProject}:{
  projects:Project[]; now:number; es:boolean; onBrowse:()=>void; renderProject:(p:Project,age:ReactNode)=>ReactNode;
}){
  const id=useId(), list=useRef<HTMLUListElement>(null), title=useRef<HTMLHeadingElement>(null);
  const focusIndex=useRef<number|null>(null);
  const [limit,setLimit]=useState(HOME_ARRIVALS_INITIAL);
  const t=(en:string,sp:string)=>es?sp:en;
  const shown=projects.slice(0,limit), remaining=projects.length-shown.length;
  const expanded=shown.length>HOME_ARRIVALS_INITIAL;
  const next=Math.min(remaining,HOME_ARRIVALS_STEP);
  useEffect(()=>{
    if(focusIndex.current!==null){
      list.current?.children[focusIndex.current]?.querySelector('a')?.focus();
      focusIndex.current=null;
    }
  },[limit]);
  const shortDate=new Intl.DateTimeFormat(es?'es-US':'en-US',{dateStyle:'medium',timeZone:'UTC'});
  function age(project:Project){
    const at=Date.parse(project.listedAt??'');
    const hours=Math.max(0,Math.floor((now-at)/3_600_000));
    return <time dateTime={project.listedAt} title={shortDate.format(at)}>{hours<1?t('Just added','Recién añadido'):t(hours+'h ago','Hace '+hours+' h')}</time>;
  }
  return <section className="fresh-arrivals-shelf" aria-labelledby={id+'-title'}>
    <header className="fresh-carousel-heading">
      <div><h2 id={id+'-title'} ref={title} tabIndex={-1}>{t('New to RMT','Nuevo en RMT')}</h2>
        <p>{projects.length>0?<>{projects.length} {t(projects.length===1?'addition':'additions',projects.length===1?'proyecto añadido':'proyectos añadidos')} <span aria-hidden="true">·</span> {t('Last 48 hours','Últimas 48 horas')}</>:t('Last 48 hours','Últimas 48 horas')}</p>
      </div>
      <button className="fresh-see-all" type="button" onClick={onBrowse}>{t('Browse directory','Ver directorio')}<ArrowRight size={14} aria-hidden="true"/></button>
    </header>
    {shown.length?<ul className="fresh-arrivals-list" id={id+'-list'} ref={list}>
      {shown.map(project=><li key={project.id}>{renderProject(project,age(project))}</li>)}
    </ul>:<p className="discovery-shelf-note">{t('No recent additions yet.','Aún no hay proyectos nuevos.')}</p>}
    {(remaining>0||expanded)&&<div className="fresh-arrivals-actions">
      {remaining>0&&<button type="button" aria-controls={id+'-list'} onClick={()=>{focusIndex.current=shown.length;setLimit(shown.length+next);}}>
        {t('Show '+next+' more','Mostrar '+next+' más')} <ChevronDown size={14} aria-hidden="true"/>
      </button>}
      {expanded&&<button type="button" aria-controls={id+'-list'} onClick={()=>{title.current?.focus();setLimit(HOME_ARRIVALS_INITIAL);}}>
        {t('Show fewer','Mostrar menos')} <ChevronUp size={14} aria-hidden="true"/>
      </button>}
    </div>}
  </section>;
}
