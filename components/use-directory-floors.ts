'use client';
import {useEffect,useState} from 'react';
import {validFloorQuote,type FloorQuote} from '@/lib/directory-floor-label';

export function useDirectoryFloors(enabled:boolean){
 const [snapshot,setSnapshot]=useState<Record<string,FloorQuote>>({});
 const [clock,setClock]=useState(0);
 useEffect(()=>{
  if(!enabled)return;
  let controller:AbortController|undefined,lastLoad=0,hasQuotes=false;
  const load=async()=>{
   const now=Date.now();setClock(now);
   if(now-lastLoad<(hasQuotes?5:1)*60_000)return;
   lastLoad=now;controller?.abort();const request=new AbortController();controller=request;
   try{
    const res=await fetch('/api/discovery/floors',{cache:'no-store',signal:request.signal});
    if(!res.ok)return;
    const data=await res.json();
    if(!data||typeof data!=='object')return;
    const {source,quotes}=data as {source?:unknown;quotes?:unknown};
    const at=Date.now();
    if(request.signal.aborted||source!=='OpenSea'||!quotes||typeof quotes!=='object')return;
    const accepted=Object.entries(quotes).filter(([,q])=>validFloorQuote(q,at));
    hasQuotes=accepted.length>0;
    setSnapshot(Object.fromEntries(accepted) as Record<string,FloorQuote>);
    setClock(at);
   }catch{/* Missing market data does not affect directory browsing. */}
  };
  const show=()=>{if(document.visibilityState==='visible')void load();};
  void load();const interval=window.setInterval(show,60_000);document.addEventListener('visibilitychange',show);
  return()=>{controller?.abort();window.clearInterval(interval);document.removeEventListener('visibilitychange',show);};
 },[enabled]);
 useEffect(()=>{
  if(!enabled||!clock)return;
  const next=Math.min(...Object.values(snapshot).filter(q=>q.expiresAt>clock).map(q=>q.expiresAt));
  if(!Number.isFinite(next))return;
  const timer=window.setTimeout(()=>setClock(Date.now()),Math.max(0,next-Date.now())+5);
  return()=>window.clearTimeout(timer);
 },[enabled,clock,snapshot]);
 return enabled?(projectId:string)=>{const q=snapshot[projectId];return validFloorQuote(q,Math.max(clock,Date.now()))?q:undefined;}:()=>undefined;
}
