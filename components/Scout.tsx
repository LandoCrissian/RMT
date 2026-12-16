'use client';
import {useEffect,useMemo,useState} from 'react';
import ScoutForecasts from './ScoutForecasts';
import ScoutConnections,{AddressArt,OwnerReading} from './ScoutConnections';
import {addressWatches,relatedCollections,type AddressWatch} from '@/lib/scout-feed';
import {Network,Radar,Layers,Boxes,Bookmark,BookmarkCheck,ChevronDown,Copy,Search,Check,RefreshCw,Link as LinkIcon,Compass,Orbit,History} from 'lucide-react';
import {day,delta,afterMint,scoutFocus,exactEth,changedSince,localScout,scoutFeed,sampleFeed,type ScoutReport,type RecordItem,type Milestone,type WatchState} from '@/lib/scout-feed';
import type {Project} from '@/lib/catalog';
import type {RadarData} from '@/lib/nft-discovery';
import type {Sources} from '@/lib/discovery-pulse';
import {projectCopy} from '@/lib/spanish-project-copy';
import {tileArt} from '@/lib/discovery-highlights';
import './scout.css';

const savedAddresses='rmt.scout.addresses.1';
const storage='rmt.scout.4663.v1';
type Props={projects:Project[];es:boolean;intel:RadarData|null;live:Sources;now:number;refresh:number;retry:()=>void;
 full:boolean;selected:string;show:(key?:string)=>void;home:()=>void;loading:boolean};
