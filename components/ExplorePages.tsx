'use client';
import {Children,useEffect,useRef,useState,type ReactNode} from 'react';
import {ChevronLeft,ChevronRight} from 'lucide-react';
import {pageRange,pageSize} from '@/lib/discovery-paths';
import './explore-pages.css';

export function Pages({children,es,kind='list',className,value,change}:{children:ReactNode;es:boolean;kind?:Parameters<typeof pageSize>[2];className:string;value?:number;change?:(n:number)=>void}){
 const [local,go]=useState(0),[size,resize]=useState(4);
 const start=useRef<[number,number]|null>(null);
 const items=Children.toArray(children);
 useEffect(()=>{
  const fit=()=>resize(pageSize(window.innerWidth,window.innerHeight,kind));
  fit();window.addEventListener('resize',fit);return()=>window.removeEventListener('resize',fit);
 },[kind]);
 const range=pageRange(items.length,size,value??local);
 function move(i:number){
  if(i<0||i>range.last)return;
  (change??go)(i);
 }
 return <div className="ep" onTouchStart={e=>{const t=e.touches[0];start.current=e.touches.length===1?[t.clientX,t.clientY]:null}}
 onTouchEnd={e=>{const pos=start.current;start.current=null;if(!pos)return;
 const t=e.changedTouches[0],x=pos[0]-t.clientX,y=pos[1]-t.clientY;
 if(Math.abs(x)>60&&Math.abs(x)>2*Math.abs(y))move(range.current+Math.sign(x));}}>
 {range.last>0&&<div className="ep-bar">
 <span aria-live="polite">{range.start+1}–{range.end} {es?'de':'of'} {items.length}</span>
 <button type="button" disabled={!range.current} aria-label={es?'Página anterior':'Previous page'} onClick={()=>move(range.current-1)}><ChevronLeft size={18}/></button>
 <select aria-label={es?'Elegir página':'Choose page'} value={range.current} onChange={e=>move(+e.target.value)}>
 {Array.from({length:range.last+1},(_,i)=><option key={i} value={i}>{i+1} / {range.last+1}</option>)}</select>
 <button type="button" disabled={range.current===range.last} aria-label={es?'Página siguiente':'Next page'} onClick={()=>move(range.current+1)}><ChevronRight size={18}/></button>
 </div>}
 <div className={className} key={range.current}>{items.slice(range.start,range.end)}</div>
 </div>;
}
