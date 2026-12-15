'use client';
import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {Check,Compass,Gamepad2,Layers,Orbit,Pause,Play,RotateCcw,Sparkles} from 'lucide-react';
import type {Project} from '@/lib/catalog';
import {poster,readTour,tour,topics,type Topic} from '@/lib/discovery-paths';
import {tileArt} from '@/lib/discovery-highlights';
import {projectCopy} from '@/lib/spanish-project-copy';
import {imageFor} from '@/lib/nft-discovery';
import './discovery-stage.css';
import {illuminate} from './QuickFind';
const motionKey='rmt.motion.v1',progressKey='rmt.tour.4663.v1';
export function useMotion(){
 const [off,pause]=useState(false),[system,reduce]=useState(false);
 useEffect(()=>{
  const m=matchMedia('(prefers-reduced-motion: reduce)');
  const sync=()=>reduce(m.matches);sync();m.addEventListener('change',sync);
  try{pause(localStorage.getItem(motionKey)==='off')}catch{}
  return()=>m.removeEventListener('change',sync);
 },[]);
 return {off:off||system,system,flip:()=>{pause(!off);try{localStorage.setItem(motionKey,off?'on':'off')}catch{}}};
}
type StageProps={i:number;set:(n:number)=>void;es:boolean;items:Project[];open:(p:Project)=>void;motion:ReturnType<typeof useMotion>};
export function Stage({es,items,open,motion,i,set}:StageProps){
 const t=(a:string,b:string)=>es?b:a;
 const [failed,fail]=useState<string[]>([]);
 const start=useRef<number[]>([]);
 const index=i%items.length,p=items[index];
 if(!p)return null;
 const {image,tint,title,game}=poster(p);
 const src=[image,imageFor(p)].find(s=>s&&!failed.includes(s));
 return <section className="ds-cinema" aria-label={t('Featured projects','Destacados')} style={{'--tone':'var(--cast, '+tint+')'} as CSSProperties}
 onPointerMove={e=>{
  if(motion.off||e.pointerType!=='mouse')return;
  const el=e.currentTarget,box=el.getBoundingClientRect();
  el.style.setProperty('--sx',((e.clientX-box.left)/box.width-.5)*18+'px');
  el.style.setProperty('--sy',((e.clientY-box.top)/box.height-.5)*12+'px');
 }} onPointerLeave={e=>{e.currentTarget.style.removeProperty('--sx');e.currentTarget.style.removeProperty('--sy')}}
 onTouchStart={e=>{const pt=e.touches[0];start.current=[pt.clientX,pt.clientY]}}
 onTouchEnd={e=>{const pt=e.changedTouches[0],dx=start.current[0]-pt.clientX,dy=start.current[1]-pt.clientY;
 if(start.current[0]>24&&Math.abs(dx)>52&&Math.abs(dx)>Math.abs(dy)*2)set((index+Math.sign(dx)+items.length)%items.length)}}>
 <div className={'ds-frame'+(game?' ds-play':'')} key={p.id}>
 {src&&<img className="ds-artwork" referrerPolicy="no-referrer" alt="" fetchPriority="high" draggable={false} src={src} onLoad={e=>illuminate(e.currentTarget)} onError={()=>fail(prev=>[...prev,src])}/>}
 <div className="ds-light" aria-hidden/>
 {!motion.off&&<div className="ds-dust" aria-hidden>{Array.from({length:24},(_,n)=><i key={n} style={{left:(n*37%98)+'%',top:(n*59%96)+'%',animationDelay:-(n%9)+'.'+n%10+'s',animationDuration:7+n%5+'s'}}/>)}</div>}
 <div className="ds-text" aria-live="polite"><div>{game?<Gamepad2 size={17}/>:<Layers size={17}/>}{game?p.name+'  /  '+t('Play','Jugar'):t('Spotlight','Destacado')}</div>
 <h2 className={title.length>20?'ds-long':''}>{title}</h2>
 <p>{p.spotlight?.description??projectCopy(p,'tagline',es?'es':'en')}</p>
 <button className="ex-lime ds-open" onClick={()=>open(p)}>{t('Explore project','Ver proyecto')}</button></div></div>
 <button className="ds-motion" disabled={motion.system} aria-label={motion.system?t('System reduces motion','Movimiento reducido del sistema'):motion.off?t('Enable effects','Activar efectos'):t('Pause effects','Pausar efectos')} onClick={motion.flip}>{motion.off?<Play size={16}/>:<Pause size={16}/>}</button>
 {items.length>1&&<div className="ds-picker">{items.map((v,n)=><button key={v.id} aria-label={t('Feature ','Destacar ')+v.name} aria-pressed={index===n} onClick={()=>set(n)}><img src={tileArt(v)} alt="" loading="lazy" referrerPolicy="no-referrer"/></button>)}</div>}
 </section>
}
export function Tour({projects,es,open,finish,full,initialOpen}:{initialOpen:boolean;projects:Project[];es:boolean;open:(id:string)=>void;finish:()=>void;full:()=>void}){
 const t=(a:string,b:string)=>es?b:a;
 const [state,update]=useState(readTour(null)),[show,expand]=useState(initialOpen),[error,warn]=useState(false);
 const [answer,reveal]=useState(false);
 useEffect(()=>{
  if(!show)return;
  const el=document.getElementById('rmt-explore');
  if(el&&el.getBoundingClientRect().top<0)el.scrollIntoView({block:'start'});
 },[show]);
 useEffect(()=>{try{update(readTour(JSON.parse(localStorage.getItem(progressKey)??'null')))}catch{warn(true)}},[]);
 function store(topic:Topic,done:string[]){
  const s=readTour({topic,done});update(s);reveal(false);
  try{localStorage.setItem(progressKey,JSON.stringify(s));warn(false)}catch{warn(true)}
 }
 const available=topics.filter(k=>tour(projects,k,es).length>0);
 if(!available.length)return null;
 const kind=available.includes(state.topic)?state.topic:available[0];
 const steps=tour(projects,kind,es),done=steps.filter(s=>state.done.includes(s.key));
 const next=steps.find(s=>!state.done.includes(s.key)),N=steps.length;
 const labels={intro:t('Start here','Primeros pasos'),play:t('Games','Juegos'),make:t('Create','Crear')};
 return <section className={'ds-tour'+(show?' expanded':'')}>
 <button className="ds-start" aria-expanded={show} onClick={()=>{expand(!show);reveal(false)}}>
 <span className="ds-orb"><Orbit size={26}/></span>
 <span><b>{show?t('Your tour','Tu recorrido'):done.length===0?t('New to Robinhood Chain?','¿Nuevo en Robinhood Chain?'):next?t('Continue your tour','Continúa tu recorrido'):t('Tour complete','Recorrido completo')}</b>
 <small>{done.length?labels[kind]+' · '+done.length+' / '+N:t('Explore without a wallet','Explora sin cartera')}</small></span>
 <strong>{show?t('Close','Cerrar'):done.length?t('View','Ver'):t('Take a tour','Comenzar')}</strong></button>
 {show&&<div className="ds-inner">
 <div className="ex-tabs">{available.map(k=><button key={k} aria-pressed={kind===k} onClick={()=>{if(kind!==k)store(k,[])}}>{labels[k]}</button>)}</div>
 <div className="ds-progress">{steps.map(s=><i key={s.key} data-done={state.done.includes(s.key)}/>)}</div>
 <div aria-live="polite">{next?<div className="ds-prompt"><h3>{next.question}</h3>
 {!answer?<button className="ex-lime" onClick={()=>reveal(true)}><Sparkles size={17}/>{t('Reveal','Descubrir')}</button>:<>
 <div className="ds-reveal"><img src={next.image} alt=""/><div><b>{next.p.name}</b><small>{next.link.label} · {new URL(next.link.url).hostname}</small></div></div>
 <p>{next.answer}</p><div className="ex-links"><button className="ex-lime" onClick={()=>{store(kind,[...state.done,next.key]);open(next.p.id)}}><Compass size={17}/>{t('View project','Ver proyecto')}</button>
 <button className="ex-link" onClick={()=>store(kind,[...state.done,next.key])}>{t('Got it','Entendido')}</button></div></>}</div>:<>
 <h3><Check size={19}/> {t('You explored','Exploraste')} {N} {t('projects','proyectos')}</h3>
 <div className="ex-links"><button className="ex-lime" onClick={kind==='make'?full:finish}>{kind==='make'?t('Open Creator Studio','Abrir estudio'):t('See saved projects','Ver guardados')}</button></div></>}</div>
 <div className="ds-foot"><small>{error?t('Progress lasts until you leave.','Avance temporal.'):t('This tour saves progress on this browser. Switching tours resets it.','El avance se guarda en este navegador. Cambiar de recorrido lo reinicia.')}</small>
 <button onClick={()=>store(kind,[])}><RotateCcw size={16}/>{t('Reset','Reiniciar')}</button></div>
 </div>}</section>
}
