'use client';

import {useEffect} from 'react';
import {isBackSwipe,mobileBackTarget,preferNativeBack,swipeBackEdge,type BackEntry} from '@/lib/mobile-back';

type SafeNavigation={
 currentEntry?:BackEntry|null;
 entries():BackEntry[];
 traverseTo(key:string):{finished:Promise<unknown>};
};
type Candidate={id:number;x:number;y:number;started:number;from:string;target:string;element:Element};
const excludedStart='a,button,input,textarea,select,summary,form,[contenteditable]:not([contenteditable=false]),[role=button],[role=slider],[role=listbox],[role=tablist],table,.fresh-carousel,.spot-viewport,[data-no-swipe-back]';
const editable='input,textarea,select,[contenteditable]:not([contenteditable=false])';

function blocked(start:Element) {
 if(start.closest(excludedStart)||document.activeElement?.matches(editable)||window.getSelection()?.type==='Range')return true;
 // Do not dismiss or bypass a menu, confirmation, or another overlay. The
 // project showcase is itself a navigable screen, so it is the only exception.
 if(document.querySelector('.sidebar-open,[role=dialog][aria-modal=true],dialog[open]:not(.showcase-dialog)'))return true;
 const project=document.querySelector('dialog.showcase-dialog[open]');
 if(project&&!project.contains(start))return true;
 for(let element:Element|null=start;element&&element!==document.body;element=element.parentElement){
  if(element.scrollWidth>element.clientWidth+1&&/^(auto|scroll|overlay)$/.test(getComputedStyle(element).overflowX))return true;
 }
 return false;
}

export default function MobileSwipeBack(){
 useEffect(()=>{
  const nav=(window as unknown as {navigation?:SafeNavigation}).navigation;
  if(!nav||typeof nav.entries!=='function'||typeof nav.traverseTo!=='function')return;
  const standalone=window.matchMedia('(display-mode: standalone)').matches||
    (navigator as Navigator&{standalone?:boolean}).standalone===true;
  if(preferNativeBack(navigator.userAgent,navigator.platform,navigator.maxTouchPoints,standalone))return;
  let candidate:Candidate|null=null,pending=false;
  let release:ReturnType<typeof setTimeout>|undefined;
  const clear=()=>{candidate=null;};
  const begin=(event:TouchEvent)=>{
   clear();
   const touch=event.touches[0], element=event.composedPath()[0];
   if(pending||event.defaultPrevented||event.touches.length!==1||!touch||!(element instanceof Element)
      ||window.innerWidth>1024||(window.visualViewport?.scale??1)>1.05
      ||touch.clientX<swipeBackEdge.start||touch.clientX>swipeBackEdge.end||blocked(element))return;
   const from=nav.currentEntry,target=mobileBackTarget(from,nav.entries(),location.origin);
   if(from&&target)candidate={id:touch.identifier,x:touch.clientX,y:touch.clientY,started:performance.now(),from:from.key,target:target.key,element};
  };
  const move=(event:TouchEvent)=>{
   if(!candidate)return;
   const touch=event.touches[0];
   if(event.touches.length!==1||!touch||touch.identifier!==candidate.id){clear();return;}
   const dx=touch.clientX-candidate.x,dy=Math.abs(touch.clientY-candidate.y);
   if(dx<-10||dy>42||(dy>16&&dy>Math.max(0,dx)*0.8))clear();
  };
  const end=(event:TouchEvent)=>{
   const swipe=candidate;clear();
   const origin=swipe?.element;
   if(!swipe||!origin?.isConnected||blocked(origin)||event.defaultPrevented||event.touches.length||nav.currentEntry?.key!==swipe.from)return;
   const point=Array.from(event.changedTouches).find(touch=>touch.identifier===swipe.id);
   const target=mobileBackTarget(nav.currentEntry,nav.entries(),location.origin);
   if(!point||target?.key!==swipe.target||
      !isBackSwipe(point.clientX-swipe.x,point.clientY-swipe.y,performance.now()-swipe.started))return;
   pending=true;
   const unlock=()=>{pending=false;clearTimeout(release);};
   // Traverse directly to the already verified entry rather than using
   // unqualified history.back(), which can leave the current origin.
   release=setTimeout(unlock,1200);
   try{void nav.traverseTo(target.key).finished.then(unlock,unlock);}catch{unlock();}
  };
  const options={passive:true,capture:true} as const;
  window.addEventListener('touchstart',begin,options);
  window.addEventListener('touchmove',move,options);
  window.addEventListener('touchend',end,options);
  window.addEventListener('touchcancel',clear,options);
  window.addEventListener('pagehide',clear);
  window.addEventListener('popstate',clear);
  return ()=>{
   window.removeEventListener('touchstart',begin,options);
   window.removeEventListener('touchmove',move,options);
   window.removeEventListener('touchend',end,options);
   window.removeEventListener('touchcancel',clear,options);
   window.removeEventListener('pagehide',clear);
   window.removeEventListener('popstate',clear);
   clearTimeout(release);
  };
 },[]);
 return null;
}
