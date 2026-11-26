'use client';
import {useEffect,useState} from 'react';
import { ChevronDown } from 'lucide-react';
import type { PreviewResponse } from '../lib/server/mint-radar-chain-preview';

export function RadarChainPulse({es}:{es:boolean}){
 const [state,setState]=useState<PreviewResponse|null>(null);
 useEffect(()=>{
  const controller=new AbortController();
  let running=false,expiry:number|undefined;
  async function update(){
   if(controller.signal.aborted||running||document.visibilityState!=='visible')return;
   running=true;
   try{
    const res=await fetch('/api/mint-radar/chain-preview',{cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(7500)])});
    const data:PreviewResponse=res.ok?await res.json():{status:'unavailable'};
    if(controller.signal.aborted)return;
    clearTimeout(expiry);
    if(data.status==='unconfirmed'){
     const ms=data.expiresAt-Date.now();
     if(ms<=0||ms>45_000){setState({status:'unavailable'});return;}
     expiry=window.setTimeout(()=>setState({status:'unavailable'}),ms);
    }
    setState(data);
   }catch{/* The prior response expires independently of connectivity. */}
   finally{running=false;}
  }
  const warm=window.setTimeout(update,7000), loop=window.setInterval(update,30_000);
  void update();document.addEventListener('visibilitychange',update);
  return()=>{controller.abort();clearTimeout(expiry);clearTimeout(warm);clearInterval(loop);document.removeEventListener('visibilitychange',update);};
 },[]);
 if(!state||state.status==='disabled')return null;
 const t=(en:string,sp:string)=>es?sp:en;
 return <details className="md-disclosure radar-pulse">
  <summary><strong>{t('Near-tip chain activity','Actividad reciente en cadena')}</strong><ChevronDown size={15} aria-hidden="true"/></summary>
  <div className="md-disclosure-body">
   <p>{t('This preview covers selected public projects. Signals are temporary until the finalized scan catches up and never determine wallet access.','Esta vista cubre proyectos públicos seleccionados. Las señales son temporales hasta la revisión finalizada y no determinan el acceso de una billetera.')}</p>
   {state.status==='unconfirmed'&&state.events.length>0?<ul>{state.events.map(event=><li key={event.slug}><a href={(es?'/es':'')+'/projects/'+event.slug}>{event.name}</a> · {event.kind==='schedule'?t('Unconfirmed schedule update','Cambio de horario sin confirmar'):t('Unconfirmed mint activity','Actividad de acuñación sin confirmar')}</li>)}</ul>:
    <p className="radar-status">{state.status==='unconfirmed'?t('No matching provisional activity in the latest scan.','No hay actividad provisional coincidente en la última consulta.'):t('No fresh two-provider preview available.','No hay una vista reciente de dos proveedores.')}</p>}
  </div>
 </details>;
}