const stamp=(at:number)=>new Date(at).toISOString().slice(5,16).replace('T',' ')+' UTC';
const labels={
 directory:['Added to RMT','Nuevo en RMT'],post:['Builder update','Novedad del creador'],external:['Listed on HoodL2','En HoodL2'],
 revised:['HoodL2 profile updated','Ficha actualizada en HoodL2'],discovered:['Contract spotted','Contrato detectado'],
 schedule:['Mint schedule seen','Fechas detectadas'],'mint-observed':['Mint activity seen','Acuñación detectada'],
 configuration:['Mint terms changed','Condiciones cambiadas'],marketplace:['OpenSea match','En OpenSea'],
 token:['Token created','Token creado'],launch:['Pons launch','Lanzamiento en Pons']
};
const icons={apps:Orbit,tokens:Boxes,nfts:Layers,directory:Compass};
function Thumb({item}:{item:RecordItem}){
 const src=item.project?tileArt(item.project):item.art;
 const Icon=icons[item.group];
 return <span className="sc-art">{item.contract?<AddressArt value={item.contract}/>:<Icon size={23}/>}{src&&<img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={e=>e.currentTarget.hidden=true}/>}</span>;
}
const allKey='all';
export default function Scout({es,projects,intel,live,now,full,show,home,selected,refresh,retry,loading}:Props){
 const lang=es?1:0,t=(a:string,b:string)=>es?b:a;
 const [report,setReport]=useState<ScoutReport|null>(null),[checking,check]=useState(true);
 const [follows,setFollows]=useState<AddressWatch[]>([]);
 const [session,setSession]=useState<WatchState>({watches:[],seen:0}),[storageIssue,warn]=useState(false);
 const [range,setRange]=useState('week'),[group,setGroup]=useState(allKey),[q,type]=useState(''),[max,limit]=useState(12);
 const [notice,say]=useState('');
 const [expanded,expand]=useState(false);
 const [calendar,setCalendar]=useState(false);
 // Only the view is shared. Searches, check times and watches stay local.
 useEffect(()=>{
  if(!full)return;
  const restore=()=>{
   if(!/^#explore\/scout(?:\?|$)/.test(location.hash))return;
   const view=new URLSearchParams(location.hash.split('?')[1]).get('view');
   setGroup(view&&['early','new','after-mint','directory','nfts','tokens','apps','discovered','mint-observed','price','cap','time','fee'].includes(view)?view:allKey);
  };
  restore();window.addEventListener('popstate',restore);
  return()=>window.removeEventListener('popstate',restore);
 },[full]);
 function filter(key:string){
  setGroup(key);
  if(/^#explore\/scout(?:\?|$)/.test(location.hash)){
   history.replaceState(history.state,'',location.pathname+'#explore/scout'+(key===allKey?'':'?view='+key));
  }
 }
 const clock=useMemo(()=>Math.max(now,Date.now()),[now,intel,report,projects]);
 useEffect(()=>{
  function sync(){try{setFollows(addressWatches(localStorage.getItem(savedAddresses),Date.now()));setSession(localScout(localStorage.getItem(storage),Date.now()));warn(false)}catch{warn(true)}}
  sync();window.addEventListener('storage',sync);return()=>window.removeEventListener('storage',sync);
 },[]);
 useEffect(()=>{
  let current:AbortController|undefined;
  let startup:ReturnType<typeof setTimeout>|undefined;
  async function run(){
   if(document.hidden)return;
   current?.abort();const ctrl=current=new AbortController();
   const timer=setTimeout(()=>ctrl.abort(),11500);
   check(true);
   try{
    const response=await fetch('/api/discovery/scout',{signal:ctrl.signal});
    if(!response.ok)throw Error();
    const data=await response.json<ScoutReport>();
    if(ctrl===current&&data?.hood&&data?.crius){
     setReport(data);
     if(!startup&&data.owners==='starting'&&data.sightings?.length)startup=setTimeout(run,16000);
    }
   }catch{if(ctrl===current)setReport(null)}
   finally{clearTimeout(timer);if(current===ctrl)check(false)}
  }
  void run();const timer=setInterval(run,600000);
  document.addEventListener('visibilitychange',run);
  return()=>{clearInterval(timer);clearTimeout(startup);current?.abort();current=undefined;document.removeEventListener('visibilitychange',run)};
 },[refresh]);
 useEffect(()=>{say('')},[selected]);
 const rows=useMemo(()=>scoutFeed(projects,intel,live,report,clock),[projects,intel,live,report,clock]);
 const groups=useMemo(()=>relatedCollections(rows,follows),[rows,follows]);
 const shared=groups.filter(g=>g.members.length>1).length;
 const newLinks=groups.reduce((n,g)=>n+g.fresh.length,0);
 const ownerAddress=/^owner-0x[a-f0-9]{40}$/.test(selected)?selected.slice(6):undefined;
 const owners=selected==='owners'||!!ownerAddress;
 function saveAddresses(list:AddressWatch[]){
  try{
   const raw=JSON.stringify(list);
   if(raw.length>500000)return false;
   localStorage.setItem(savedAddresses,raw);setFollows(list);warn(false);return true;
  }catch{warn(true);return false}
 }
 const {watches,seen}=session;
 const byKey=new Map(watches.map(w=>[w.key,w]));
 const changed=rows.filter(r=>{const w=byKey.get(r.key);return w&&changedSince(r,w)});
 const since=(r:RecordItem)=>r.at>seen||r.metrics.some(m=>m.at>seen&&!!delta(r,byKey.get(r.key),m)&&!!byKey.get(r.key));
 const lastWeek=rows.filter(r=>clock-r.at<7*day);
 const unread=seen?rows.filter(since):[];
 function persist(next:WatchState){
  try{localStorage.setItem(storage,JSON.stringify(next));setSession(next);warn(false);return true}catch{warn(true);return false}
 }
 function toggle(item:RecordItem){
  const on=byKey.has(item.key);
  if(!on&&watches.length>=60){say(t('Unpin a project to make room.','Quita un proyecto para hacer espacio.'));return}
  const next=on?watches.filter(w=>w.key!==item.key):[{key:item.key,since:Date.now(),baseline:item.metrics},...watches];
  if(persist({...session,watches:next}))say(on?t('Removed from Scout.','Eliminado de Scout.'):t('Snapshot saved on this device.','Registro guardado en este dispositivo.'));
 }
 const summary=(s:Milestone)=>labels[s.kind][lang];
 const when=(at:number,kind:Milestone['kind'])=>kind==='directory'&&at%day===0?new Date(at).toISOString().slice(0,10):stamp(at);
 const age=(at:number,kind:Milestone['kind'])=>{
  if(kind==='directory'&&at%day===0)return new Intl.DateTimeFormat(es?'es':'en',{month:'short',day:'numeric',timeZone:'UTC'}).format(at);
  const n=Math.floor((clock-at)/60000);
  return n<1?t('now','ahora'):n<60?n+' min':n<1440?Math.floor(n/60)+' h':Math.floor(n/1440)+' d';
 };
 const timeHeading=seen?t('Since your last check','Desde tu revisión'):t('Past 7 days','Últimos 7 días');
 const terms:Record<string,string>={price:t('Mint price','Precio'),time:t('Schedule','Horario'),cap:t('Wallet limit','Límite por cartera'),fee:t('Fee','Comisión')};
 const caption=(r:RecordItem)=>{
  if(r.project)return projectCopy(r.project,'tagline',es?'es':'en');
  const addr=r.contract?r.contract.slice(0,6)+'…'+r.contract.slice(-4):'';
  if(r.group==='nfts'){
   const s=r.steps[0];
   if(s.kind==='configuration'&&s.detail){
    const what=s.detail.split(',').map(k=>terms[k]).join(', ');
    return what+' · '+(s.after&&s.detail.includes('price')?exactEth(s.after):addr);
   }
   const found=r.steps.find(s=>s.kind==='discovered'),mint=r.steps.find(s=>s.kind==='mint-observed');
   if(found&&mint&&mint.at>found.at){
    const minutes=Math.ceil((mint.at-found.at)/60000);
    return t('Detection to mint observation','Detección a acuñación')+' · '+(minutes<90?minutes+' min':Math.round(minutes/60)+' h');
   }
   return addr+' · '+t('Unreviewed','Sin revisar');
  }
  if(r.group==='tokens'){
   const holders=r.metrics.find(m=>m.kind==='holders');
   return (r.category==='Pons'?'Pons · ':'')+addr+(holders?' · '+holders.value.toLocaleString()+t(' holders',' titulares'):'');
  }
  return t('External project profile','Ficha externa del proyecto');
 };
 const pending=loading||checking;
 const monthView=scoutFocus(rows,group);
 const topics=[['early',t('No mints seen','Sin acuñación vista')],['after-mint',t('Changes after mints','Cambios tras acuñar')],['new',t('Added to RMT','Nuevo en RMT')],['discovered',t('First seen','Nuevos')],['mint-observed',t('Mints','Acuñaciones')],['price',t('Price','Precio')],['cap',t('Wallet cap','Límite')],['time',t('Schedule','Horario')],['fee',t('Fee','Comisión')]];
 const utcDay=Math.floor(clock/day)*day;
 const days=Array.from({length:7},(_,i)=>{
  const start=utcDay-(6-i)*day;
  return {start,total:monthView.filter(r=>r.at>=start&&r.at<start+day).length};
 });
 const high=Math.max(1,...days.map(d=>d.total));
 const included=(r:RecordItem)=>range.startsWith('utc')?Math.floor(r.at/day)*day===Number(range.slice(3)):range==='watch'?byKey.has(r.key):range==='missed'?seen&&since(r):range==='day'?clock-r.at<day:range==='month'||clock-r.at<7*day;
 const items=monthView.filter(included);
 const normalized=q.trim().toLowerCase();
 const results=items.filter(r=>!normalized||r.name.toLowerCase().includes(normalized)||r.contract?.includes(normalized)||r.category?.toLowerCase().includes(normalized)||caption(r).toLowerCase().includes(normalized));
 const focused=selected?rows.find(x=>x.key===selected||x.group==='nfts'&&x.contract&&'chain-4663-'+x.contract.slice(2)===selected):null;
 const intelligenceLink=<button className="sr-entry" onClick={()=>show('intelligence')}><Radar size={17}/>{t('Intelligence','Inteligencia')}</button>;
 const connectionLink=<button className="sr-entry" onClick={()=>show('owners')}><Network size={17}/>{t('Owner matches','Coincidencias')}{!!shared&&<b>{shared}</b>}{!!newLinks&&<span>+{newLinks}</span>}</button>;
 function reset(){setCalendar(false);expand(false);filter(allKey);setRange('week');type('');limit(12)}
 function open(){reset();if(unread.length)setRange('missed');show()}
 function shortcut(key:string){reset();show();filter(key)}
 const added=scoutFocus(rows,'new').filter(r=>clock-r.at<7*day).length;
 const revised=scoutFocus(rows,'after-mint').filter(r=>clock-r.at<7*day).length;
 function lead(item:RecordItem,mini=false){
  const s=item.steps[0];
  return <button key={item.key} data-group={item.group} className="sc-lead" onClick={()=>show(item.key)}>
    <Thumb item={item}/><span className="sc-copy">
    <small>{summary(s)} · {age(s.at,s.kind)}</small><strong dir="auto">{item.name}</strong>
    {!mini&&<span>{caption(item)}</span>}</span>
    {!mini&&<ChevronDown size={18}/>}</button>;
 }
 const picks=sampleFeed(unread.length?unread:lastWeek);
 const count=seen?unread.length:lastWeek.length;
 const missed=changed.filter(since).length;
 if(!full)return <section className="scout sc-preview" aria-label="RMT Scout">
  <div className="sc-top"><button className="sc-brand" onClick={open}><Radar size={24}/>RMT Scout</button>
   <span className="sc-period">{timeHeading} · {count}</span>
   <button className="sc-go" onClick={open}>{t('Open Scout','Abrir Scout')}</button></div>
  {picks.length?<div className="sc-rail">{picks.map(r=>lead(r,true))}</div>:
   <small>{pending?t('Checking the latest records…','Consultando novedades…'):t('No recent records here. Search the last 30 days.','Sin registros recientes. Busca en los últimos 30 días.')}</small>}
  {!!(added||revised)&&<div className="sc-shortcuts">
   {added>0&&<button onClick={()=>shortcut('new')}><b>{added}</b>{t('New on RMT','Nuevos en RMT')}</button>}
   {revised>0&&<button onClick={()=>shortcut('after-mint')}><b>{revised}</b>{t('Terms changed after mints','Cambios tras acuñar')}</button>}
   {seen>0&&<small>{t('Past 7 days','Últimos 7 días')}</small>}
  </div>}
  <div className="sr-home">{intelligenceLink}{connectionLink}{!!newLinks&&<small>{t('New for your followed addresses','Novedades de direcciones seguidas')}</small>}</div>
  {missed>0&&<button className="sc-missed" onClick={()=>{reset();setRange('watch');show()}}>{missed} {t('watched with changes','seguidos con cambios')}</button>}
 </section>;
 const groupNames={all:t('All','Todo'),directory:t('On RMT','En RMT'),nfts:'NFTs',tokens:'Tokens',apps:t('HoodL2','HoodL2')};
 const spans=[['day','24 h'],['week','7 '+t('days','días')],['month','30 '+t('days','días')],['missed',t('Since last check','Desde la revisión')],['watch',t('Watching','Siguiendo')+' '+watches.length]];
 const metrics={liquidity:t('Liquidity (USD)','Liquidez (USD)'),traders:t('Traders · 1 h','Operadores · 1 h'),holders:t('Holders','Titulares'),minted:t('Minted','Acuñados')};

 function reading(v:NonNullable<Milestone['after']>,field:string){
  if(field==='price')return exactEth(v);
  if(field==='cap')return String(v.cap);
  if(field==='fee')return v.fee===undefined?'—':v.fee/100+'%';
  return v.time.split('/').map(n=>new Date(Number(n)).toISOString().slice(0,16).replace('T',' ')).join(' – ')+' UTC';
 }
 function describe(step:Milestone){
  if(step.kind!=='configuration')return step.detail&&<small>{step.detail}</small>;
  return step.detail?.split(',').map(k=><span className="sc-diff" key={k}>
   <small>{terms[k]}</small>
   {step.before&&<small>{t('Before','Antes')} · {reading(step.before,k)}</small>}
   {step.after&&<strong>{t('After','Después')} · {reading(step.after,k)}</strong>}
  </span>);
 }
 async function copy(text:string){try{await navigator.clipboard.writeText(text);say(t('Copied','Copiado'))}catch{say(text)}}
 function detail(item:RecordItem){
  const w=byKey.get(item.key);
  const revision=item.steps.find(s=>afterMint(item,s));
  const mint=revision&&afterMint(item,revision);
  const multiple=item.contract&&rows.some(x=>x.contract&&x.contract!==item.contract&&x.name.toLowerCase()===item.name.toLowerCase());
  const before=w&&item.steps.find(step=>step.kind==='mint-observed'&&step.at>w.since);
  return <article className="sc-detail" data-group={item.group}>
   <div className="sc-identity"><Thumb item={item}/><div><small>{groupNames[item.group]}</small><h2 dir="auto">{item.name}</h2></div></div>
   <p>{item.project?projectCopy(item.project,'description',es?'es':'en'):item.group==='apps'?t('This is a HoodL2 listing. Its date records a directory change.','La fecha indica un cambio en el directorio de HoodL2.'):t('Unreviewed contract on Robinhood Chain. Names can be copied. Check the address and sources.','Contrato sin revisar en Robinhood Chain. El nombre puede repetirse. Comprueba la dirección y las fuentes.')}</p>
   {multiple&&<p className="sc-caution">{t('Another contract in Scout has the same name.','Otro contrato en Scout tiene el mismo nombre.')}</p>}
   {item.contract&&<div className="ex-address"><code>{item.contract}</code><button onClick={()=>copy(item.contract!)} aria-label={t('Copy address','Copiar dirección')}><Copy size={18}/></button></div>}
   <div className="sc-buttons">
    {item.project&&<a className="sc-go" href={(es?'/es':'')+'/projects/'+item.project.slug}>{t('Open project','Abrir proyecto')}</a>}
    <button aria-pressed={!!w} onClick={()=>toggle(item)}>{w?<BookmarkCheck size={17}/>:<Bookmark size={17}/>}{w?t('Watching','Siguiendo'):t('Watch from now','Seguir desde ahora')}</button>
    <button onClick={()=>copy(location.href)}><LinkIcon size={17}/>{t('Copy link','Copiar enlace')}</button>
   </div>
   <small role="status">{notice}</small>
   <small>{w?t('Watching on this device since ','En este dispositivo desde ')+stamp(w.since):t('Watch here to compare future readings on this device.','Sigue este proyecto para comparar lecturas futuras en este dispositivo.')}</small>
   {before&&<p className="sc-positive">{t('You were watching before RMT recorded mint activity.','Ya lo seguías cuando RMT registró actividad de acuñación.')}</p>}
   {!!item.metrics.length&&<><h3>{t('Last readings','Últimas lecturas')}</h3>
     <div className="sc-readings">{item.metrics.map(m=>{
      const d=delta(item,w,m);
      return <div key={m.kind}><small>{metrics[m.kind]}</small>
       <strong>{m.value.toLocaleString(es?'es-US':'en-US')}</strong>
       {d!==undefined&&<small>{d>0?'+':''}{d.toLocaleString()} · {w?t('since watch','desde el seguimiento'):t('since first reading','desde la primera lectura')}</small>}
       <a href={m.href} target="_blank" rel="noopener noreferrer">{m.href.includes('crius')?'Crius':m.href.includes('opensea')?'OpenSea':'Blockscout'} · {stamp(m.at)}</a>
      </div>})}</div></>}
   <OwnerReading row={item} match={groups.find(g=>g.address===item.owner?.address)} es={es} show={show}/>
   {revision&&mint&&<div className="sc-sequence">
    <b>{t('Terms changed after mint activity','Cambios tras detectar acuñaciones')}</b>
    <span>{revision.detail?.split(',').map(k=>terms[k]).join(' · ')}</span>
    <div><a href={mint.href} target="_blank" rel="noopener noreferrer">{t('Mint scan','Detección')} #{mint.href.split('/').at(-1)}</a>
     <span aria-hidden="true">→</span><a href={revision.href} target="_blank" rel="noopener noreferrer">{t('Change','Cambio')} #{revision.href.split('/').at(-1)}</a></div>
    <small>{t('RMT saw mint activity before this update. Mints can be free.','RMT detectó acuñaciones antes del cambio. Pueden ser gratuitas.')}</small>
   </div>}
   {item.steps.some(s=>s.kind==='configuration'&&s.detail)&&<small className="sc-facts">{t('These are historical terms at the linked blocks. Earlier values appear only when recorded.','Condiciones históricas de los bloques enlazados. Solo se muestran valores registrados.')}</small>}
   <h3>{t('What happened','Qué pasó')}</h3>
   <ol className="sc-steps">{item.steps.map(s=><li key={s.href+s.kind+s.at}>
    <span><b>{summary(s)}</b>{describe(s)}
     <small>{when(s.at,s.kind)}{s.kind==='token'?' · Crius':''}</small></span>
    <span className="sc-proof">
    {s.mintTx&&<a href={'https://robinhoodchain.blockscout.com/tx/'+s.mintTx} target="_blank" rel="noopener noreferrer">{t('Mint transaction','Transacción')}</a>}
    {s.previousHref&&<a href={s.previousHref} target="_blank" rel="noopener noreferrer">{t('Earlier block','Bloque anterior')}</a>}
    <a href={s.href.startsWith('/')?(es?'/es':'')+s.href:s.href} target="_blank" rel="noopener noreferrer">{s.href.startsWith('/')?'RMT':new URL(s.href).hostname.split('.')[0]==='hoodl2'?'HoodL2':s.href.includes('opensea.io')?'OpenSea':s.previousHref?t('Later block','Bloque posterior'):'Blockscout'}</a></span>
   </li>)}</ol>
   {item.contract&&<div className="sc-buttons"><a href={'https://robinhoodchain.blockscout.com/address/'+item.contract} target="_blank" rel="noopener noreferrer">{t('Inspect address','Ver dirección')}</a>
    {!item.project&&item.group==='nfts'&&report?.sightings?.some(v=>v.id===item.key)&&<a href={(es?'/es':'')+'/projects/'+item.key}>{t('RMT project profile','Perfil en RMT')}</a>}
    {item.group==='tokens'&&projects.some(p=>p.id==='dexproof')&&<a href={(es?'/es':'')+'/projects/dexproof'}>{t('How to check a token','Cómo revisar un token')}</a>}</div>}
  </article>
 }
 return <section className="scout sc-full" aria-label="RMT Scout">
  <div className="sc-top"><button onClick={()=>{if(selected){show();filter(group)}else home()}}><History size={16}/>{selected?t('All discoveries','Ver todo'):t('Discover','Inicio')}</button><b className="sc-brand"><Radar size={24}/>RMT Scout</b>
  <button className="sc-reload" disabled={pending} onClick={retry} aria-label={t('Refresh Scout','Actualizar Scout')}><RefreshCw size={18}/></button></div>
  {storageIssue&&<p role="alert">{t('Browser storage is unavailable. Watches could not be saved.','No se pudo guardar el seguimiento en este navegador.')}</p>}
  {selected==='intelligence'?<ScoutForecasts data={report?.intelligence} deployers={report?.deployers} rows={rows} es={es} busy={pending} show={show}/>:owners?<ScoutConnections key={selected} groups={groups} rows={rows} watches={follows} save={saveAddresses}
    address={ownerAddress} es={es} busy={pending} show={show} delayed={!report||report.owners==='delayed'} retry={retry}/>:selected?focused?detail(focused):<p>{pending?t('Checking records…','Consultando registros…'):t('This record is outside the available feed.','Este registro ya no está disponible.')}</p>:<>
   <div className="sc-heading"><h2>{t('What changed?','¿Qué cambió?')}</h2>
    <button aria-expanded={calendar} onClick={()=>setCalendar(!calendar)}>{range.startsWith('utc')?new Intl.DateTimeFormat(es?'es':'en',{month:'short',day:'numeric',timeZone:'UTC'}).format(Number(range.slice(3))):t('Dates','Fechas')}<ChevronDown size={15}/></button></div>
   <div className="sc-replay" data-open={calendar}>
    <div><b>{t('Latest match by date','Último registro por fecha')}</b><small>{t('Choose a day · UTC','Elige un día · UTC')}</small></div>
    <div className="sc-days">{days.map(({start,total})=>{
     const key='utc'+start,label=new Intl.DateTimeFormat(es?'es':'en',{day:'numeric',month:'short',timeZone:'UTC'}).format(start);
     return <button key={start} aria-pressed={key===range} aria-label={label+' · '+total} onClick={()=>{setRange(key===range?'week':key);limit(12);type('')}}>
       <b>{total||'–'}</b><span style={{height:Math.max(2,Math.round(33*total/high))}}/><small>{new Date(start).getUTCDate()}</small>
     </button>;
    })}</div>
   </div>
   <div className="sc-controls">{spans.map(([k,v])=><button key={k} aria-pressed={range===k} onClick={()=>{setRange(k);limit(12)}}>{v}</button>)}</div>
   <div className="sc-topics" data-expanded={expanded}>{intelligenceLink}{connectionLink}{topics.map(([k,v])=>{
    const entries=scoutFocus(rows,k);
    const amount=entries.filter(included).length;
    return amount||group===k?<button data-extra={!['early','after-mint','new'].includes(k)} key={k} aria-pressed={group===k} onClick={()=>{filter(group===k?allKey:k);limit(12);type('')}}>{v} <b>{amount}</b></button>:null;
   })}
   <button className="sr-more" aria-expanded={expanded} onClick={()=>expand(!expanded)}>{expanded?t('Fewer filters','Menos filtros'):t('More filters','Más filtros')}<ChevronDown size={15}/></button>
   </div>
   <div className="sc-tools"><label><Search size={17}/><input type="search" placeholder={t('Name or contract','Nombre o contrato')} aria-label={t('Search Scout','Buscar en Scout')} value={q} onChange={e=>{type(e.target.value);limit(12)}}/></label>
   <label className="sc-select"><span aria-hidden="true">{groupNames[group as keyof typeof groupNames]??t('Filter','Filtro')}</span><select aria-label={t('Source or type','Fuente o tipo')} value={group} onChange={e=>{filter(e.target.value);limit(12)}}>{[...Object.entries(groupNames),...topics].map(([k,v])=><option key={k} value={k}>{v}</option>)}</select><ChevronDown size={15}/></label></div>
   <div className="sc-stats"><small>{results.length} {results.length===1?t('match','resultado'):t('matches','resultados')}{seen?' · '+t('Last check ','Revisión ')+stamp(seen):''}</small>
    <button disabled={pending||!rows.length} onClick={()=>{if(persist({...session,seen:Date.now()})){say(t('Check saved on this device.','Revisión guardada en este dispositivo.'));if(range==='missed')setRange('week')}}}><Check size={17}/>{t('Mark all seen','Marcar todo')}</button></div>
   <small role="status">{notice}</small>
   {group==='early'&&<small className="sc-context">{t('Newly detected NFT contracts with no mint evidence in available history. Mints may already have happened outside coverage.','NFT recientes sin acuñaciones en el historial disponible. Pueden existir acuñaciones fuera de cobertura.')}</small>}
   {group==='after-mint'&&<small className="sc-context">{t('RMT saw mints on these contracts before their terms changed. Open one to compare the blocks.','RMT detectó acuñaciones antes del cambio de condiciones. Abre un contrato para comparar los bloques.')}</small>}
   {range==='watch'&&<small>{t('Saved on this device. Readings can age out of the feed.','Guardado en este dispositivo. Las lecturas pueden caducar.')}</small>}
   {range==='missed'&&!seen&&<p>{t('Mark all seen to start tracking changes from this moment.','Marca todo como visto para registrar cambios desde ahora.')}</p>}
   {!results.length&&(range!=='missed'||!!seen)&&<p>{pending?t('Checking records…','Consultando registros…'):range==='watch'&&!watches.length?t('Open a discovery and choose Watch from now.','Abre un registro y elige Seguir desde ahora.'):t('No matching changes in the available sources.','Sin cambios en las fuentes disponibles.')}</p>}
   <div className="sc-list">{results.slice(0,max).map(r=><div className="sc-item" key={r.key}>
     {lead(r)}{byKey.has(r.key)&&<small className="sc-flag">{changed.some(row=>row.key===r.key)?t('Changed since watch','Cambios desde el seguimiento'):t('Watching','Siguiendo')}</small>}
   </div>)}</div>
   {results.length>max&&<button className="sc-go" onClick={()=>limit(max+12)}>{t('Show more','Ver más')}</button>}
   {range==='watch'&&watches.filter(w=>!rows.some(r=>r.key===w.key)).map(w=><div key={w.key} className="sc-stats"><small>{t('Outside feed','Fuera de la lista')} · {w.key}</small><button onClick={()=>persist({...session,watches:watches.filter(v=>v!==w)})}>{t('Remove','Quitar')}</button></div>)}
  </>}
  <details className="sc-sources"><summary>{t('Coverage and timestamps','Cobertura y fechas')}</summary>
   <p>{t('Scout shows dated observations. A listing date can be later than launch. Mint activity can include free mints. External results are unreviewed.','Scout muestra observaciones con fecha. El lanzamiento puede ser anterior. Puede haber acuñaciones gratuitas. Los resultados externos no se han revisado.')}</p>
   <p>{t('RMT keeps up to 30 days of public detections and mint history. The archive holds up to 36 events per contract and 6,000 overall. Earlier history can be incomplete. A mint scan links to the end of the range. A transaction is one sample.','Historial de hasta 30 días, 36 eventos por contrato y 6000 en total. Los registros anteriores pueden estar incompletos. La detección enlaza al final del intervalo. La transacción es una muestra.')}</p>
   <p>{t('Address checks rotate through public contracts. Readings expire after 24 hours. Colored tiles are generated from addresses.','Las consultas rotan entre contratos públicos y caducan a las 24 horas. Los iconos se generan a partir de direcciones.')}</p>
   <small>Mint Radar · {intel?.collector?.at?stamp(intel.collector.at):t('No recent check','Sin consulta reciente')}</small>
   {(['hood','crius'] as const).map(k=><small key={k}>{k==='hood'?'HoodL2':'Crius'} · {report?.[k]?.checked?stamp(report[k].checked)+(report[k].status==='delayed'?t(' · delayed',' · con retraso'):''):checking?t('Checking','Consultando'):t('Unavailable','No disponible')}</small>)}
   <p>{t('HoodL2 covers directory changes. Crius samples recently created tokens with at least $1,000 reported liquidity at capture. The list is partial. Readings expire and never establish safety.','HoodL2 registra cambios de fichas. Crius cubre una muestra de tokens recientes con al menos 1000 USD de liquidez al observarlos. Las lecturas caducan y no garantizan seguridad.')}</p>
  </details>
 </section>;
}
