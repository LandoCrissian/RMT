'use client';
import type {ProjectOffer} from './use-directory-floors';
import {formatFloorEth,formatFloorUsd} from '@/lib/directory-floor-label';
import {usePublicLocale} from './PublicLocaleContext';

export default function CollectionOffer({offer,compact=false}:{offer:ProjectOffer;compact?:boolean}){
 const {language}=usePublicLocale(),es=language==='es', q=offer.observation;
 const label=es?'Mejor oferta':'Top offer';
 const status=q?.kind==='none'?(es?'Sin ofertas':'No offers'):(es?'No disponible':'Unavailable');
 const eth=q?.kind==='offer'?formatFloorEth(q.wei,language)+' WETH':null;
 const estimate=q?.kind==='offer'&&offer.usd?formatFloorUsd(q.wei,offer.usd.centsPerEth,language):null;
 const amount=estimate?(estimate.startsWith('<')?estimate:'≈'+estimate):eth;
 if(compact)return <span className={'directory-floor-badge directory-offer-badge'+(q?.kind==='offer'?' is-quoted':'')}
  title={label+' · OpenSea'+(q?' · '+new Date(q.observedAt).toLocaleString(language):'')+(eth?' · '+eth:'')}
  aria-label={label+' · OpenSea · '+(amount??status)}>{label} · {amount??status}</span>;
 return <div className="pi-signal pi-offer"><span>{label}</span><strong>{amount??status}</strong>
  <small>{eth&&estimate?eth+' · ':''}{es?'Oferta de colección · OpenSea':'Collection offer · OpenSea'}</small>
  {q&&<small><time dateTime={new Date(q.observedAt).toISOString()}>{new Date(q.observedAt).toLocaleString(language,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'})}</time></small>}
 </div>;
}
