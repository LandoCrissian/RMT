import {ArrowLeft} from 'lucide-react';

const tools=[
 {id:'mints',en:'Mint Radar',es:'Radar',path:'/mint-radar',translated:true},
 {id:'paper',en:'Paper Trading',es:'Trading simulado',path:'/operations/nft-trading',translated:true},
 {id:'mining',en:'Mining',es:'Minería',path:'/bitcoin-mining',translated:true},
 {id:'treasury',en:'Treasury',es:'Tesorería',path:'/treasury',translated:true},
] as const;
const signal={id:'signal',en:'Signal Room',es:'Sala de señales',path:'/operations/signal-room',translated:true} as const;
type Utility=typeof tools[number]['id']|typeof signal.id;

export function RmtOperationsNav({active,es=false,owner=false,contentId="operations-content"}:{active?:Utility;es?:boolean;owner?:boolean;contentId?:string}){
 const prefix=es?'/es':'';
 const current=active==='signal'?signal:tools.find(tool=>tool.id===active);
 const alternate=(!active||current?.translated)?(es?'':'/es')+(current?.path??'/operations'):null;
 return <header className="ops-top">
  <a className="skip-link" href={"#"+contentId}>{es?'Saltar al contenido':'Skip to content'}</a>
  <div className="ops-topline">
   <a href={es?'/es':'/'} className="ops-brand" aria-label={es?'Inicio de RMT':'RMT home'}><img src="/icons/rmt-mark-v5.png" width="27" height="27" alt=""/><strong>RMT<span>.</span></strong></a>
   {owner?<a className="ops-back" href="/bitcoin-mining"><ArrowLeft size={14} aria-hidden="true"/> Mining Desk</a>:active?<a className="ops-back" href={prefix+'/operations'}><ArrowLeft size={14} aria-hidden="true"/>{es?'Operaciones':'Operations'}</a>:null}
   {alternate&&!owner&&<a className="ops-language" href={alternate} hrefLang={es?'en':'es'} lang={es?'en':'es'}>{es?'English':'Español'}</a>}
  </div>
  {!owner&&<nav className="ops-utility-nav" aria-label={es?'Herramientas de operaciones':'Operations tools'}>
   <a className="ops-overview-link" href={prefix+'/operations'} aria-current={!active?'page':undefined}>{es?'Resumen':'Overview'}</a>
   {tools.map(tool=><a key={tool.id} href={(tool.translated?prefix:'')+tool.path} aria-current={active===tool.id?'page':undefined}
    aria-label={es&&!tool.translated?tool.es+' (en inglés)':undefined}>{es?tool.es:tool.en}</a>)}
  </nav>}
 </header>;
}
