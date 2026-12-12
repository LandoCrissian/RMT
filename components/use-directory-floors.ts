'use client';
import {useEffect,useState} from 'react';
import {directoryCardUsd,lastKnownUsdRateAge,validLastFloorUsdRate,validFloorQuote,validFloorPoint,lastKnownFloorAge,validFloorUsdRate,type FloorPoint,type FloorQuote,type FloorUsdRate} from '@/lib/directory-floor-label';

import {validOffer,type OfferObservation} from '@/lib/directory-offer';

export type ProjectOffer={observation?:OfferObservation;usd?:ReturnType<typeof directoryCardUsd>};
export function useDirectoryFloors(enabled:boolean){
 const [snapshot,setSnapshot]=useState<Record<string,FloorQuote>>({});
 const [offers,setOffers]=useState<Record<string,OfferObservation>>({});
 const [past,setPast]=useState<Record<string,FloorPoint>>({});
 const [rate,setRate]=useState<FloorUsdRate|null>(null);
 const [lastRate,setLastRate]=useState<FloorUsdRate|null>(null);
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
    const {source,quotes,offers,usdRate,lastKnown,lastUsdRate}=data as {source?:unknown;quotes?:unknown;offers?:unknown;usdRate?:unknown;lastKnown?:unknown;lastUsdRate?:unknown};
    const at=Date.now();
    if(request.signal.aborted||source!=='OpenSea'||!quotes||typeof quotes!=='object')return;
    const accepted=Object.entries(quotes).filter(([,q])=>validFloorQuote(q,at));
    const admittedRate=validFloorUsdRate(usdRate,at)?usdRate:null;
    hasDollars=!!admittedRate;
    setOffers(Object.fromEntries(Object.entries(offers&&typeof offers==='object'?offers:{}).filter(([,q])=>validOffer(q,at))) as Record<string,OfferObservation>);
    setRate(admittedRate);
    setLastRate(validLastFloorUsdRate(lastUsdRate,at)?lastUsdRate:null);
    setPast(Object.fromEntries(Object.entries(lastKnown&&typeof lastKnown==='object'?lastKnown:{}).filter(([,p])=>validFloorPoint(p,at))) as Record<string,FloorPoint>);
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
  const next=Math.min(rate&&rate.expiresAt>clock?rate.expiresAt:Infinity,lastRate&&lastRate.observedAt+lastKnownUsdRateAge>clock?lastRate.observedAt+lastKnownUsdRateAge:Infinity,...Object.values(past).map(q=>q.observedAt+lastKnownFloorAge).filter(e=>e>clock),...Object.values(snapshot).filter(q=>q.expiresAt>clock).map(q=>q.expiresAt),...Object.values(offers).filter(q=>q.expiresAt>clock).map(q=>q.expiresAt));
  if(!Number.isFinite(next))return;
  const timer=window.setTimeout(()=>setClock(Date.now()),Math.max(0,next-Date.now())+5);
  return()=>window.clearTimeout(timer);
 },[enabled,clock,snapshot,rate,lastRate,past,offers]);
 const floorFor=enabled?(projectId:string)=>{const q=snapshot[projectId],now=Math.max(clock,Date.now());if(validFloorQuote(q,now))return {...q,stale:false,cents:validFloorUsdRate(rate,now)?rate.centsPerEth:undefined,cardUsd:directoryCardUsd(q,rate,lastRate,now)};
  const p=past[projectId]??q;
  return validFloorPoint(p,now)&&now-p.observedAt<lastKnownFloorAge?{...p,stale:true,cents:p.usdCentsPerEth,cardUsd:directoryCardUsd(p,rate,lastRate,now)}:undefined;}:()=>undefined;
 const offerFor=(id:string):ProjectOffer=>{
  const q=offers[id],now=Math.max(clock,Date.now());
  if(!enabled||!validOffer(q,now))return {};
  const usd=q.kind==='offer'?directoryCardUsd(q,rate,null,now):null;
  return {observation:q,usd};
 };
 return {floorFor,offerFor,quotes:snapshot};
}
