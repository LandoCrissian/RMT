import {useEffect,useState,type ReactNode} from 'react';
import {AudioLines,Check,ExternalLink,Network,Settings2,Volume2,VolumeX,RefreshCw,ChevronLeft,ChevronRight} from 'lucide-react';
import {createPortal} from 'react-dom';
import type {Project} from '../lib/catalog';
import {imageFor,newCollections} from '../lib/nft-discovery';
import {grouped,changes,labels,priority,readState,roles,snapshot,updates,type PulseEvent,type Role} from '../lib/discovery-pulse';
import {related} from '../lib/experience';
import type {Live} from './useSources';
import {Pages} from './ExplorePages';
export const stamp=(at:number)=>new Date(at).toISOString().slice(0,16).replace('T',' ')+' UTC';
const baselineKey='rmt.4663.read.v5',roleKey='rmt.4663.role.v5';
export function initialRole():Role{
 try{const v=localStorage.getItem(roleKey) as Role;return roles.includes(v)?v:'all'}catch{return 'all'}
}
const names={
 listing:['New listing','Nueva ficha'],edit:['Profile updated','Perfil actualizado'],game:['Game added','Juego añadido'],post:['Creator update','Actualización'],
 discovered:['Detected by Radar','Detectado en Radar'],schedule:['Mint schedule signal','Señal de horario'], 'mint-observed':['Mint observed','Acuñación detectada'],launch:['Pons V2 launch','Lanzamiento en Pons V2']
};
export function usePulse(live:Live,timeline:unknown[]|undefined,saved:string[],watch:string[]){
 const [role,setRole]=useState<Role>(initialRole),[temporary,warn]=useState(false);
 const [baseline,save]=useState(()=>{
  try{return readState(JSON.parse(localStorage.getItem(baselineKey)||'null'),Date.now())}catch{return null}
 });
 const [sound,audio]=useState(false);
 const projects=live.catalog||[];
 const now=live.now;
 function mark(){
  if(!projects.length)return;
  const state=snapshot(projects,Date.now());save(state);
  try{localStorage.setItem(baselineKey,JSON.stringify(state))}catch{warn(true)}
 }
 useEffect(()=>{
  if(!baseline&&live.catalog)mark();
  function sync(e:StorageEvent){if(e.key===baselineKey&&e.newValue)try{const next=readState(JSON.parse(e.newValue),Date.now());if(next)save(next)}catch{}}
  window.addEventListener('storage',sync);return()=>window.removeEventListener('storage',sync)
 },[!!live.catalog]);
 function personalize(value:Role){
  setRole(value);try{localStorage.setItem(roleKey,value)}catch{warn(true)}
 }
 function chime(enabled=sound){
  if(!enabled)return;
  try{
   const c=new AudioContext(),gain=c.createGain(),wave=c.createOscillator();
   gain.connect(c.destination);wave.connect(gain);wave.frequency.setValueAtTime(620,c.currentTime);
   wave.frequency.exponentialRampToValueAtTime(880,c.currentTime+.11);
   gain.gain.setValueAtTime(.035,c.currentTime);gain.gain.exponentialRampToValueAtTime(.0001,c.currentTime+.18);
   wave.onended=()=>void c.close();wave.start();wave.stop(c.currentTime+.2);
  }catch{audio(false)}
 }
 const ranked=(rows:PulseEvent[])=>rows.sort((a,b)=>priority(b,role,saved,watch)-priority(a,role,saved,watch)||b.at-a.at);
 const recent=updates(live,timeline||[],now);
 const unread=baseline?ranked([...changes(projects,baseline,live.at.catalog!),...recent.filter(e=>e.at>baseline.at)]):[];
 return {role,personalize,baseline,temporary,unread,recent:ranked(recent),mark,sound,chime,toggleSound:()=>{chime(!sound);audio(!sound)},radar:!!timeline};
}
type State=ReturnType<typeof usePulse>;
export function PulseKey({es,state,open}:{es:boolean;state:State;open:()=>void}){
 const root=document.getElementById('pulse-key');
 return root?createPortal(<button aria-label={'Pulse · '+grouped(state.unread).length+(es?' novedades':' new')} onClick={open}><AudioLines size={18}/>Pulse{state.unread.length>0&&<b>{grouped(state.unread).length}</b>}</button>,root):null;
}
type Props={picks:ReturnType<typeof newCollections>;es:boolean;live:Live;state:State;pick:(r:Role)=>void;open:(id:string)=>void;refresh:()=>void;matches:string[];shortcut:()=>void;back:()=>void};
export function Pulse({picks,es,live,state,pick,open,matches,refresh,shortcut,back}:Props){
 const t=(a:string,b:string)=>es?b:a;
 const [tab,select]=useState(state.unread.length?'new':'now');
 const [filter,show]=useState(false);
 const {role,unread,recent,baseline,temporary,mark}=state;
 const projects=live.catalog??[];
 const data=tab==='new'?unread:recent;
 const visible=filter?data.filter(e=>matches.includes(e.pid)||matches.includes(e.contract||'')):data;
 const shown=grouped(visible);
 const [chosen,inspect]=useState('');
 const signal=shown.find(e=>e.id===chosen);
 const presets={all:t('Chain search','Buscar en la red'),tokens:t('Launch hub','Lanzamientos'),defi:'DeFi',collector:t('NFT collections','Colecciones NFT'),player:t('Games','Juegos'),builder:t('Creator Studio','Estudio')};
 const partial=!projects.length||!state.radar||!live.activity||!live.launches;
 function event(e:PulseEvent){
  const p=projects.find(p=>p.id===e.pid);
  const radar=picks.find(v=>v.contract===e.contract);
  const art=p?imageFor(p):radar?.image;
  const n=e.contract?visible.filter(v=>v.contract===e.contract).length:1;
  const inside=<><span className="px-thumb">{art?<img alt="" src={art} onError={ev=>{ev.currentTarget.hidden=true;ev.currentTarget.style.display='none'}}/>:e.kind==='launch'?'P':e.name.slice(0,1).toUpperCase()}</span>
  <span><small>{names[e.kind][Number(es)]}{n>1?' +'+(n-1):''}</small><b>{p?.name||e.name}</b>{e.detail&&<span>{e.detail}</span>}
  <small>{stamp(e.at)}{e.contract?' · '+e.contract.slice(0,6)+'…'+e.contract.slice(-4):''}</small></span><ChevronRight size={17}/></>;
  return <button key={e.id} onClick={()=>e.url?inspect(e.id):open(e.pid)}>{inside}</button>
 }
 if(signal){
  const target=projects.find(p=>p.id===signal.pid)||picks.find(v=>v.projectId===signal.pid);
  const evidence=visible.filter(v=>v.contract===signal.contract&&v.url);
  return <section className="px px-signal">
   <header><button onClick={()=>inspect('')} aria-label={t('Back','Volver')}><ChevronLeft/></button><h2>{signal.name}</h2></header>
   <small>{t('Robinhood Chain · 4663','Red Robinhood · 4663')}</small><code>{signal.contract}</code>
   {target&&<button className="ex-lime" onClick={()=>open(signal.pid)}>{t('View project','Ver proyecto')}<ChevronRight size={16}/></button>}
   <p>{signal.kind==='launch'?t('The contract supplies its name. The launch does not verify its creator.','El contrato indica el nombre. El lanzamiento no verifica al creador.'):t('Radar shows when RMT detected each signal. That can be later than the event. Check the block or address in Blockscout.','Radar muestra cuándo se detectó cada señal. Puede ser después del evento. Revisa el bloque o dirección en Blockscout.')}</p>
   <Pages es={es} className="px-evidence">{evidence.map(v=><a className="ex-link" key={v.id} href={v.url} target="_blank" rel="noreferrer"><span>{names[v.kind][Number(es)]}<small>{stamp(v.at)}</small></span><ExternalLink size={17}/></a>)}</Pages>
  </section>
 }
 return <section className="px">
 <header><button onClick={back} aria-label={t('Back','Volver')}><ChevronLeft/></button><h2>Pulse</h2>
 <button disabled={live.busy} onClick={refresh} aria-label={t('Refresh sources','Actualizar fuentes')}><RefreshCw size={18}/></button>
 <button aria-pressed={tab==='prefs'} onClick={()=>select(tab==='prefs'?'now':'prefs')} aria-label={t('Personalize','Personalizar')}><Settings2 size={19}/></button></header>
 <div className="ex-switch ex-switch-3">{[['new',t('Since last read','Novedades')+(unread.length?' · '+grouped(unread).length:'')],['now',t('Recent','Reciente')],['map',t('Map','Mapa')]].map(([k,n])=><button key={k} aria-pressed={tab===k} onClick={()=>select(k)}>{n}</button>)}</div>
 {tab==='prefs'?<div className="px-settings">
 <h3>{t('What brings you here?','¿Qué buscas?')}</h3>
 <p>{t('Choose your shortcut and home shelf. Pulse puts saved projects first.','Elige tu portada y acceso directo. Pulse prioriza tus guardados.')}</p>
 <div>{roles.map(r=><button key={r} aria-pressed={r===role} onClick={()=>pick(r)}>{labels[r][Number(es)]}{r===role&&<Check size={16}/>}</button>)}</div>
 <section className="px-pref-actions"><button className="ex-link" aria-pressed={state.sound} onClick={state.toggleSound}>{state.sound?<Volume2 size={17}/>:<VolumeX size={17}/>}{t('Save sound · this tab','Sonido · esta pestaña')}</button>
 <button className="ex-lime" onClick={()=>select('now')}>{t('Done','Listo')}</button></section></div>:tab==='map'&&!projects.length?<div className="px-empty" role="status">{live.busy?t('Loading the map…','Cargando mapa…'):<><p>{t('The directory is unavailable.','El directorio no está disponible.')}</p><button className="ex-link" onClick={refresh}>{t('Retry','Reintentar')}</button></>}</div>:tab==='map'?<MapView es={es} projects={projects} open={open} saved={matches}/>:<>
 <div className="px-bar"><button onClick={shortcut}>{presets[role]}<ChevronRight size={16}/></button><button aria-pressed={filter} onClick={()=>show(!filter)}>{t('Saved only','Solo guardados')}</button></div>
 {tab==='new'&&baseline&&<small>{t('Comparing with','Desde')} {stamp(baseline.at)}</small>}
 {partial&&<small className="px-warn" role="status">{live.busy?t('Checking sources…','Consultando…'):t('Unavailable · ','Sin datos · ')+[!projects.length&&t('Directory','Directorio'),!state.radar&&'Radar',!live.activity&&'RMT',!live.launches&&'Pons'].filter(Boolean).join(' / ')}</small>}
 {shown.length?<Pages key={tab+role+filter} es={es} kind="list" className="px-rows">{shown.map(event)}</Pages>:
 <div className="px-empty"><AudioLines/><h3>{filter?t('No matching saved items','Sin coincidencias guardadas'):tab==='new'?t('No changes detected since your last read','Sin cambios detectados desde la última lectura'):t('No recent records available','Sin registros recientes disponibles')}</h3>
 <button className="ex-link" onClick={()=>filter?show(false):select(tab==='new'?'now':'map')}>{filter?t('Show all','Mostrar todo'):tab==='new'?t('View recent activity','Ver actividad reciente'):t('Explore map','Explorar mapa')}</button></div>}
 {tab==='new'&&!!unread.length&&!filter&&<button className="ex-lime" disabled={partial||live.busy} onClick={()=>{mark();state.chime()}}><Check size={17}/>{t('Mark all as read','Marcar todo como leído')}</button>}
 <details><summary>{t('Coverage and sources','Cobertura y fuentes')}</summary>
 <p>{t('Recent shows available records from the last seven days. A first visit starts your comparison here. RMT compares directory listings on this browser. Catalog times are checks. Radar records detection times and can include unreviewed contracts. Pons shows up to eight launches across 8,192 finalized blocks. Gaps are possible between visits.','Reciente muestra registros disponibles de los últimos siete días. La primera visita inicia la comparación local. Las horas del directorio indican consultas. Radar muestra detecciones sin revisar. Pons muestra hasta ocho lanzamientos en 8192 bloques finalizados. Puede haber lagunas entre visitas.')}</p>
 {live.launches&&<small>Pons · {live.launches.from}–{live.launches.through} · {stamp(live.launches.checked)}</small>}</details></>}
 {temporary&&<p role="status">{t('Browser storage unavailable. Changes are temporary.','Sin almacenamiento. Cambios temporales.')}</p>}</section>
}
function MapView({es,projects,open,saved}:{es:boolean;projects:Project[];open:(id:string)=>void;saved:string[]}){
 const [center,set]=useState(saved.find(id=>projects.some(p=>p.id===id))||projects[0]?.id);
 const p=projects.find(p=>p.id===center)||projects[0];
 const labels:Record<string,string[]>={play:['Games','Juegos'],make:['Creative','Creatividad'],research:['Research','Análisis'],wallet:['Wallets','Carteras'],contract:['NFT contract','Contrato NFT'],category:['Category','Categoría']};
 if(!p)return null;
 const peers=related(p,projects).slice(0,4);
 return <div className="px-map-wrap">
 <select aria-label={es?'Proyecto central':'Center project'} value={p.id} onChange={e=>set(e.target.value)}>{projects.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select>
 <div className="px-map" key={p.id}>
 <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">{peers.map(({p:v},i)=><path key={v.id} d={'M50 50 Q50 '+(i<2?14:86)+' '+(i%2?82:18)+' '+(i<2?17:83)} fill="none" vectorEffect="non-scaling-stroke" stroke="#a8d959" strokeWidth="1.8" strokeDasharray="4 4"/>)}</svg>
 <button className="px-center" onClick={()=>open(p.id)}><img src={imageFor(p)} alt=""/><b>{p.name}</b><small>{es?'Abrir perfil':'Open profile'}</small></button>
 {peers.map(({p:v,reason},i)=><button key={v.id} className={'px-node n'+i} onClick={()=>set(v.id)}><img src={imageFor(v)} alt=""/><b>{v.name}</b><small>{labels[reason][Number(es)]}</small></button>)}</div>
 <small>{!peers.length?(es?'Sin rasgos compartidos.':'No shared features.'):(es?'Toca un vecino para centrarlo. Las líneas indican características compartidas, sin implicar asociación.':'Tap a neighbor to center it. Lines show shared features and imply no partnership.')}</small></div>
}
