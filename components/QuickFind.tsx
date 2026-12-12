import {useState} from 'react';
import {ChevronLeft,ChevronRight,Settings2,Sparkles,Check} from 'lucide-react';
import type {Project} from '@/lib/catalog';
import {finds,parsePrefs,prefs,related,type Find} from '@/lib/experience';
import {imageFor} from '@/lib/nft-discovery';
import {Face} from './ExperienceLab';

const key='rmt.finds.v1';
export function QuickFind({projects,es,open}:{projects:Project[];es:boolean;open:(row:Find)=>void}){
 const t=(a:string,b:string)=>es?b:a;
 const [choice,update]=useState(()=>{try{return parsePrefs(JSON.parse(localStorage.getItem(key)||'null'))}catch{return parsePrefs(null)}});
 const [revealed,reveal]=useState(''),[settings,edit]=useState(false),[error,warn]=useState(false);
 const items=finds(projects,choice.topic,es),i=Math.max(0,items.findIndex(s=>s.key===choice.key)),row=items[i];
 if(!row)return null;
 function store(next:typeof choice){
  update(next);reveal('');
  try{localStorage.setItem(key,JSON.stringify(next));warn(false)}catch{warn(true)}
 }
 const titles={mix:t('Mix','Todo'),intro:t('Basics','Inicio'),play:t('Games','Juegos'),make:t('Create','Crear')};
 const hidden=choice.style==='question'&&revealed!==row.key;
 return <section className="xf-panel" data-open={settings} aria-label={t('Quick finds','Hallazgos')}>
 <div className="xf-line"><Sparkles size={18}/><b>{t('Quick finds','Hallazgos')}</b>
 <button aria-expanded={settings} onClick={()=>edit(!settings)} title={t("Personalize quick finds","Personalizar hallazgos")}>{settings?<Check size={16}/>:<Settings2 size={16}/>}{settings?t('Done','Listo'):titles[choice.topic]}</button></div>
 {settings?<div className="xf-settings">
 <b>{t('Choose an interest','Elige un interés')}</b>
 <div className="ex-switch">{prefs.map(topic=><button key={topic} aria-pressed={choice.topic===topic} onClick={()=>store({...choice,topic,key:''})}>{titles[topic]}</button>)}</div>
 <div className="ex-switch">{(['question','direct'] as const).map(style=><button key={style} aria-pressed={style===choice.style} onClick={()=>store({...choice,style})}>{style==='direct'?t('Fact first','Dato primero'):t('Question first','Pregunta primero')}</button>)}</div>
 <small>{t('Your format and place stay in this browser.','Tus opciones se guardan en este navegador.')}</small>
 <button onClick={()=>store(parsePrefs(null))}>{t('Reset choices','Restablecer')}</button></div>:<>
 <Face row={row} es={es} key={row.key} hidden={hidden} show={()=>reveal(row.key)} advance={()=>open(row)}/>
 <div className="xf-step"><button aria-label={t('Previous find','Hallazgo anterior')} disabled={!i} onClick={()=>store({...choice,key:items[i-1].key})}><ChevronLeft size={19}/></button>
 <span aria-live="polite">{i+1} / {items.length}</span>
 <button aria-label={t('Next find','Siguiente hallazgo')} disabled={i===items.length-1} onClick={()=>store({...choice,key:items[i+1].key})}><ChevronRight size={19}/></button></div></>}
 {error&&<small role="status">{t('Preferences are temporary.','Preferencias temporales.')}</small>}</section>
}
export function Connections({projects,es,selected,open}:{projects:Project[];es:boolean;selected:Project;open:(p:Project)=>void}){
 const t=(a:string,b:string)=>es?b:a;
 const labels:Record<string,string>={play:t('Both list games','Ambos ofrecen juegos'),make:t('Creative tools or art','Herramientas creativas o arte'),research:t('Research tools','Herramientas de análisis'),wallet:t('Wallet tools','Carteras'),contract:t('Both list NFT contracts','Ambos tienen contratos NFT'),category:t('Same category','Misma categoría')};
 const matches=related(selected,projects);
 return <div className="xf-connections">
 {matches.map(({p,reason})=><button key={p.id} onClick={()=>open(p)}><img src={imageFor(p)} alt=""/><span><b>{p.name}</b><small>{labels[reason]}</small></span></button>)}
 {!matches.length&&<p>{t('No shared features in the directory.','Sin características en común en el directorio.')}</p>}</div>
}

// Quantize a small, same-origin image sample. Keep the brightest saturated cluster.
export function illuminate(image:HTMLImageElement){
 if(!image.naturalWidth||new URL(image.src).origin!==location.origin)return;
 const box=image.closest<HTMLElement>('.ds-cinema,.ex-card,.ex-detail');
 if(!box)return;
 try{
  const canvas=document.createElement('canvas');canvas.width=canvas.height=16;
  const c=canvas.getContext('2d');if(!c)return;
  c.drawImage(image,0,0,16,16);
  const pixels=c.getImageData(0,0,16,16).data;
  const buckets=new Map<number,number>();let best=0,color='';
  for(let i=0;i<pixels.length;i+=4){
   const [r,g,b,a]=pixels.subarray(i,i+4),hi=Math.max(r,g,b),sat=hi-Math.min(r,g,b);
   if(a<180||sat<30||hi<75)continue;
   const id=(r>>5)*64+(g>>5)*8+(b>>5);
   const score=(buckets.get(id)||0)+sat*hi;
   buckets.set(id,score);
   if(score>best){best=score;color='rgb('+r+' '+g+' '+b+')'}
  }
  if(color)box.style.setProperty('--cast',color);
 }catch{/* Cross-origin images keep the catalog accent. */}
}
