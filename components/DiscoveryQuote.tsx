'use client';

import type {ReactNode} from 'react';
import {validFloorQuote} from '@/lib/directory-floor-label';
import {validOffer} from '@/lib/directory-offer';
import {marketPrice} from '@/lib/market-display';
import {useMarketCurrency} from './MarketCurrency';
import type {useDirectoryFloors} from './use-directory-floors';

type Props = {
  id: string;
  floors: ReturnType<typeof useDirectoryFloors>;
  es: boolean;
  now: number;
  fallback?: ReactNode;
};

export default function DiscoveryQuote({id, floors, es, now, fallback = null}: Props) {
  const {currency} = useMarketCurrency();
  const locale = es ? 'es-US' : 'en-US';
  const floor = floors.floorFor(id);
  const {observation: bid, usd} = floors.offerFor(id);
  const rows = [];
  // Each side has its own expiry. A missing conversion falls back to the native unit.
  if (floor && !floor.stale && validFloorQuote(floor, now)) {
    const price = marketPrice(floor.wei, floor.cents, currency, locale);
    rows.push({label: es ? 'Mínimo' : 'Floor', price, at: floor.observedAt});
  }
  if (bid?.kind === 'offer' && validOffer(bid, now)) {
    const price = marketPrice(bid.wei, usd?.stale ? undefined : usd?.centsPerEth, currency, locale, 'WETH');
    rows.push({label: es ? 'Oferta' : 'Bid', price, at: bid.observedAt});
  }
  if (!rows.length) return fallback;

  const times = [...new Set(rows.map(row => row.at).sort((a,b) => a-b)
    .map(at => new Date(at).toISOString().slice(11,16)))];
  return <small className="discovery-quote" style={{display:'grid', fontVariantNumeric:'tabular-nums'}}>
    {rows.map(({label, price, at}) => {
      const stamp = new Date(at).toISOString().slice(0,16).replace('T', ' ') + ' UTC';
      return <span key={label} title={'OpenSea · ' + stamp}>
        {label} <b>{price.text}</b>
      </span>;
    })}
    <span style={{fontSize:'.75rem'}}>OpenSea · {times.join('–')} UTC</span>
  </small>;
}
