'use client';
import {useEffect,useState} from 'react';
import {validFloorQuote,validFloorUsdRate,type FloorQuote,type FloorUsdRate} from '@/lib/directory-floor-label';

export function useDirectoryFloors(enabled:boolean){
 const [snapshot,setSnapshot]=useState<Record<string,FloorQuote>>({});
 const [rate,setRate]=useState<FloorUsdRate|null>(null);
 const [clock,setClock]=useState(0);
 useEffect(()=>{
  if(!enabled)return;
  let controller:AbortController|undefined,lastLoad=0,hasDollars=false;
  const load=async()=>{
   const now=Date.now();setClock(now);
   if(now-lastLoad<(hasDollars?2:1)*60_000)return;
   lastLoad=now;controller?.abort();const request=new AbortController();controller=request;
   try{
    const res=await fetch('/api/discovery/floors',{cache:'no-store',signal:request.signal});
    if(!res.ok)return;
    const data=await res.json();
    if(!data||typeof data!=='object')return;
    const {source,quotes,usdRate}=data as {source?:unknown;quotes?:unknown;usdRate?:unknown};
    const at=Date.now();
    if(request.signal.aborted||source!=='OpenSea'||!quotes||typeof quotes!=='object')return;
    const accepted=Object.entries(quotes).filter(([,q])=>validFloorQuote(q,at));
    const admittedRate=validFloorUsdRate(usdRate,at)?usdRate:null;
    hasDollars=!!admittedRate;
    setRate(admittedRate);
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
  const next=Math.min(rate&&rate.expiresAt>clock?rate.expiresAt:Infinity,...Object.values(snapshot).filter(q=>q.expiresAt>clock).map(q=>q.expiresAt));
  if(!Number.isFinite(next))return;
  const timer=window.setTimeout(()=>setClock(Date.now()),Math.max(0,next-Date.now())+5);
  return()=>window.clearTimeout(timer);
 },[enabled,clock,snapshot,rate]);
 return enabled?(projectId:string)=>{const q=snapshot[projectId],now=Math.max(clock,Date.now());return validFloorQuote(q,now)?{...q,usdRate:validFloorUsdRate(rate,now)?rate:null}:undefined;}:()=>undefined;
}
