'use client';
import {useEffect,useRef,useState} from 'react';
import {Bookmark,Check,Copy,Search,ChevronRight,Layers3,X,ScanLine} from 'lucide-react';
import {directory,matchDirectory,sections,type Section,type Item} from '@/lib/briefing-directory';
import {ContractArt,DirectoryMenu,DirectoryRows,DirectoryDetail,Related} from './BriefingDirectory';
import {changes,cursor,watches,type Brief,type BriefingData,type Fact,type Watches} from '@/lib/briefing';
import type {PublicLanguage} from '@/lib/public-locales';
import './briefing.css';

const key='rmt.briefing.4663.v1';
const explorer='https://robinhoodchain.blockscout.com/';
const stamp=(at:number)=>new Date(at).toISOString().slice(0,19).replace('T',' ')+' UTC';
const short=(s:string)=>s.slice(0,8)+'…'+s.slice(-6);
function useWatch(){
 const [saved,set]=useState<Watches>({}),[failed,fail]=useState(false),[ready,enable]=useState(false);
 useEffect(()=>{
  function sync(){
   try{set(watches(localStorage.getItem(key)));fail(false);}
   catch{set({});fail(true);}
   enable(true);
  }
  sync();window.addEventListener('pageshow',sync);window.addEventListener('storage',sync);
  return ()=>{window.removeEventListener('pageshow',sync);window.removeEventListener('storage',sync);};
 },[]);
 function update(row:Brief,remove=false){
  try{
   const next=watches(localStorage.getItem(key));
   if(remove)delete next[row.address];
   else next[row.address]=Math.max(cursor(row),next[row.address]??-Infinity);
   localStorage.setItem(key,JSON.stringify(next));set(next);fail(false);
  }catch{fail(true);}
 }
 return {saved,failed,ready,update};
}
function Evidence({fact,es}:{fact:Fact;es:boolean}){
 const title=fact.kind==='pool'?(es?'Fondo registrado en Uniswap v4':'Uniswap v4 pool registered'):
 fact.kind==='launch'?(es?'Lanzamiento en Pons V2':'Launched on Pons V2'):(es?'Venta en Seaport #':'Seaport sale #')+fact.item;
 return <a className="br-fact" target="_blank" rel="noopener noreferrer" href={explorer+'tx/'+fact.tx}>
 <span><strong>{title}</strong><small>{stamp(fact.at)}</small><small>{es?'Bloque':'Block'} {fact.block.toLocaleString(es?'es-ES':'en-US')} · {short(fact.tx)}</small></span>
 </a>;
}
function Summary({row,es}:{row:Brief;es:boolean}){
 if(row.indexed)return <>{row.facts[0]?.pool?'Pons V2 · Uniswap v4':es?'Lanzamiento en Pons V2':'Pons V2 launch'}</>;
 if(!row.project)return <>{row.facts.some(f=>f.kind==='pool')?'Pons V2 · Uniswap v4':es?'Solo nombre y símbolo':'Name and symbol only'}</>;
 return <>{es?'Colección de RMT':'RMT directory collection'}{row.alias!==row.name?' · '+row.alias:''}</>;
}

