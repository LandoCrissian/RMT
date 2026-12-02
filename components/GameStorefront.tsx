'use client';

import {useEffect,useRef,useState,type ReactNode} from 'react';
import {ArrowLeft,ChevronLeft,ChevronRight,Copy,Download,Gamepad2,Images,Maximize2,MessageSquare,Share2,X} from 'lucide-react';
import type {PublicLanguage} from '@/lib/public-locales';

type Panel='overview'|'media'|'updates'|'feedback';
type Capture={src:string;width:number;height:number;alt:string;caption:string};
type Props={lang:PublicLanguage;title:string;version:string;runtime:string;paths:Record<PublicLanguage,string>;canonical:string;
 shareImage:string;gameLabel:string;aboutHeading:string;captures:[Capture,...Capture[]];archiveCaptures?:Capture[];archiveVersion?:string;releaseArchive?:ReactNode;lede:string;summary:string;controls:ReactNode;updates:ReactNode;feedback:ReactNode};
const labels={
 en:{home:'RMT home',play:'Play now',early:'Early development playtest',compatibility:'Free browser playtest · No account or wallet',overview:'Overview',media:'Media',updates:'Updates',feedback:'Feedback',gallery:'Gameplay screenshots',open:'Open screenshot',previous:'Previous screenshot',next:'Next screenshot',close:'Close gallery',share:'Share',native:'Share playtest',copy:'Copy playtest link',copied:'Link copied.',download:'Download share card',back:'Return to the game page',report:'Return and give feedback',full:'Open full-page game',more:'All screenshots',latest:'Latest playtest',archived:'Earlier gameplay captures',releases:'Earlier releases'},
 es:{home:'Inicio de RMT',play:'Jugar ahora',early:'Prueba en fase inicial',compatibility:'Prueba gratuita en el navegador · Sin cuenta ni cartera',overview:'Resumen',media:'Capturas',updates:'Novedades',feedback:'Comentarios',gallery:'Capturas del juego',open:'Abrir captura',previous:'Captura anterior',next:'Captura siguiente',close:'Cerrar galería',share:'Compartir',native:'Compartir la prueba',copy:'Copiar enlace de la prueba',copied:'Enlace copiado.',download:'Descargar imagen para compartir',back:'Volver a la página del juego',report:'Volver y enviar comentarios',full:'Abrir el juego a página completa',more:'Todas las capturas',latest:'Última prueba',archived:'Capturas de versiones anteriores',releases:'Versiones anteriores'}
} as const;
const panels=['overview','media','updates','feedback'] as const;
const readPanel=():Panel=>{
 const name=window.location.hash.slice(1);
 return panels.find(key=>key===name)??'overview';
};

