import {useEffect,useState} from 'react';
import {acceptMarket,acceptLaunches,catalogRows,fresh,type Sources} from '../lib/discovery-pulse';
export function useSources(){
 const [values,set]=useState<Sources>({}),[at,time]=useState<Partial<Record<keyof Sources,number>>>({});
 const [now,clock]=useState(Date.now),[attempt,retry]=useState(0),[busy,wait]=useState(true);
 useEffect(()=>{
  let cancel:AbortController|undefined,last=0;
  async function run(){
   if(document.hidden||Date.now()-last<30000)return;
   last=Date.now();cancel?.abort();const c=cancel=new AbortController();wait(true);clock(last);
   const timer=setTimeout(()=>c.abort(),26000);
   const paths={catalog:'catalog',activity:'activity?limit=12',market:'discovery/market',launches:'launches'};
   await Promise.all((Object.keys(paths) as (keyof Sources)[]).map(async k=>{
    try{
     const r=await fetch('/api/'+paths[k],{signal:c.signal,cache:'no-store'});
     if(!r.ok)throw Error();
     const data=await r.json() as NonNullable<Sources["launches"]>&{projects:NonNullable<Sources["catalog"]>;items:Sources["activity"];forward:NonNullable<Sources["market"]>},stamp=Date.now();
     const v=k==='catalog'?catalogRows(data.projects):k==='activity'?Array.isArray(data.items)?data.items:null:k==='market'?acceptMarket(data.forward,stamp):acceptLaunches(data,stamp);
     if(!v)throw Error();
     if(cancel===c){set(prev=>({...prev,[k]:v}));time(prev=>({...prev,[k]:stamp}));clock(stamp)}
    }catch{if(cancel===c)set(prev=>({...prev,[k]:undefined}))}
   }));
   clearTimeout(timer);if(cancel===c)wait(false);
  }
  void run();const interval=setInterval(run,300000),tick=setInterval(()=>clock(Date.now()),15000);
  document.addEventListener('visibilitychange',run);
  return()=>{cancel?.abort();cancel=undefined;clearInterval(interval);clearInterval(tick);document.removeEventListener('visibilitychange',run)};
 },[attempt]);
 const active=(k:keyof Sources)=>fresh(at[k],now,600000);
 return {catalog:active('catalog')?values.catalog:undefined,market:active('market')?acceptMarket(values.market||null,now):undefined,launches:active('launches')?acceptLaunches(values.launches,now):undefined,activity:active('activity')?values.activity:undefined,
 at,now,busy,refresh:()=>retry(v=>v+1)};
}
export type Live=ReturnType<typeof useSources>;
