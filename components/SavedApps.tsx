'use client';
import {useEffect,useState} from 'react';
import {Bookmark,Share2,Check} from 'lucide-react';
import {appCenterPath,listApps} from '@/lib/app-center';
import {appPageAlternates,type PublicLanguage} from '@/lib/public-locales';
import './saved-apps.css';

const key='rmt.saved-apps.v1';
function read(){
 const ids:unknown=JSON.parse(localStorage.getItem(key)??'[]');
 if(!Array.isArray(ids))throw Error('Invalid favorites');
 return listApps().filter(a=>ids.includes(a.slug)).map(a=>a.slug);
}
function useSaved(){
 const [ids,setIds]=useState<string[]>([]);
 const [failed,setFailed]=useState(false);
 useEffect(()=>{
  function sync(){try{setIds(read());setFailed(false);}catch{setFailed(true);}}
  sync();
  window.addEventListener('storage',sync);
  window.addEventListener('pageshow',sync);
  return ()=>{window.removeEventListener('storage',sync);window.removeEventListener('pageshow',sync);};
 },[]);
 function toggle(slug:string){
  try{
   const old=read(),next=old.includes(slug)?old.filter(s=>s!==slug):[...old,slug];
   localStorage.setItem(key,JSON.stringify(next));setIds(next);setFailed(false);
  }catch{setFailed(true);}
 }
 return {ids,toggle,failed};
}
export function AppActions({lang,slug,name}:{lang:PublicLanguage;slug:string;name:string}){
 const es=lang==='es',{ids,toggle,failed}=useSaved(),saved=ids.includes(slug);
 const [message,setMessage]=useState('');
 async function share(){
  const url=String(appPageAlternates(lang,slug).canonical);
  setMessage('');
  try{
   if(navigator.share){await navigator.share({title:name+' · RMT',url});return;}
   await navigator.clipboard.writeText(url);
   setMessage(es?'Enlace copiado':'Link copied');
  }catch(e){if((e as Error).name!=='AbortError')setMessage(url);}
 }
 return <div className="app-actions">
 <button type="button" aria-pressed={saved} onClick={()=>toggle(slug)}>{saved?<Check size={17}/>:<Bookmark size={17}/>}{saved?(es?'Guardada':'Saved'):(es?'Guardar':'Save app')}</button>
 <button type="button" onClick={share}><Share2 size={16}/>{es?'Compartir':'Share'}</button>
 <small role="status">{failed?(es?'No se pudo guardar en este dispositivo.':'Device storage unavailable.'):message||(saved?(es?'En Mi biblioteca de este navegador':'In My Library on this browser'):(es?'Se guarda en este navegador':'Saves to this browser'))}</small>
 </div>;
}
export default function SavedApps({lang,query=''}:{lang:PublicLanguage;query?:string}){
 const {ids}=useSaved(),es=lang==='es';
 const apps=listApps().filter(a=>ids.includes(a.slug)&&a.name.toLowerCase().includes(query.trim().toLowerCase()));
 if(!apps.length)return null;
 return <section className="app-pins"><h2>{es?'Apps guardadas':'Saved apps'} <small>{es?'En este navegador':'On this browser'}</small></h2>
 <div>{apps.map(a=><a href={appCenterPath(lang,a.slug)} key={a.slug}><Bookmark size={15} color={a.color??'#c6ff42'} fill="currentColor"/>{a.name}</a>)}</div></section>;
}
