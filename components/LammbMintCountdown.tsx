'use client';
import {useEffect,useState} from 'react';

export function LammbMintCountdown({until,initial,es}:{until:number;initial:number;es:boolean}){
 const [now,setNow]=useState(initial);
 useEffect(()=>{setNow(Date.now());const t=setInterval(()=>setNow(Date.now()),1000);return ()=>clearInterval(t);},[]);
 const seconds=Math.max(0,Math.ceil((until-now)/1000));
 if(!seconds)return <span>{es?'Confirma el estado en la fuente':'Recheck status at source'}</span>;
 const parts=[[Math.floor(seconds/86400),'d'],[Math.floor(seconds/3600)%24,'h'],[Math.floor(seconds/60)%60,'m'],[seconds%60,'s']] as const;
 return <span>{parts.filter(([n,u])=>n>0||u==='s').map(([n,u])=>n+u).join(' ')}</span>;
}
export function LammbMintWarmup(){useEffect(()=>{void fetch('/api/lammb-mint-radar',{cache:'no-store'}).catch(()=>{});},[]);return null;}
