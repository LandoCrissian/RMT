'use client';
import {marketPrice} from '@/lib/market-display';
import type {ProjectFloor} from '@/lib/directory-floor-label';
import {useMarketCurrency} from './MarketCurrency';
import {usePublicLocale} from './PublicLocaleContext';

export function CompactFloorQuote({floor,showTime=false}:{floor:ProjectFloor;showTime?:boolean}){
 const {t,language}=usePublicLocale(),{currency}=useMarketCurrency();
 const price=marketPrice(floor.wei,floor.cardUsd?.centsPerEth,currency,language);
 const stale=floor.stale||price.approximate&&floor.cardUsd?.stale;
 const asOf=price.approximate?(floor.cardUsd?.asOf??floor.observedAt):floor.observedAt;
 const stamp=new Date(asOf).toLocaleString(language);
 const title=t(stale?'Last known floor':'Lowest active OpenSea listing')+' · OpenSea · '+stamp+(price.approximate?' · '+t('USD estimate'):'');
 return <span className={'directory-floor-badge market-quote'+(stale?' directory-floor-stale':'')} title={title} aria-label={title+' · '+price.text}>
  <span>{t(stale?'Last floor':'Floor')}</span><strong>{price.text}</strong>{showTime&&<time dateTime={new Date(asOf).toISOString()}>{new Date(asOf).toLocaleTimeString(language,{hour:'numeric',minute:'2-digit'})}</time>}
 </span>;
}
