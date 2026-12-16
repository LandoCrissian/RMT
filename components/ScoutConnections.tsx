'use client';
import {useState} from 'react';
import {Bookmark,BookmarkCheck,Link as LinkIcon,Network,Search} from 'lucide-react';
import {afterMint,relatedCollections,type RecordItem,type AddressWatch} from '@/lib/scout-feed';
import './scout-connections.css';

type Group=ReturnType<typeof relatedCollections>[number];
const display=(v:string)=>v.slice(0,7)+'…'+v.slice(-5);
const time=(at:number)=>new Date(at).toISOString().slice(5,16).replace('T',' ')+' UTC';
const explorer='https://robinhoodchain.blockscout.com/';
const text=(es:boolean)=>(en:string,spanish:string)=>es?spanish:en;

// Symmetric tiles let visitors recognize specific addresses. They are
// decorative and never substitute for displaying the address itself.
export function AddressArt({value}:{value:string}){
 const key=value.slice(2).toLowerCase();
 let seed=2166136261;
 for(const ch of key)seed=Math.imul(seed^ch.charCodeAt(0),16777619)>>>0;
 const hue=seed%360;
 const pattern=Array.from({length:15},(_,i)=>{
  seed=Math.imul(seed^(seed>>>15),2246822519)>>>0;
  return i===7?12:seed%16;
 });
 const pixels=Array.from({length:25},(_,i)=>pattern[Math.floor(i/5)*3+Math.min(i%5,4-i%5)]);
 return <svg className="sr-tile" viewBox="0 0 64 64" aria-hidden="true">
  <rect width="64" height="64" rx="15" fill={'hsl('+hue+' 38% 21%)'}/>
  {pixels.map((c,i)=>c<4?null:<rect key={i} x={8+10*(i%5)} y={8+10*Math.floor(i/5)} width={8} height={8} rx={c%3+1} fill={'hsl('+((hue+(c<10?0:42))%360)+' 82% '+(c<10?68:81)+'%)'}/>)}
 </svg>;
}
export function OwnerReading({row,match,es,show}:{row:RecordItem;match?:Group;es:boolean;show:(key:string)=>void}){
 const t=text(es),owner=row.owner;
 if(!owner?.address||!match)return null;
 return <section className="sr-signal">
  <button onClick={()=>show('owner-'+match.address)}>
   <AddressArt value={match.address}/><span><small>{t('Reported owner','Titular declarado')}</small>
    <b>{display(match.address)}</b>
    <span>{match.members.length>1?match.members.length+' '+t('linked contracts','contratos vinculados'):t('View or follow address','Ver o seguir dirección')}</span>
   </span><Network size={20}/></button>
  <small><a href={explorer+'block/'+owner.block} target="_blank" rel="noopener noreferrer">#{owner.block}</a> · {time(owner.at)}</small>
 </section>;
}
type Options={groups:Group[];rows:RecordItem[];es:boolean;address?:string;busy:boolean;delayed:boolean;
 show:(key:string)=>void;save:(list:AddressWatch[])=>boolean;watches:AddressWatch[];retry:()=>void};
