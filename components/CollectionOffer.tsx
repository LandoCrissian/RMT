'use client';
import type {ProjectOffer} from './use-directory-floors';
import {marketPrice} from '@/lib/market-display';
import {useMarketCurrency} from './MarketCurrency';
import {usePublicLocale} from './PublicLocaleContext';

export default function CollectionOffer({offer,compact=false,showTime=false}:{offer:ProjectOffer;compact?:boolean;showTime?:boolean}){
 const {language,t}=usePublicLocale(),{currency}=useMarketCurrency(),es=language==='es', q=offer.observation;
 const label=es?'Mejor oferta':'Top offer';
 const status=q?.kind==='none'?(es?'Sin ofertas':'No offers'):(es?'No disponible':'Unavailable');
 const quote=q?.kind==='offer'?marketPrice(q.wei,offer.usd?.centsPerEth,currency,language,'WETH'):null;
 const native=q?.kind==='offer'&&quote?.approximate?marketPrice(q.wei,undefined,'ETH',language,'WETH').text:null;
 const amount=quote?.text;
 const stamp=q?new Date(q.observedAt).toLocaleString(language):null;
 if(compact)return <span className={'directory-floor-badge directory-offer-badge market-quote'+(q?.kind==='offer'?' is-quoted':'')}
  title={label+' · OpenSea'+(stamp?' · '+stamp:'')+(native?' · '+native:'')}
  aria-label={label+' · OpenSea · '+(amount??status)}><span>{label}</span><strong>{amount??status}</strong>{showTime&&q&&<time dateTime={new Date(q.observedAt).toISOString()}>{new Date(q.observedAt).toLocaleTimeString(language,{hour:'numeric',minute:'2-digit'})}</time>}</span>;
 return <div className="pi-signal pi-offer"><span>{label}</span><strong>{amount??status}</strong>
  <small>{native?native+' · ':''}{es?'Oferta de colección · OpenSea':'Collection offer · OpenSea'}</small>
  {q&&<small className="premium-observation">{t('Current observation')}</small>}
  {q&&<small><time dateTime={new Date(q.observedAt).toISOString()}>{new Date(q.observedAt).toLocaleString(language,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'})}</time></small>}
 </div>;
}
