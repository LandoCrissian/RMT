'use client';
import React,{useEffect,useState} from 'react';
import {ownerMintLinks} from '../lib/radar-testnet-targets';

export function RadarTestnetScheduling({es}:{es:boolean}){
 const [opened,setOpened]=useState(false);
 const [state,setState]=useState<{links:ReturnType<typeof ownerMintLinks>;error?:boolean}|null>(null);
 useEffect(()=>{
  if(!opened)return;
  const stop=new AbortController();
  setState(null);
  (async()=>{
   try{
    const r=await fetch('/mint-assist/api/scheduling/targets',{method:'POST',cache:'no-store',credentials:'same-origin',
     headers:{'content-type':'application/json'},body:'{}',signal:AbortSignal.any([stop.signal,AbortSignal.timeout(12000)])});
    if(!r.ok)throw Error('unavailable');
    const data=await r.json() as {radarHandoffVersion?:number;targets?:unknown[]}|null;
    if(data?.radarHandoffVersion!==1||!Array.isArray(data.targets))throw Error('unavailable');
    if(!stop.signal.aborted)setState({links:ownerMintLinks(data,es)});
   }catch{if(!stop.signal.aborted)setState({links:[],error:true});}
  })();
  return ()=>stop.abort();
 },[es,opened]);
 return <details className="radar-filter-panel" onToggle={e=>setOpened(e.currentTarget.open)}>
  <summary>{es?'Fases de prueba del propietario':'Owner testnet phases'}</summary>
  {state?.links.length?<ul>{state.links.map(x=><li key={x.href}><a className="button button-outline" href={x.href}>
   {es?'Programar mint':'Schedule mint'} · {x.label} · {x.phase}</a></li>)}</ul>:
   <p role="status">{state===null?(es?'Consultando fases…':'Checking phases…'):state.error?
    (es?'No se pudo consultar el programador.':'The scheduler could not be checked.'):
    (es?'No hay fases de prueba revisadas disponibles.':'No reviewed testnet phases are available.')}</p>}
 </details>;
}
