'use client';
import {useEffect,useState} from 'react';
import {Activity,ArrowUpRight} from 'lucide-react';
import type {PreviewResponse} from '../lib/server/mint-radar-chain-preview';

export function MintRadarChainPreview({es}:{es:boolean}){
 const [sample,setSample]=useState<Extract<PreviewResponse,{status:'unconfirmed'}>|null>(null);
 const [clock,setClock]=useState(0);
 const [disabled,setDisabled]=useState(false);
 useEffect(()=>{
  let active=true,busy=false;
  const abort=new AbortController();
  async function poll(){
   if(!active||busy||document.visibilityState!=='visible')return;
   busy=true;
   try{
    const response=await fetch('/api/mint-radar/chain-preview',{cache:'no-store',signal:abort.signal});
    const result:PreviewResponse=response.ok?await response.json():{status:'unavailable'};
    if(active){
     setClock(Date.now());
     setDisabled(result.status==='disabled');
     setSample(result.status==='unconfirmed'&&Array.isArray(result.events)?result:null);
    }
   }catch{if(active)setSample(null);}
   finally{busy=false;}
  }
  void poll();
  const pollTimer=window.setInterval(poll,10_000);
  const expiryTimer=window.setInterval(()=>{if(document.visibilityState==='visible')setClock(Date.now());},1000);
  const resume=()=>{setClock(Date.now());void poll();};
  document.addEventListener('visibilitychange',resume);
  return ()=>{active=false;abort.abort();window.clearInterval(pollTimer);window.clearInterval(expiryTimer);document.removeEventListener('visibilitychange',resume);};
 },[]);
 if(disabled)return null;
 const recent=sample&&sample.expiresAt>clock&&sample.at<=clock+10_000?sample:null;
 return <section className="radar-chain-preview" aria-labelledby="radar-chain-title">
  <div className="radar-chain-head"><Activity size={16} aria-hidden="true"/><h2 id="radar-chain-title">{es?'Pulso de la red':'Chain pulse'}</h2><span>{es?'Sin confirmar':'Unconfirmed'}</span></div>
  {recent?.events.length?<ul>{recent.events.map(event=><li key={event.slug}>
    <a href={(es?'/es':'')+'/projects/'+event.slug}>{event.name}<ArrowUpRight size={13} aria-hidden="true"/></a>
    <small>{event.kind==='schedule'?(es?'Cambio de fase detectado':'Phase change spotted'):(es?'Actividad de acuñación':'Mint activity')}</small>
   </li>)}</ul>:<p>{recent?(es?'Sin cambios de colecciones revisadas en esta lectura.':'No reviewed changes in this snapshot.'):
    (es?'Sin una lectura reciente de la red. El radar revisado sigue disponible.':'No fresh chain snapshot yet. The reviewed radar is still available.')}</p>}
  <p className="radar-chain-note">{recent&&<><time dateTime={new Date(recent.at).toISOString()}>{new Date(recent.at).toLocaleTimeString(es?'es':'en',{hour:'2-digit',minute:'2-digit',second:'2-digit'})}</time>{' · '}</>}{es?'Señales preliminares. No confirman la fase ni el acceso de tu billetera.':'Early signals only. They don’t confirm phase status or wallet eligibility.'}</p>
 </section>;
}
