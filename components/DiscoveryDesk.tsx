'use client';
import {useState,useEffect} from 'react';
import {ChevronDown,ChevronUp,Plus,X,RefreshCw,SlidersHorizontal,Check,Search} from 'lucide-react';
import type {Project} from '@/lib/catalog';
import {imageFor,destinations,game,pinned} from '@/lib/nft-discovery';
import {lineup,poster} from '@/lib/discovery-paths';
import {Pages} from './ExplorePages';
import './discovery-desk.css';
import {ExperienceLab} from './ExperienceLab';

import {FeedHealth} from './FeedHealth';
import type {Live} from './useSources';
type Trial='guided'|'plain';
type Result={count:number;saves:number};
const storage='rmt.lab.spotlights.v1';
export function useLab(enabled:boolean,saved:string[]=[]){
 const [counts,record]=useState<{views:Record<string,number>;days:string[];before:string[]}|null>(null);
 const [ids,order]=useState<string[]>([]),[failed,error]=useState(false);
 const [variant,set]=useState<Trial|null>(null),[seen,remember]=useState<string[]>([]),[before,baseline]=useState<string[]>([]);
 const [results,finish]=useState<Partial<Record<Trial,Result>>>({});
 useEffect(()=>{
  if(!enabled)return;
  try{const v=JSON.parse(localStorage.getItem(storage)??'[]');if(Array.isArray(v))order(v.filter(i=>typeof i==='string').slice(0,6))}catch{error(true)}
 },[enabled]);
 function save(next:string[]){
  if(!enabled)return;
  try{localStorage.setItem(storage,JSON.stringify(next));order(next);error(false);return true}catch{error(true);return false}
 }
 function visit(id:string){
  const day=new Date().toISOString().slice(0,10);
  if(enabled)record(c=>c?{...c,days:[...new Set([...c.days,day])],views:{...c.views,[id]:(c.views[id]||0)+1}}:null);
  if(enabled&&variant)remember(v=>v.includes(id)?v:[...v,id])}
 const current={count:seen.length,saves:saved.filter(v=>!before.includes(v)).length};
 function start(k:Trial){if(!enabled||variant)return;set(k);remember([]);baseline([...saved])}
 function stop(){if(variant){finish({...results,[variant]:current});set(null);remember([]);baseline([])}}
 return {counts,measure:()=>record(counts?null:{views:{},days:[],before:[...saved]}),ids,failed,save,variant,start,stop,visit,current,results,clear:()=>finish({})};
}
type Lab=ReturnType<typeof useLab>;
type Metrics={through:number|null;ranked:number|null;at:number|null;candidates:number|null;prices:number|null;bids:number|null;limited:boolean};
export function ProjectCheck({projects,es,open,edit=false}:{projects:Project[];es:boolean;open:(p:Project)=>void;edit?:boolean}){
 const [q,search]=useState(''),[group,choose]=useState('all');
 const t=(a:string,b:string)=>es?b:a;
 const rows=projects.map(p=>{
  const links=destinations(p),games=links.filter(l=>game(l.type)),address=pinned.get(p.id)?.contract;
  const gate=games.some(l=>!/wallet|holder|free chips|on OpenSea/i.test(l.type??''));
  const missing=!imageFor(p)||!links.length;
  return {p,links,address,gate,missing};
 });
 const matches=rows.filter(({p,gate,missing,address})=>(group==='all'||(group==='gate'?gate:group==='gaps'?missing:!address))&&p.name.toLowerCase().includes(q.trim().toLowerCase()));
 return <div className="dd-check">
 <label className="dd-search"><Search size={17}/><input type="search" aria-label={t('Find listing','Buscar ficha')} placeholder={t('Find listing','Buscar ficha')} value={q} onChange={e=>search(e.target.value)}/></label>
 <select aria-label={t('Review filter','Filtro de revisión')} value={group} onChange={e=>choose(e.target.value)}>
 {[[t('All listings','Todas las fichas'),'all'],[t('Game access unspecified','Acceso a juegos sin indicar'),'gate'],[t('Missing artwork or links','Faltan imágenes o enlaces'),'gaps'],[t('No pinned NFT contract','Sin contrato NFT asociado'),'address']].map(([label,k])=><option key={k} value={k}>{label}</option>)}
 </select>
 <Pages key={group+q} className="dd-list" es={es}>{matches.map(({p,links,gate,missing,address})=><button className="dd-item" key={p.id} onClick={()=>open(p)}>
 <img alt="" src={imageFor(p)}/><span><b>{p.name}</b><small>{links.length} {t('links','enlaces')}{address?' · NFT':''}{gate?' · '+t('Check access','Revisar acceso'):''}{missing?' · '+t('Check assets','Revisar recursos'):''}</small></span>
 <strong>{edit?t('Edit','Editar'):t('View','Ver')}</strong></button>)}</Pages>
 {!matches.length&&<p>{t('No matching listings.','Sin coincidencias.')}</p>}</div>
}
export function DiscoveryDesk({es,projects,lab,metrics,busy,reload,open,exit,live,radarAt,review,saved}:{live:Live;radarAt?:number;review:()=>void;es:boolean;projects:Project[];lab:Lab;saved:string[];metrics:Metrics;busy:boolean;reload:()=>void;open:(p:Project)=>void;exit:()=>void}){
 const t=(a:string,b:string)=>es?b:a;

 const [view,show]=useState(lab.variant?'test':'health'),[q,search]=useState(''),[draft,set]=useState<string[]|null>(null);
 const current=lineup(projects,lab.ids),list=draft===null?current:draft.flatMap(id=>projects.filter(p=>p.id===id));
 const ids=list.map(p=>p.id);
 const first=list[0],rest=projects.filter(p=>!ids.includes(p.id)&&p.name.toLowerCase().includes(q.trim().toLowerCase()));
 const move=(i:number,j:number)=>{const next=ids.slice();[next[i],next[j]]=[next[j],next[i]];set(next)};
 const site='/'+(es?'es':'')+'#control';
 return <section className="dd" aria-label={t('Control Center','Panel de control')}>
 <div className="dd-head"><SlidersHorizontal size={22}/><h2>{t('Control Center','Panel de control')}</h2><button aria-label={t('Close panel','Cerrar panel')} onClick={exit}><X/></button></div>
 <div className="ex-switch xf-switch">{[['lab','Lab'],['stage',t('Lineup','Portada')],['checks',t('Review','Revisar')],['health',t('Feeds','Datos')],['test',t('Test','Prueba')]].map(([k,v])=><button key={k} aria-pressed={view===k} onClick={()=>show(k)}>{v}</button>)}</div>
 {view==='lab'&&<ExperienceLab projects={projects} es={es} blocked={!!lab.variant}/>}
 {view==='stage'&&<>
 <div className="dd-tools"><small>{t('Preview on this browser','Vista en este navegador')} · {ids.length}/6</small><button onClick={()=>{if(lab.save([]))set(null)}}>{t('Reset','Reiniciar')}</button>
 <button className="ex-lime" disabled={!ids.length||draft===null} onClick={()=>{if(lab.save(ids))exit()}}><Check size={16}/>{t('Apply','Aplicar')}</button></div>
 {lab.failed&&<p role="alert">{t('Unable to save on this browser.','No se pudo guardar.')}</p>}
 <div className="dd-grid"><div>
 {first&&<div className="dd-art"><img alt="" src={poster(first).image}/><b>{poster(first).title}</b></div>}
 {list.map((p,i)=><div className="dd-item" key={p.id}><span>{p.name}</span>
 <button aria-label={t('Move up ','Subir ')+p.name} disabled={!i} onClick={()=>move(i,i-1)}><ChevronUp size={18}/></button>
 <button aria-label={t('Move down ','Bajar ')+p.name} disabled={i===list.length-1} onClick={()=>move(i,i+1)}><ChevronDown size={18}/></button>
 <button aria-label={t('Remove ','Quitar ')+p.name} onClick={()=>set(ids.filter(id=>id!==p.id))}><X size={17}/></button></div>)}
 </div><div>{ids.length<6?<><label className="dd-search"><Search size={17}/><input type="search" aria-label={t('Add to lineup','Añadir a portada')} value={q} onChange={e=>search(e.target.value)} placeholder={t('Add to lineup','Añadir a portada')}/></label>
 {(q?rest.slice(0,4):rest.slice(0,2)).map(p=><button className="dd-item" key={p.id} onClick={()=>{set([...ids,p.id]);search('')}}><img src={imageFor(p)} alt=""/><span>{p.name}</span><Plus size={18}/></button>)}
 {!rest.length&&<small>{t('No match','Sin coincidencias')}</small>}</>:<p>{t('Remove a project to add another.','Quita un proyecto para añadir otro.')}</p>}</div></div></>}
 {view==='checks'&&<ProjectCheck projects={projects} es={es} open={open}/>}
 {view==='health'&&<>
 <div className="dd-tools"><b>{t('Public data','Datos públicos')}</b><button className="ex-link" disabled={busy} onClick={reload}><RefreshCw size={15}/>{t('Check activity','Ver actividad')}</button></div>
 <div className="ex-metrics">{[[projects.length,t('Listings','Fichas')],[metrics.ranked,t('Active NFTs','NFT activos')],[metrics.candidates,t('Radar picks','En Radar')],[metrics.prices,t('Current floors','Precios vigentes')]].map(([n,label])=><div key={label}><b>{n??'—'}</b><small>{label}</small></div>)}</div>
 <p>{t('Collections with a current bid','Colecciones con oferta vigente')} · {metrics.bids??'—'}</p>
 <p>{metrics.limited?t('Activity checks paused after a provider rate limit.','Consultas pausadas por límite del proveedor.'):metrics.through&&metrics.at?t('4,096 finalized blocks through ','4096 bloques finalizados hasta ')+metrics.through+' · '+new Date(metrics.at).toISOString().slice(0,16).replace('T',' ')+' UTC':t('No fresh activity window.','Sin muestra reciente.')}</p>
 <FeedHealth es={es} live={live} radarAt={radarAt} review={review}/>
 <small>{t('Active counts reviewed collections with transfer activity. Radar picks await review. Floors count visible quotes.','Actividad en colecciones revisadas. Los candidatos de Radar están pendientes. Los precios corresponden a cotizaciones visibles.')}</small></>}
 {view==='test'&&<>
 <details className="px-study"><summary>{t('Project attention · current tab','Atención por proyecto · esta pestaña')}</summary>
 <p>{t('Count your project opens and new saves here. Closing or reloading clears the counts.','Cuenta tus visitas y nuevos guardados. Al cerrar o recargar se borra todo.')}</p>
 <button className="ex-link" onClick={lab.measure}>{lab.counts?t('Stop and clear','Parar y borrar'):t('Start counting','Iniciar conteo')}</button>
 {lab.counts&&<><p>{lab.counts.days.length} {t('active days (UTC)','días activos (UTC)')} · {saved.filter(v=>!lab.counts!.before.includes(v)).length} {t('new saves retained','nuevos guardados')}</p>
 {Object.entries(lab.counts.views).sort((a,b)=>b[1]-a[1]).map(([id,n])=><small key={id}>{projects.find(p=>p.id===id)?.name} · {n} {t('opens','visitas')}</small>)}</>}</details>
 <h3>{t('Compare two homepages','Comparar dos portadas')}</h3>
 <p>{t('Try finding two projects worth saving. One layout offers the tour. The other leaves you to browse. Only your actions in this tab count. Reloading clears the test.','Busca dos proyectos que quieras guardar. Una versión ofrece un recorrido y otra es libre. Solo se cuentan tus acciones en esta pestaña. Al recargar se borra la prueba.')}</p>
 {(['guided','plain'] as const).map(k=>{
 const result=lab.variant===k?lab.current:lab.results[k];
 return <div className="dd-item" key={k}><span><b>{k==='guided'?t('Guided','Con recorrido'):t('Free browse','Libre')}</b>
 <small>{result?result.count+(result.count===1?t(' project opened · ',' proyecto abierto · '):t(' distinct projects opened · ',' proyectos abiertos · '))+result.saves+(result.saves===1?t(' new save',' guardado nuevo'):t(' new saves',' guardados nuevos')):t('No run yet','Sin datos')}</small></span>
 {lab.variant===k?<button className="ex-lime" onClick={lab.stop}>{t('Finish','Terminar')}</button>:<button disabled={!!lab.variant} className="ex-link" onClick={()=>{lab.start(k);exit()}}>{result?t('Retry','Repetir'):t('Start','Iniciar')}</button>}</div>
 })}
 <button className="ex-link" disabled={!!lab.variant} onClick={lab.clear}>{t('Clear results','Borrar resultados')}</button></>}
 <div className="dd-tools"><small>{t('This browser only','Solo en este navegador')}</small><a href={site} target="_blank" rel="noopener noreferrer">{t('Manage RMT','Administrar RMT')}</a></div>
 </section>
}
