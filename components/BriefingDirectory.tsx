'use client';
import {Pages} from './ExplorePages';
import {useState} from 'react';
import {Blocks,BookMarked,Bookmark,Check,ChevronRight,Copy,Landmark,Layers3,Orbit,ScanLine,Shapes,Wrench} from 'lucide-react';
import {asOf,compareAddress,connected,sections,type Item,type Section} from '@/lib/briefing-directory';
import {discoveryIcon} from '@/lib/discovery-icons';
export function ContractArt({address,src}:{address:string;src?:string}){
 const [bad,fail]=useState('');
 if(src&&src!==bad)return <img className="br-icon" loading="lazy" alt="" src={src} onError={()=>fail(src)}/>;
 const hue=parseInt(address.slice(-4),16)%360;
 return <svg className="br-icon" aria-hidden viewBox="0 0 5 5" style={{background:'hsl('+hue+' 30% 18%)',color:'hsl('+hue+' 80% 73%)'}}>
 {Array.from({length:25},(_,i)=>{
  const x=i%5,y=Math.floor(i/5);
  return parseInt(address[2+y*3+Math.min(x,4-x)],16)%2?<rect key={i} x={x} y={y} width={1} height={1} rx={.18} fill="currentColor"/>:null
 })}
 </svg>
}
function Mark({item}:{item:Item}){
 const src=item.artwork??discoveryIcon(item.ticker??item.id);
 const Icon=item.record?Blocks:icons[item.group];
 const [bad,fail]=useState(false);
 if(item.record)return <ContractArt address={item.record.address} src={item.record.artwork}/>;
 return src&&!bad?<img className="br-icon" loading="lazy" src={src} alt="" onError={()=>fail(true)}/>:<Icon aria-hidden size={19}/>;
}
const icons={launch:Orbit,defi:Landmark,stocks:Layers3,builders:Shapes,tools:Wrench};
const short=(s:string)=>s.slice(0,8)+'…'+s.slice(-6);
type Select=(item:Item)=>void;
type Base={es:boolean;items:Item[];open:Select};
export function DirectoryMenu({es,items,choose}:{es:boolean;items:Item[];choose:(k:Section)=>void}){
 return <div className="br-groups">{(Object.keys(sections) as Section[]).map(k=>{
  const Icon=icons[k],count=items.filter(i=>i.group===k).length;
  return <button key={k} className={'br-'+k} onClick={()=>choose(k)}><Icon size={19}/><span>{sections[k][es?1:0]}</span>{(k!=='launch'||count>0)&&<b>{count}</b>}</button>;
 })}</div>;
}
export function DirectoryRows({items,open,es,value,change}:Base&{value?:number;change?:(value:number)=>void}){
 return <Pages className="br-results" es={es} value={value} change={change}>{items.map(item=>{
  return <button key={item.id} className={'br-result br-'+item.group} onClick={()=>open(item)}>
   <Mark item={item}/><span><b>{item.name}</b><small>{item.label}</small>{item.address&&<code>{short(item.address)}</code>}</span>
   <ChevronRight size={17} aria-hidden/></button>;
 })}
 </Pages>;
}
export function Related({item,items,open,es}:Base&{item:Item}){
 const rows=connected(item,items);
 if(!rows.length)return null;
 const t=(a:string,b:string)=>es?b:a;
 return <div className="br-related">
 <b>{item.record?t('Launch quote asset','Activo de cotización al lanzamiento'):item.ticker?t('Launches using this token','Lanzamientos con este token'):item.id==='uniswap'?t('Pool registrations','Registros de fondos'):item.id==='pons'?t('Launch records','Registros de lanzamiento'):t('Related contract','Contrato relacionado')}</b>
 {(item.record||item.ticker)&&<small>{t('The launch referenced this token for pricing. This does not show issuer backing.','El lanzamiento usó este token como referencia de precio. Esto no implica respaldo del emisor.')}</small>}
 <DirectoryRows key={item.id} items={rows} es={es} open={open}/></div>;
}
export function DirectoryDetail({item,items,es,open,back,saved,toggle,base}:Base&{item:Item;back:()=>void;saved:boolean;toggle:()=>void;base:string}){
 const [mode,switchTo]=useState('about');
 const [typed,edit]=useState(''),[copied,setCopy]=useState('');
 const t=(a:string,b:string)=>es?b:a;
 const check=item.address?compareAddress(item.address,typed):null;
 const alt=check==='different'?items.find(r=>r.address===typed.trim().toLowerCase()):null;
 return <div className="br-reference">
 <button className="br-back" onClick={back}>{t('Back','Volver')}</button>
 <div className="br-identity"><Mark item={item}/><div><small>{sections[item.group][es?1:0]} · {item.address?'4663':'RMT'}</small><h3>{item.name}</h3></div>
 <button className="br-book" aria-pressed={saved} onClick={toggle}>{saved?<BookMarked size={16}/>:<Bookmark size={16}/>}{saved?t('Saved','Guardado'):t('Save','Guardar')}</button></div>
 {item.address&&<div className="br-switch">{[['about',t('Overview','Resumen')],['check',t('Verify','Verificar')],['more',t('Sources','Fuentes')]].map(([k,n])=><button key={k} aria-pressed={mode===k} onClick={()=>switchTo(k)}>{n}</button>)}</div>}
 {mode==='about'&&<><b>{item.label}</b>{item.ticker&&<small>{t('Image identifies the company or fund sponsor. Verify the token by contract.','La imagen identifica a la empresa o al gestor del fondo. Verifica el contrato.')}</small>}<p>{item.about}</p>{item.ticker&&<small>{t('Registry snapshot','Registro')} · {asOf.slice(0,10)}</small>}</>}
 {item.address&&mode==='check'&&<>
 <div className="br-address"><code>{item.address}</code><button aria-label={t('Copy contract','Copiar contrato')} onClick={async()=>{
  try{await navigator.clipboard.writeText(item.address!);setCopy(t('Copied','Copiado'));}catch{setCopy(t('Select the address to copy.','Selecciona la dirección para copiarla.'));}
 }}><Copy size={16}/></button></div>
 <small role="status">{copied|| (item.ticker?t('Robinhood registry snapshot','Registro de Robinhood')+' · '+asOf.slice(0,10)+' UTC':
 t('Contract code observed at block 136,048,366','Código observado en el bloque 136.048.366'))}</small>
 <div className="br-check"><label><ScanLine size={18}/>{t('Does your address match?','¿Coincide tu dirección?')}
 <input value={typed} onChange={e=>edit(e.target.value)} autoCapitalize="none" autoComplete="off" spellCheck={false} placeholder={t('Paste a contract address','Pega una dirección de contrato')} /></label>
 <small aria-live="polite" data-result={typed.trim()?check:'empty'}>{!typed.trim()?t('Compared on this device.','La comparación se realiza en este dispositivo.'):check==='match'?t('Exact address match on chain 4663. This check only confirms identity.','La dirección coincide en la red 4663. Solo se confirma la identidad.'):check==='different'?t('Different address.','Dirección diferente.')+' '+(alt?t('Matches ','Coincide con ')+alt.name+' · '+alt.label:t('Unknown to this snapshot.','No figura en este registro.')):t('Enter 0x and 40 hexadecimal characters.','Escribe 0x y 40 caracteres hexadecimales.')}</small>
 {check==='match'&&<Check size={17} aria-hidden/>}</div></>}
 {(!item.address||mode==='more')&&<>
 <div className="br-links">
 {item.source&&<a target="_blank" rel="noopener noreferrer" href={item.source}>{t('Source','Fuente')} </a>}
 {item.address&&<a target="_blank" rel="noopener noreferrer" href={'https://robinhoodchain.blockscout.com/address/'+item.address}>Blockscout </a>}
 {item.route&&<a href={base+item.route}>{item.group==='builders'?t('Project page','Ver proyecto'):t('RMT guide','Guía de RMT')}</a>}
 </div>
 <Related item={item} items={items} es={es} open={open}/></>}
 </div>;
}
