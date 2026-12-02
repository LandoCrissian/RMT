'use client';
import {type ReactNode,useEffect,useRef,useState,useId} from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import {ChevronLeft,ChevronRight,Pause,Play} from 'lucide-react';
import {canAutoAdvance,carouselInterval} from '@/lib/discovery-carousel';
import {usePublicLocale} from './PublicLocaleContext';

type Props={
  kind:keyof typeof carouselInterval;
  title:string;
  action:ReactNode;
  slides:{id:string;content:ReactNode}[];
  empty:ReactNode;
};

export default function DiscoveryCarousel({kind,title,action,slides,empty}:Props){
  const {t}=usePublicLocale(),id=useId();
  const root=useRef<HTMLElement>(null);
  const cooldown=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const [viewport,api]=useEmblaCarousel({loop:slides.length>1,align:'start',duration:24});
  const [selected,setSelected]=useState(0);
  const [pause,setPause]=useState(false);
  const [reduced,setReduced]=useState(true);
  const [visible,setVisible]=useState(false);
  const [pageVisible,setPageVisible]=useState(false);
  const [hover,setHover]=useState(false);
  const [focus,setFocus]=useState(false);
  const [pointer,setPointer]=useState(false);
  const [resting,setResting]=useState(false);
  const [announcement,setAnnouncement]=useState('');
  const liveIndex=Math.min(selected,Math.max(0,slides.length-1));
  const keys=slides.map(slide=>slide.id).join('|');
  function rest(){
    clearTimeout(cooldown.current);
    setResting(true);
    cooldown.current=setTimeout(()=>setResting(false),8500);
  }
  useEffect(()=>{
    const media=window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotion=()=>setReduced(media.matches);
    const syncPage=()=>setPageVisible(document.visibilityState==='visible');
    syncMotion();syncPage();
    media.addEventListener('change',syncMotion);
    document.addEventListener('visibilitychange',syncPage);
    const observer=typeof IntersectionObserver==='undefined'?null:
      new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting&&entry.intersectionRatio>=0.35),{threshold:[0,0.35]});
    if(observer&&root.current)observer.observe(root.current);
    else setVisible(true);
    return ()=>{
      observer?.disconnect(); media.removeEventListener('change',syncMotion);
      document.removeEventListener('visibilitychange',syncPage);clearTimeout(cooldown.current);
    };
  },[]);
  useEffect(()=>{
    if(!api)return;
    const storageKey='rmtRail_'+kind;
    const sync=()=>{
      const index=api.selectedScrollSnap();setSelected(index);
      try{
        if(!history.state?.rmtShowcase&&slides[index]?.id&&history.state?.[storageKey]!==slides[index].id)
          history.replaceState({...history.state,[storageKey]:slides[index].id},'');
      }catch{/* The rail remains usable without history state. */}
    };
    const dragStart=()=>{setPointer(true);clearTimeout(cooldown.current);};
    const dragStop=()=>{setPointer(false);rest();};
    const previous=slides.findIndex(slide=>slide.id===history.state?.[storageKey]);
    api.reInit();
    if(previous>=0)api.scrollTo(previous,true);
    sync();
    api.on('select',sync).on('reInit',sync).on('pointerDown',dragStart).on('pointerUp',dragStop);
    return ()=>{api.off('select',sync).off('reInit',sync).off('pointerDown',dragStart).off('pointerUp',dragStop);};
  },[api,keys,kind]);
  const rotating=canAutoAdvance({count:slides.length,visible:visible&&pageVisible,reducedMotion:reduced,paused:pause,interacting:hover||focus||pointer||resting});
  useEffect(()=>{
    if(!api||!rotating)return;
    const timer=setTimeout(()=>api.scrollNext(),carouselInterval[kind]);
    return ()=>clearTimeout(timer);
  },[api,kind,liveIndex,rotating]);
  function step(direction:-1|1){
    if(!api)return;
    rest();setAnnouncement('');
    if(direction===1)api.scrollNext(reduced);else api.scrollPrev(reduced);
    setAnnouncement(t('Slide {current} of {total}').replace('{current}',String(api.selectedScrollSnap()+1)).replace('{total}',String(slides.length)));
  }
  function toggle(){
    setPause(value=>!value);
  }
  return <section ref={root} className={'fresh-carousel fresh-'+kind} aria-labelledby={id+'-title'} aria-roledescription={t('carousel')}
    onPointerEnter={event=>{if(event.pointerType==='mouse')setHover(true);}} onPointerLeave={event=>{if(event.pointerType==='mouse')setHover(false);}}
    onFocusCapture={()=>setFocus(true)} onBlurCapture={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node|null))setFocus(false);}}>
    <header className="fresh-carousel-heading"><h2 id={id+'-title'}>{title}</h2>{action}
      {slides.length>1&&<div className="fresh-controls" role="group" aria-label={t('Carousel controls')}>
        {!reduced&&<button type="button" onClick={toggle} aria-label={t(pause?'Resume automatic rotation':'Pause automatic rotation')}>
          {pause?<Play size={15} aria-hidden="true"/>:<Pause size={15} aria-hidden="true"/>}
        </button>}
        <button type="button" onClick={()=>step(-1)} aria-label={t('Previous slide')}><ChevronLeft size={18} aria-hidden="true"/></button>
        <button type="button" onClick={()=>step(1)} aria-label={t('Next slide')}><ChevronRight size={18} aria-hidden="true"/></button>
      </div>}
    </header>
    {slides.length?<div ref={viewport} className="fresh-viewport" data-slide-index={liveIndex} data-rotating={rotating}>
      <div className="fresh-track">{slides.map((slide,index)=><div className="fresh-slide" key={slide.id} role="group" aria-roledescription={t('slide')}
        aria-label={t('Slide {current} of {total}').replace('{current}',String(index+1)).replace('{total}',String(slides.length))}
        aria-hidden={index!==liveIndex} inert={index!==liveIndex}>{slide.content}</div>)}</div>
    </div>:empty}
    <span className="sr-only" role="status">{announcement}</span>
  </section>;
}
