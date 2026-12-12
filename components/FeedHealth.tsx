import {useState} from 'react';
import type {Live} from './useSources';
import {stamp} from './Pulse';
import {destinations,imageFor} from '../lib/nft-discovery';
export function FeedHealth({es,live,radarAt,review}:{es:boolean;live:Live;radarAt?:number;review:()=>void}){
 const t=(a:string,b:string)=>es?b:a;
 const m=live.market,l=live.launches,projects=live.catalog||[];
 const unknown=t('Unavailable','No disponible');
 const [busy,wait]=useState(false),[report,set]=useState('');
 const links=projects.flatMap(p=>destinations(p).map(item=>({label:p.name+' · '+item.label,url:item.url})));
 const [pick,choose]=useState('');
 const current=links.find(v=>v.url===pick)||links[0];
 async function test(){
  wait(true);set('');
  try{
   const r=await fetch('/api/control/link-check?url='+encodeURIComponent(current.url),{cache:'no-store',signal:AbortSignal.timeout(9000)});
   if(r.status===400){set(t('Outside the approved link list. Open manually to review.','Fuera de la lista aprobada. Revisa manualmente.'));return}
   if(!r.ok)throw Error();
   const {code,at}=await r.json() as {code:number;at:number};
   if(!Number.isInteger(code)||code<100||code>599||!Number.isSafeInteger(at))throw Error();
   set('HTTP '+code+' · '+(code>=200&&code<300?t('Responded','Respondió'):[404,410].includes(code)?t('Page missing','Página ausente'):t('Unverified','Sin verificar'))+' · '+stamp(at));
  }catch{set(unknown)}finally{wait(false)}
 }
 async function artwork(){
  wait(true);set('');
  const bad:string[]=[];
  for(let i=0;i<projects.length;i+=5)await Promise.all(projects.slice(i,i+5).map(async p=>{
   const src=imageFor(p);
   try{if(!src)throw Error();const img=new Image();img.referrerPolicy='no-referrer';img.src=src;
    await Promise.race([img.decode(),new Promise((_,fail)=>setTimeout(fail,5500))]);if(!img.naturalWidth)throw Error()
   }catch{bad.push(p.name)}
  }));
  set(t('Artwork loaded','Imágenes cargadas')+' · '+(projects.length-bad.length)+' / '+projects.length+' · '+stamp(Date.now())+' '+bad.join(', '));wait(false);
 }
 return <div className="px-health">
 {[[t('Sales','Ventas'),m?m.from+'–'+m.through+' · '+stamp(m.asOf)+' · '+m.lagBlocks.toLocaleString(es?'es-US':'en-US')+t(' blocks behind',' bloques de retraso'):unknown],
 ['Pons V2',l?l.from+'–'+l.through+' · '+stamp(l.checked):unknown],
 ['Radar',radarAt?stamp(radarAt):unknown],
 [t('Updates','Novedades'),live.activity&&live.at.activity?stamp(live.at.activity):unknown]].map(([key,value])=><div key={key}><b>{key}</b><small>{value}</small></div>)}
 <button className="ex-link" onClick={review}>{t('Review Radar candidates','Revisar candidatos')}</button>
 <details><summary>{t('Check artwork and links','Revisar imágenes y enlaces')}</summary>
 <p>{t('Checks use public pages only. A response cannot confirm gameplay, eligibility or safety.','Solo páginas públicas. Una respuesta no confirma jugabilidad, requisitos ni seguridad.')}</p>
 {current&&<><select disabled={busy} aria-label={t('Destination','Destino')} value={current.url} onChange={e=>{choose(e.target.value);set('')}}>{links.map((v,i)=><option key={i} value={v.url}>{v.label}</option>)}</select>
 <a className="ex-link" target="_blank" rel="noreferrer" href={current.url}>{new URL(current.url).hostname}</a>
 <button className="ex-link" disabled={busy} onClick={test}>{t('Check link','Probar enlace')}</button></>}
 <button className="ex-link" disabled={busy} onClick={artwork}>{t('Check covers','Ver portadas')}</button>
 <p role="status">{busy?t('Checking…','Revisando…'):report}</p></details></div>
}
