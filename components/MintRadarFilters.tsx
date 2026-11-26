'use client';
import {useState,type ReactNode} from 'react';

type Access='public'|'holders'|'unverified';
export function MintWalletShortcut({es}:{es:boolean}){
 return <a className="button button-outline" href="#mint-wallet" onClick={()=>{
  const drawer=document.getElementById('mint-wallet');
  if(drawer instanceof HTMLDetailsElement)drawer.open=true;
 }}>{es?'Consultar billetera':'Check a wallet'}</a>;
}
export function MintRadarFilters({cards,es}:{cards:{id:string;access:Access;content:ReactNode}[];es:boolean}){
 const [filter,setFilter]=useState<'all'|Access>('all');
 const labels={all:es?'Todas':'All',public:es?'Públicas':'Public',holders:es?'Titulares':'Holder access',unverified:es?'Por confirmar':'To confirm'};
 const shown=cards.filter(card=>filter==='all'||card.access===filter);
 return <>
  <div className="md-filter" role="group" aria-label={es?'Filtrar por acceso':'Filter by access'}>{(['all','public','holders','unverified'] as const).map(key=><button type="button" key={key} aria-pressed={filter===key} onClick={()=>setFilter(key)}>{labels[key]}</button>)}</div>
  <p className="sr-only" role="status">{shown.length} {es?(shown.length===1?'resultado':'resultados'):(shown.length===1?'result':'results')}</p>
  {shown.length?<div className="md-cards md-announced">{shown.map(card=><div key={card.id}>{card.content}</div>)}</div>:<p className="md-rank-note">{es?'No hay anuncios de este tipo. Prueba con otro filtro.':'No announcements match this filter. Try another one.'}</p>}
 </>;
}