type Props={lang:PublicLanguage;data:BriefingData;preview?:boolean};
function HistoryNote({row,es}:{row:Brief;es:boolean}){
 if(!row.project)return null;
 return <>{row.archiveThrough!==undefined&&<small>{es?'Historial de la colección hasta el bloque ':'Collection history through block '}{row.archiveThrough.toLocaleString(es?'es-ES':'en-US')}
 {row.archiveThrough<(row.through??0)&&(es?' · Puede haber lagunas en la muestra posterior.':' · The newer sample may have gaps.')}</small>}
 {row.truncated&&<small>{es?'Solo se muestran las últimas 16 ventas registradas.':'Showing the last 16 recorded sales. Earlier changes may be missing.'}</small>}</>;
}
function Discoveries({data,es,choose,preview}:{data:BriefingData;es:boolean;choose:(r:Brief)=>void;preview:boolean}){
 const d=data.discovery;
 if(d===undefined)return null;
 if(!d)return <p>{es?'Datos de Pons no disponibles.':'Pons discovery data unavailable.'}</p>;
 const rows=data.records.filter(r=>r.indexed).sort((a,b)=>b.facts[0].block-a.facts[0].block);
 const status=d.stale?(es?'Sin actualizar':'Delayed'):d.lag?(es?'En proceso':'Catching up'):(es?'Al día al consultar':'At observation');
 return <section className="br-discover">
 <div className="br-section"><b>{es?'Actividad de Pons V2':'Pons V2 activity'}</b><span>{status}</span></div>
 <small>{(es?'Hasta 8 lanzamientos · 8192 bloques hasta ':'Up to 8 launches · 8,192 blocks through ')}{d.through.toLocaleString(es?'es-ES':'en-US')} · {stamp(d.checked)}</small>
 <p>{es?'Nombres declarados por los contratos. RMT no ha verificado a los creadores.':'Names come from the contracts. RMT hasn’t verified the creators.'}</p>
 {rows.slice(0,8).map(r=><button className="br-event" key={r.address} onClick={()=>choose(r)}>
 <span><strong>{r.name}</strong><code>{short(r.address)}</code></span>
 <span><b>{r.facts[0].pool?(es?'Fondo registrado':'Pool registered'):(es?'Lanzamiento':'Launch')}</b>
 <small>{stamp(r.facts[0].at).slice(5,16)} UTC</small></span><ChevronRight size={16}/></button>)}
 {!rows.length&&<small>{es?'Sin registros en el intervalo consultado.':'No records in the scanned interval.'}</small>}
 </section>;
}
export function BriefingShelf({lang}:{lang:PublicLanguage}){
 const {saved,ready,failed,update}=useWatch(),es=lang==='es';
 const [data,setData]=useState<BriefingData|null>(null),[error,setError]=useState(false);
 const active=ready&&Object.keys(saved).length>0;
 useEffect(()=>{
  if(!active)return;
  const c=new AbortController();
  void fetch('/api/discovery/briefing',{signal:c.signal,cache:'no-store'})
   .then(async response=>{
    if(!response.ok)throw Error();
    const value=await response.json() as BriefingData;
    if(!Array.isArray(value?.records))throw Error();
    if(!c.signal.aborted){setData(value);setError(false);}
   }).catch(()=>{if(!c.signal.aborted)setError(true);});
  return ()=>c.abort();
 },[active]);
 if(!active)return null;
 const rows=data?.records.filter(r=>Object.hasOwn(saved,r.address))??[];
 const path=(es?'/es':'')+'/ecosystem#';
 return <div className="br br-shelf">
 <h2>{es?'Contratos seguidos':'Followed contracts'}</h2>
 <p>{es?'En este navegador · Datos recientes y ejemplos históricos':'On this browser · Recent records and historical examples'}</p>
 {failed&&<p role="alert">{es?'Error al guardar.':'Could not save changes.'}</p>}
 {error?<a href={path+'briefing'}>{es?'Datos no disponibles. Abrir buscador':'Data unavailable. Open lookup'}</a>:
 !data?<p role="status">{es?'Cargando…':'Loading…'}</p>:<>
 {Object.keys(saved).filter(a=>!rows.some(r=>r.address===a)).map(a=><a key={a} href={path+a}>{short(a)} · {es?'Consultar archivo':'Check archive'}</a>)}
 {rows.map(r=>{
  const events=changes(r,saved[r.address]);
  return <div className="br-watch" key={r.address}>
   <a href={path+r.address}><b>{r.name}</b> <code>{short(r.address)}</code> <ChevronRight size={16}/></a>
   <small>{r.indexed?'Pons V2 · '+stamp(r.checked!):!r.project?(es?'Referencia del contrato':'Contract reference'):!r.checked?(es?'Ventas en vivo no disponibles':'Live sales data unavailable'):
   (es?'Ventas indexadas hasta el bloque ':'Indexed sales through block ')+r.through+(r.lag?(es?' · En proceso':' · Catching up'):'')}</small>
   <HistoryNote row={r} es={es}/>
   {events.length>0&&<><b>{es?'Nuevos registros':'Newly indexed'} · {events.length}</b>
    {events.map(f=><Evidence key={f.order??f.tx+f.item+f.kind} fact={f} es={es}/>)}
    <button onClick={()=>update(r)}>{es?'Marcar como leído':'Mark as read'}</button></>}
   <button onClick={()=>update(r,true)}>{es?'Dejar de seguir':'Unfollow'}</button>
  </div>;
 })}
 </>}
 </div>;
}
export function ExploreChain({es}:{es:boolean}){
 const [data,set]=useState<BriefingData>(),[failed,error]=useState(false);
 useEffect(()=>{
  const c=new AbortController();
  fetch('/api/discovery/briefing',{cache:'no-store',signal:c.signal}).then(async r=>{
   if(!r.ok)throw Error();const result=await r.json() as BriefingData;
   if(!Array.isArray(result?.records))throw Error();if(!c.signal.aborted)set(result);
  }).catch(()=>{if(!c.signal.aborted)error(true)});
  return()=>c.abort();
 },[]);
 return data?<Briefing lang={es?'es':'en'} data={data}/>:failed?<a className="ex-link" href={(es?'/es':'')+'/ecosystem#briefing'}>{es?'Abrir el buscador':'Open ecosystem search'}</a>:<p role="status">{es?'Consultando…':'Loading…'}</p>;
}
export default function Briefing({lang,data,preview=false}:Props){
 const es=lang==='es',t=(en:string,sp:string)=>es?sp:en;
 const base=es?'/es':'';
 const input=useRef<HTMLInputElement>(null);
 const [query,search]=useState(''),[message,say]=useState('');
 const {saved,failed,ready,update}=useWatch();
 const [tab,setTab]=useState(false),[page,turn]=useState(0);
 const [category,group]=useState<Section>(),[details,show]=useState(''),[savedGuides,pins]=useState<string[]>([]),[pinError,setPinError]=useState(false);
 const storage='rmt.guides.4663.v1';
 useEffect(()=>{
  function refresh(){
   try{const ids=JSON.parse(localStorage.getItem(storage)??'[]');if(!Array.isArray(ids))throw Error();
    pins(ids.filter(id=>typeof id==='string'));}catch{setPinError(true);}
  }
  refresh();window.addEventListener('storage',refresh);return()=>window.removeEventListener('storage',refresh);
 },[]);
 function toggleGuide(id:string){
  const next=savedGuides.includes(id)?savedGuides.filter(v=>v!==id):[id,...savedGuides];
  try{localStorage.setItem(storage,JSON.stringify(next));pins(next);setPinError(false);}catch{setPinError(true);}
 }
 const [extra,remember]=useState<Brief[]>([]);
 const list=[...data.records,...extra.filter(v=>!data.records.some(r=>r.address===v.address))],followed=list.filter(r=>Object.hasOwn(saved,r.address));
 async function archive(address:string){
  say(t('Checking archive…','Consultando archivo…'));
  try{
   const res=await fetch('/api/discovery/briefing?address='+encodeURIComponent(address),{cache:'no-store'});
   if(!res.ok)throw Error();
   const {record}=await res.json() as {record:Brief|null};
   if(record?.indexed&&record.address===address){
    remember(old=>[record,...old.filter(r=>r.address!==address)]);say('');
   }else say(t('No archived launch found.','No se encontró el lanzamiento en el archivo.'));
  }catch{say(t('Archive unavailable.','Archivo no disponible.'));}
 }
 const items=directory(list,data.builders??[],es);
 const pinned=items.filter(v=>!v.record&&savedGuides.includes(v.id));
 const results=matchDirectory(items,query,category);
 const exact=/^0x[0-9a-f]{40}$/i.test(query.trim())?results[0]:undefined;
 const current=items.find(i=>i.id===details)??exact;
 const row=current?.record;
 const entry=current&&!row?current:undefined;
 const depth=useRef<string[]>([]);
 function top(){requestAnimationFrame(()=>{const el=document.getElementById('rmt-explore')??document.getElementById('briefing');if(el&&el.getBoundingClientRect().top<0)el.scrollIntoView({block:'start'});});}
 function open(item:Item){
  input.current?.blur();
  if(preview&&location.hash==='#explore/apps'){
   history.replaceState({...history.state,chainView:{query,category,details,tab,page}},'');
   history.pushState({...history.state,chainNested:true,chainView:{query:exact?'':query,category,details:item.id,tab:false,page}},'');
  }
  if(current)depth.current.push(current.id);
  else if(tab)depth.current=['library'];
  if(exact)search("");
  resetLink();show(item.id);setTab(false);say('');top();
 }
 useEffect(()=>{
  if(!preview)return;
  const restore=()=>{
   if(location.hash!=='#explore/apps')return;
   const snap=history.state?.chainView;
   if(!snap)return;
   search(snap.query);group(snap.category);show(snap.details);setTab(snap.tab);turn(snap.page);say('');top();
  };
  restore();window.addEventListener('popstate',restore);
  return()=>window.removeEventListener('popstate',restore);
 },[preview]);
 function back(){
  if(preview&&history.state?.chainNested&&location.hash==='#explore/apps'){history.back();return}
  const previous=depth.current.pop();
  if(previous==='library'){find('');setTab(true);top();return;}
  show(previous??'');say('');
  if(!previous&&exact){resetLink();search('');}
  top();
 }
 const siblings=row?list.filter(r=>r.address!==row.address&&r.name.toLowerCase()===row.name.toLowerCase()):[];
 const watching=!!row&&Object.hasOwn(saved,row.address);
 const fresh=row&&watching?changes(row,saved[row.address]):[];
 useEffect(()=>{
  function restore(){
   const value=location.hash.slice(1);
   if(value==='briefing'||/^0x[0-9a-f]{40}$/i.test(value)){show('');group(undefined);depth.current=[];}
   if(/^0x[0-9a-f]{40}$/i.test(value)){search(value);setTab(false);}
   else if(value==='briefing'){search('');setTab(false);}
  }
  restore();window.addEventListener('hashchange',restore);
  return ()=>window.removeEventListener('hashchange',restore);
 },[]);
 function resetLink(){
  if(/^#0x[0-9a-f]{40}$/i.test(location.hash))history.replaceState(history.state,'','#briefing');
 }
 function choose(r:Brief){const item=items.find(i=>i.record?.address===r.address);if(item)open(item);}
 function find(q:string){turn(0);resetLink();search(q);show('');group(undefined);depth.current=[];say('');setTab(false);}
 const pick=(r:Brief)=><button className="br-result" key={r.address} onClick={()=>choose(r)}>
  <span><b>{r.name}</b><small><Summary row={r} es={es}/></small><code>{r.address}</code></span>
  <ChevronRight size={18} aria-hidden="true"/></button>;
 const landing=!current&&!category&&!query.trim();
 const total=followed.length+pinned.length;
 return <div className={'br br-compact'+(current?' has-entry':'')+(category||query?' has-results':'')} id="briefing" lang={lang}>
 <div className="br-top"><span><ScanLine size={19}/> RMT BRIEFING</span>
 <button onClick={()=>{find('');setTab(!tab);}}><Bookmark size={16}/>{tab?t('Search','Buscar'):t('Following','Siguiendo')} {!tab&&ready&&total>0&&<b>{total}</b>}</button></div>
 {!tab&&<>
 <h2>{t('Explore Robinhood Chain','Explora Robinhood Chain')}</h2>
 <div className="br-search"><Search size={19}/><input ref={input} type="search" autoComplete="off" spellCheck={false} autoCapitalize="none"
  placeholder={t('Name, ticker or contract','Nombre, símbolo o contrato')} aria-label={t('Search the ecosystem','Buscar en el ecosistema')} maxLength={120} value={query} onChange={e=>find(e.target.value)}/>
 {(query||current||category)&&<button aria-label={t('Clear search','Borrar búsqueda')} onClick={()=>{find('');input.current?.focus();}}><X size={18}/></button>}</div>
 {landing&&<>
 <DirectoryMenu items={items} es={es} choose={k=>{find('');group(k);}}/>
 {data.discovery!==undefined&&<details className="br-history"><summary>{t('Pons activity','Actividad de Pons')}</summary><Discoveries data={data} es={es} preview={preview} choose={choose}/></details>}</>}
 {!current&&!landing&&<div aria-live="polite">
 <div className="br-rhead"><button className="br-back" onClick={()=>find('')}>{t('Explore','Explorar')}</button>
 <b>{category?sections[category][es?1:0]:t('Results','Resultados')} · {results.length}</b></div>
 {results.length>0?<DirectoryRows value={page} change={turn} key={category??query} items={results} es={es} open={open}/>:<>
 <p>{/^0x/i.test(query.trim())&&!/^0x[a-f0-9]{40}$/i.test(query.trim())?t('Enter 0x followed by 40 hexadecimal characters.','Escribe 0x y 40 caracteres hexadecimales.'):t('No match in this snapshot. Check the address and chain in Blockscout.','Sin coincidencias. Comprueba la dirección y la red en Blockscout.')} <a href={base+'/apps/blockscout'}>{t('Open guide','Ver guía')}</a></p>
 {!preview&&data.discovery&&/^0x[a-f0-9]{40}$/i.test(query.trim())&&<>
 <button onClick={()=>archive(query.trim().toLowerCase())}>{t('Check address in RMT archive','Consultar dirección en el archivo de RMT')}</button>
 <small role="status">{message||t('This sends the address to RMT.','Se enviará la dirección a RMT.')}</small></>}
 </>}
 </div>}
 {entry&&<DirectoryDetail key={entry.id} items={items} item={entry} es={es} open={open} back={back} base={base} saved={savedGuides.includes(entry.id)} toggle={()=>toggleGuide(entry.id)}/>}
 {row&&<div className="br-detail" key={row.address}>
 <button className="br-back" onClick={back}>{t('Back','Volver')}</button>
 <div className="br-identity"><ContractArt address={row.address} src={row.artwork}/><div><small><Summary row={row} es={es}/></small><h3>{row.name}</h3></div>
 <button className="br-follow" disabled={!ready} aria-pressed={watching} onClick={()=>update(row,watching)}>{watching?<Check size={17}/>:<Bookmark size={17}/>}{watching?t('Following','Siguiendo'):t('Follow','Seguir')}</button></div>
 <div className="br-address"><code>{row.address}</code><button aria-label={t('Copy address','Copiar dirección')} onClick={async()=>{try{await navigator.clipboard.writeText(row.address);say(t('Address copied','Dirección copiada'));}catch{say(t('Select the address to copy it.','Selecciona la dirección para copiarla.'));}}}><Copy size={16}/></button></div>
 {!row.artwork&&<small>{t('The pattern comes from the contract address. Always check the full address.','El patrón se deriva del contrato. Comprueba la dirección completa.')}</small>}
 <small role="status">{message||t('Follows are saved in this browser.','El seguimiento se guarda en este navegador.')}</small>
 {siblings.map(r=><button key={r.address} className="br-alt" onClick={()=>choose(r)}>{t('Same name, different contract','Mismo nombre, otro contrato')} · {short(r.address)} <ChevronRight size={16}/></button>)}
 {row.indexed?<p>{row.facts[0].pool?t('Pool registration matched the factory and the Uniswap v4 hook.','El registro coincide con la fábrica y el hook de Uniswap v4.'):t('Factory launch recorded. Pool status is unverified.','Lanzamiento registrado. Fondo sin verificar.')} {t('Creator and current liquidity unverified.','Creador y liquidez actual sin verificar.')} <small>{t('Last check','Última consulta')} · {stamp(row.checked!)} · {t('Block','Bloque')} {row.through}</small></p>:
 row.project?<p>{row.checked===null?row.archiveThrough?t('Live sales unavailable. Showing archived orders.','Ventas en vivo no disponibles. Se muestran órdenes archivadas.'):t('Sales data unavailable. The directory match is still available.','Ventas no disponibles. Puedes consultar la ficha del directorio.'):
 t('Recent indexed Seaport orders only.','Solo órdenes recientes de Seaport indexadas.')+' '+stamp(row.checked)+' · '+(row.lag?row.lag.toLocaleString(es?'es-ES':'en-US')+t(' blocks behind',' bloques de retraso'):t('Caught up at observation','Al día en la consulta'))}</p>:
 <p>{t('Historical example','Ejemplo histórico')} · {stamp(row.checked!)} · {row.facts.length?t('The Pons factory and hook identify this pool. Builder affiliation and current liquidity are unverified.','La fábrica y el hook de Pons identifican este fondo. La relación con el creador y la liquidez actual no están verificadas.'):t('Only the token name and symbol were checked. Origin and builder are unverified.','Solo se comprobaron el nombre y símbolo. El origen y el creador siguen sin verificar.')}</p>}
 {fresh.length>0&&<button onClick={()=>update(row)}>{t('Mark changes as read','Marcar cambios como leídos')} ({fresh.length})</button>}
 {current&&<Related item={current} es={es} items={items} open={open}/>}
 <HistoryNote row={row} es={es}/>
 {row.facts.map(f=><Evidence key={f.order??f.tx+f.item+f.kind} fact={f} es={es}/>)}
 {row.facts[0]?.pool&&<details><summary>{t('Pool ID','ID del fondo')}</summary><code>{row.facts[0].pool}</code></details>}
 <div className="br-links"><a href={explorer+'address/'+row.address} target="_blank" rel="noopener noreferrer">Blockscout </a>
 {row.project?<a href={base+'/projects/'+row.project}>{t('Project page','Ver proyecto')}</a>:row.facts.length>0&&<a href={base+'/apps/pons'}>{t('Pons guide','Guía de Pons')}</a>}
 {watching&&(preview?<button onClick={()=>{find('');setTab(true);top();}}>{t('My Library','Mi biblioteca')}</button>:<a href={base+'/#library'}>{t('My Library','Mi biblioteca')}</a>)}</div>
 </div>}
 </>}
 {tab&&<><h2>{t('My Library','Mi biblioteca')}</h2>
 <p>{t('Contracts followed on this browser. Recent events cover the indicated blocks only.','Contratos seguidos en este navegador. Los eventos cubren solo los bloques indicados.')}</p>
 {!!pinned.length&&<><b>{t('Saved references','Referencias guardadas')}</b><DirectoryRows items={pinned} es={es} open={open}/></>}
 {!total&&<p>{t('No followed contracts in this view.','No hay contratos seguidos en esta vista.')}</p>}
 {followed.map(r=><div key={r.address}>{pick(r)}{changes(r,saved[r.address]).length>0&&<>
 <b>{t('New since you followed or last marked as read','Novedades desde la última consulta marcada')}</b>
 <HistoryNote row={r} es={es}/>
 {changes(r,saved[r.address]).map(f=><Evidence key={f.order??f.tx+f.item+f.kind} fact={f} es={es}/>)}
 <button onClick={()=>update(r)}>{t('Mark as read','Marcar como leído')}</button></>}</div>)}</>}
 {!data.directoryAvailable&&<p role="status">{t('Directory unavailable. Try again later.','Directorio no disponible. Inténtalo más tarde.')}</p>}
 {(failed||pinError)&&<p role="alert">{t('Browser storage unavailable. Check your privacy settings.','Almacenamiento no disponible. Comprueba la configuración de privacidad.')}</p>}
 </div>;
}