export default function ScoutConnections({groups,rows,es,address,busy,delayed,show,save,watches,retry}:Options){
 const t=text(es);
 const [needle,search]=useState(''),[scope,setScope]=useState('shared'),[limit,more]=useState(12),[notice,say]=useState('');
 const query=needle.trim().toLowerCase();
 const selected=groups.find(g=>g.address===address);
 const readings=rows.filter(r=>r.owner).length;
 const following=scope==='following';
 const pool=groups.filter(g=>following?!!g.watch:scope==='all'?g.members.length>0:g.members.length>1);
 const matched=pool.filter(g=>!query||g.address.includes(query)||g.members.some(m=>m.name.toLowerCase().includes(query)||m.contract?.includes(query)));
 const note=t('An owner address can change or belong to a shared service. It cannot prove who created a collection.','La dirección puede cambiar o pertenecer a un servicio compartido. No identifica al creador.');
 const total=rows.filter(r=>r.steps.some(s=>s.kind==='discovered')).length;
 const summary=total?t('Contracts checked','Contratos revisados')+' · '+readings+' / '+total:t('Waiting for checks','Esperando datos');
 function update(group:Group,ack=false){
  const rest=watches.filter(w=>w.address!==group.address);
  const removing=!!group.watch&&!ack;
  if(!removing&&rest.length>=40){say(t('Unfollow an address to make room.','Deja de seguir una dirección para hacer espacio.'));return}
  const known=[...new Set([...(group.watch?.known??[]),...group.members.map(m=>m.contract!)])].slice(-3100);
  if(save(removing?rest:[{address:group.address,since:Date.now(),known},...rest])){
   say(removing?t('Address removed.','Dirección eliminada.'):t('Saved on this device.','Guardado en este dispositivo.'));
  }else say(t('Could not save on this device.','No se pudo guardar en este dispositivo.'));
 }
 async function share(){
  try{await navigator.clipboard.writeText(location.href);say(t('Link copied.','Enlace copiado.'))}catch{say(location.href)}
 }
 const empty=<div className="sr-empty"><p>{busy?t('Reading the latest checks…','Consultando datos…'):
  delayed?t('Owner checks are delayed. Saved addresses stay on this device.','Las consultas están demoradas. Las direcciones siguen guardadas.'):
  following&&!watches.length?t('Open a reported address and choose Follow address.','Abre una dirección y elige Seguir dirección.'):
  query?t('No matching addresses in this view.','Sin coincidencias en esta vista.'):
  t('No shared address in the available checks yet. Coverage grows in batches.','Aún no hay coincidencias. Se revisan más contratos por lotes.')}</p>
  {!busy&&<button onClick={retry}>{t('Refresh checks','Actualizar datos')}</button>}</div>;
 if(address)return <article className="sr-wrap">
  <button className="sr-back" onClick={()=>show('owners')}><Network size={18}/>{t('All owner matches','Ver coincidencias')}</button>
  <div className="sr-header"><AddressArt value={address}/><div><small>{t('Reported owner','Titular declarado')}</small>
   <h2>{display(address)}</h2></div></div>
  <a className="sr-address" href={explorer+'address/'+address} target="_blank" rel="noopener noreferrer">{address}</a>
  <p>{note}</p>
  {selected?<><div className="sc-buttons">
   <button aria-pressed={!!selected.watch} onClick={()=>update(selected)}>{selected.watch?<BookmarkCheck size={17}/>:<Bookmark size={17}/>}
    {selected.watch?t('Following','Siguiendo'):t('Follow address','Seguir dirección')}</button>
   <button onClick={share}><LinkIcon size={17}/>{t('Copy link','Copiar enlace')}</button></div>
   <small role="status">{notice}</small>
   <small>{t('Follow to see newly matched contracts here on your next visit. Saved in this browser.','Sigue la dirección para ver nuevas coincidencias al volver. Se guarda en este navegador.')}</small>
   <div className="sr-summary">
    <div><strong>{selected.members.length}</strong>{t('Contracts','Contratos')}</div>
    <div><strong>{selected.mints}</strong>{t('With mints','Con acuñación')}</div>
    <div><strong>{selected.revisions}</strong>{t('Changed after mints','Cambios tras acuñar')}</div>
   </div>
   {!!selected.fresh.length&&<button className="sr-confirm" onClick={()=>update(selected,true)}>{t('Mark new matches seen','Marcar coincidencias vistas')} · {selected.fresh.length}</button>}
   <small>{t('Latest owner() readings within 24 hours. Activity uses available history over 30 days.','Última lectura de owner() en 24 horas. Actividad según el historial disponible de 30 días.')}</small>
   <div className="sr-grid">{selected.members.slice(0,limit).map(row=>{
    const at=row.steps.find(s=>s.kind==='discovered')?.at;
    const mints=row.steps.some(s=>s.kind==='mint-observed');
    const change=row.steps.find(s=>afterMint(row,s));
    const check=row.owner!;
    return <section className="sr-result" key={row.key}>
     <button onClick={()=>show(row.key)}><AddressArt value={row.contract!}/><span>
      {selected.fresh.includes(row)&&<small className="sr-positive">{t('New match','Nueva coincidencia')}</small>}
      <b dir="auto">{row.name}</b>
      <small>{display(row.contract!)}</small>
      {at&&<small>{t('First seen','Primera detección')} · {time(at)}</small>}
      <span>{change?t('Terms changed after mints','Cambios tras acuñar'):mints?t('Mint activity seen','Acuñación detectada'):t('No mint evidence in view','Sin acuñación registrada aquí')}</span>
     </span></button>
     <a href={explorer+'block/'+check.block} target="_blank" rel="noopener noreferrer">owner() · #{check.block} · {time(check.at)}</a>
    </section>;
   })}</div>
   {!selected.members.length&&<p>{t('No recent readings for this saved address.','Sin lecturas recientes de esta dirección guardada.')}</p>}
   {selected.members.length>limit&&<button className="sc-go" onClick={()=>more(limit+12)}>{t('Show more','Ver más')}</button>}
  </>:empty}
 </article>;
 return <section className="sr-wrap">
  <h2>{t('Owner matches','Coincidencias')}</h2>
  <p>{t('Compare the addresses collections report through owner().','Compara colecciones que devolvieron la misma dirección en owner().')} {note}</p>
  <div className="sr-coverage"><span>{summary}</span><span>{delayed?t('Delayed','Con retraso'):t('Last 24 h','Últimas 24 h')}</span></div>
  <div className="sr-meter"><i style={{width:Math.min(100,100*readings/Math.max(1,total))+'%'}}/></div>
  <div className="sc-buttons sr-modes">{[
   ['shared',t('Shared','Comunes'),groups.filter(g=>g.members.length>1).length],
   ['all',t('All','Todas'),groups.filter(g=>g.members.length>0).length],
   ['following',t('Following','Siguiendo'),watches.length]
  ].map(([v,label,n])=><button key={v} aria-pressed={scope===v} onClick={()=>{setScope(String(v));more(12);search('')}}>
   {label} <b>{n}</b></button>)}</div>
  <div className="sc-tools"><label><Search size={17}/><input aria-label={t('Search owner matches','Buscar coincidencias')} type="search" placeholder={t('Name, contract or address','Nombre, contrato o dirección')} value={needle} onChange={e=>{search(e.target.value);more(12)}}/></label></div>
  <div className="sr-grid">{matched.slice(0,limit).map(g=><button className="sr-card" key={g.address} onClick={()=>show('owner-'+g.address)}>
   <AddressArt value={g.address}/><span><b>{display(g.address)}</b><small dir="auto">{g.members.slice(0,3).map(m=>m.name).join(' · ')||t('Saved address','Dirección guardada')}</small>
    <span>{g.members.length} {g.members.length===1?t('contract','contrato'):t('contracts','contratos')} · {g.mints} {t('with mints','con acuñación')}</span>
    {g.fresh.length>0&&<small className="sr-positive">{g.fresh.length} {t('new matches','nuevas coincidencias')}</small>}</span></button>)}</div>
  {!matched.length&&empty}
  {!matched.length&&scope==='shared'&&groups.some(g=>g.members.length>0)&&
   <button className="sr-back" onClick={()=>setScope('all')}>{t('Browse individual addresses','Ver direcciones individuales')}</button>}
  {matched.length>limit&&<button className="sc-go" onClick={()=>more(limit+12)}>{t('Show more','Ver más')}</button>}
 </section>;
}