export default function GameStorefront({lang,title,version,runtime,paths,canonical,shareImage,gameLabel,aboutHeading,captures,archiveCaptures=[],archiveVersion,releaseArchive,lede,summary,controls,updates,feedback}:Props){
 const t=labels[lang],other=lang==='en'?'es':'en',[first]=captures;
 const [panel,setPanel]=useState<Panel>('overview'),[playing,setPlaying]=useState(false),[pastHero,setPastHero]=useState(false);
 const [index,setIndex]=useState(0),[notice,setNotice]=useState(''),[canShare,setCanShare]=useState(false),[opened,setOpened]=useState(false);
 const hero=useRef<HTMLElement>(null),game=useRef<HTMLElement>(null),viewer=useRef<HTMLDialogElement>(null),returnFocus=useRef<HTMLElement|null>(null);
 const tabs=useRef<HTMLElement>(null);
 const touch=useRef<{x:number;y:number;id:number}|null>(null),mainPanel=useRef<HTMLElement>(null),wasPlaying=useRef(false);
 const returnPanel=useRef<Panel>('overview');
 const [gallery,setGallery]=useState<Capture[]>(captures);
 const current=gallery[index]??first;
 useEffect(()=>{
  const read=()=>{setPanel(readPanel());};
  read();
  if(window.location.hash&&readPanel()!=='overview')requestAnimationFrame(()=>tabs.current?.scrollIntoView({block:'start'}));
  setCanShare(typeof navigator.share==='function');
  window.addEventListener('hashchange',read);window.addEventListener('popstate',read);
  return()=>{window.removeEventListener('hashchange',read);window.removeEventListener('popstate',read);};
 },[]);
 useEffect(()=>{
  if(playing||!hero.current||!('IntersectionObserver' in window))return;
  const observer=new IntersectionObserver(([entry])=>setPastHero(!entry.isIntersecting&&entry.boundingClientRect.bottom<=0));
  observer.observe(hero.current);
  return()=>observer.disconnect();
 },[playing]);
 useEffect(()=>{
  if(wasPlaying.current&&!playing){mainPanel.current?.focus({preventScroll:true});mainPanel.current?.scrollIntoView({block:'start'});}
  wasPlaying.current=playing;
 },[playing]);
 function select(next:Panel,scroll=true){
  setPanel(next);
  if(location.hash!=='#'+next)history.pushState(history.state,'','#'+next);
  if(scroll)requestAnimationFrame(()=>{tabs.current?.scrollIntoView({block:'nearest'});mainPanel.current?.focus({preventScroll:true});});
 }
 function start(){
  returnPanel.current=panel;setPlaying(true);
  requestAnimationFrame(()=>game.current?.focus());
 }
 function leave(next:Panel){select(next,false);setPlaying(false);}
 function open(items:Capture[],i:number,button:HTMLElement){
  setGallery(items);setIndex(i);returnFocus.current=button;
  if(viewer.current&&!viewer.current.open){viewer.current.showModal();setOpened(true);}
 }
 function step(amount:number){setIndex(value=>(value+amount+gallery.length)%gallery.length);}
 async function copyLink(){
  try{await navigator.clipboard.writeText(canonical);setNotice(t.copied);}catch{setNotice(canonical);}
 }
 async function nativeShare(){
  try{await navigator.share({title,url:canonical});}catch(error){if(!(error instanceof DOMException&&error.name==='AbortError'))await copyLink();}
 }
 function thumbnails(items:Capture[],limit=items.length){
  return <div className="gs-media-track" data-no-swipe-back>
   {items.slice(0,limit).map((item,i)=><figure key={item.src}><button type="button" onClick={e=>open(items,i,e.currentTarget)} aria-label={t.open+': '+item.caption}>
    <img src={item.src} width={item.width} height={item.height} loading="lazy" decoding="async" alt={item.alt}/>
    <Maximize2 size={15} aria-hidden="true"/>
   </button><figcaption>{item.caption}</figcaption></figure>)}
  </div>;
 }
 return <main className="outskirts-page game-storefront" lang={lang}>
  <header className="outskirts-nav">
   <a href={lang==='en'?'/':'/es'}><ArrowLeft size={16} aria-hidden="true"/><img width="27" height="27" src="/icons/rmt-mark-v5.png" alt=""/>{t.home}</a>
   <a href={paths[other]+(panel==='overview'?'':'#'+panel)} hrefLang={other} lang={other}>{other==='es'?'Español':'English'}</a>
  </header>
  {playing ? <section className="outskirts-stage" ref={game} tabIndex={-1} aria-label={gameLabel} data-no-swipe-back>
   <div className="outskirts-game-bar"><strong>{title}</strong><div className="gs-stage-actions"><button className="outskirts-action outskirts-secondary" type="button" onClick={()=>leave(returnPanel.current)} aria-label={t.back}><X size={18} aria-hidden="true"/></button>
   <button className="outskirts-action outskirts-secondary" type="button" onClick={()=>leave('feedback')}><MessageSquare size={17} aria-hidden="true"/>{t.report}</button></div></div>
   <iframe title={gameLabel} src={runtime+'?lang='+lang} sandbox="allow-scripts allow-same-origin allow-downloads allow-modals allow-pointer-lock allow-popups allow-popups-to-escape-sandbox" allow="fullscreen; autoplay" allowFullScreen/>
   <a className="outskirts-stage-fallback" href={runtime+'?lang='+lang}>{t.full}</a>
  </section>:<>
   <section className="gs-hero" aria-labelledby="outskirts-title" ref={hero}>
    <img className="gs-hero-art" src={first.src} width={first.width} height={first.height} alt={first.alt} fetchPriority="high"/>
    <div className="gs-hero-content">
     <p className="gs-kicker"><span>{t.early}</span><span>{version}</span></p>
     <h1 id="outskirts-title">{title}</h1><p className="gs-lede">{lede}</p>
     <div className="gs-actions">
      <button type="button" className="outskirts-action outskirts-primary" onClick={start}><Gamepad2 size={19} aria-hidden="true"/>{t.play}</button>
      <details className="gs-share"><summary><Share2 size={17} aria-hidden="true"/>{t.share}</summary>
       <div className="gs-share-menu">
        {canShare&&<button type="button" onClick={()=>void nativeShare()}><Share2 size={15} aria-hidden="true"/>{t.native}</button>}
        <button type="button" onClick={()=>void copyLink()}><Copy size={15} aria-hidden="true"/>{t.copy}</button>
        <a download href={shareImage}><Download size={15} aria-hidden="true"/>{t.download}</a>
        <span role="status">{notice}</span>
       </div>
      </details>
     </div>
     <small>{t.compatibility}</small>
    </div>
   </section>
   <nav ref={tabs} aria-label={title} className="gs-tabs">
    {panels.map(key=><a key={key} href={'#'+key} aria-current={panel===key?'location':undefined} onClick={e=>{if(!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){e.preventDefault();select(key);}}}>{t[key]}</a>)}
   </nav>
  </>}
  <section ref={mainPanel} className="gs-content" tabIndex={-1} hidden={playing} aria-label={t[panel]}>
   {panel==='overview'&&<>
    <div className="gs-overview"><div><h2>{aboutHeading}</h2><p>{summary}</p></div>{controls}</div>
    <section className="gs-panel" aria-label={t.gallery}><header><h2>{t.gallery}</h2><a href="#media" onClick={e=>{e.preventDefault();select('media');}}><Images size={16} aria-hidden="true"/>{t.more}</a></header>{thumbnails(captures,2)}</section>
    <a className="gs-update-link" href="#updates" onClick={e=>{e.preventDefault();select('updates');}}><strong>{t.latest}</strong> {version}</a>
   </>}
   {panel==='media'&&<section className="gs-panel" aria-label={t.gallery}><header><h2>{t.gallery}</h2><span>{version}</span></header>{thumbnails(captures)}
    {archiveCaptures.length>0&&<details className="gs-archive"><summary>{t.archived}{archiveVersion&&<small>{archiveVersion}</small>}</summary>{thumbnails(archiveCaptures)}</details>}</section>}
   {panel==='updates'&&<section className="gs-panel gs-updates"><header><h2>{t.updates}</h2><span>{version}</span></header>{updates}{releaseArchive&&<details className="gs-archive"><summary>{t.releases}</summary>{releaseArchive}</details>}</section>}
   <section className="outskirts-feedback" id="feedback" hidden={panel!=='feedback'} aria-labelledby="outskirts-feedback-title">{feedback}</section>
  </section>
  {!playing&&panel!=='feedback'&&pastHero&&!opened&&<div className="gs-play-dock"><button className="outskirts-action outskirts-primary" type="button" onClick={start}><Gamepad2 size={18} aria-hidden="true"/>{t.play}</button></div>}
  <dialog ref={viewer} className="gs-viewer" aria-label={t.gallery} data-no-swipe-back onClose={()=>{setOpened(false);touch.current=null;returnFocus.current?.focus({preventScroll:true});}}
   onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();step(e.key==='ArrowLeft'?-1:1);}}}>
   <div className="gs-viewer-bar"><strong>{index+1} / {gallery.length}</strong><button type="button" aria-label={t.close} onClick={()=>viewer.current?.close()}><X size={22} aria-hidden="true"/></button></div>
   <figure onTouchStart={e=>{const p=e.touches[0];touch.current=e.touches.length===1?{x:p.clientX,y:p.clientY,id:p.identifier}:null;}}
    onTouchMove={e=>{if(e.touches.length!==1)touch.current=null;}}
    onTouchCancel={()=>{touch.current=null;}} onTouchEnd={e=>{const first=touch.current;touch.current=null;if(!first||e.touches.length)return;const p=Array.from(e.changedTouches).find(v=>v.identifier===first.id);
      if(p){const dx=p.clientX-first.x,dy=p.clientY-first.y;if(Math.abs(dx)>=55&&Math.abs(dx)>Math.abs(dy)*1.6)step(dx<0?1:-1);}
    }}>
    <img src={opened?current.src:undefined} alt={current.alt} width={current.width} height={current.height}/>
    <figcaption aria-live="polite">{current.caption}</figcaption>
   </figure>
   <nav aria-label={t.gallery}><button type="button" disabled={gallery.length<2} aria-label={t.previous} onClick={()=>step(-1)}><ChevronLeft size={25} aria-hidden="true"/></button>
    <button type="button" disabled={gallery.length<2} aria-label={t.next} onClick={()=>step(1)}><ChevronRight size={25} aria-hidden="true"/></button></nav>
  </dialog>
 </main>;
}
