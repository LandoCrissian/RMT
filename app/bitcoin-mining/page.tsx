import {publicPageAlternates} from '@/lib/public-locales';
import type {Metadata} from 'next';
import LammbMarketDesk from '@/components/LammbMarketDesk';
import {database} from '@/lib/server/runtime';
import {marketPublicOverview} from '@/lib/server/lammb-market';

export const dynamic='force-dynamic';
export const metadata:Metadata={
  title:'Bitcoin Mining Desk | RMT',
  description:'Follow measured Bitcoin mining costs, Braiins paper-market signals, and verified LAMMB royalties. No wallet needed for the public dashboard.',
  alternates:publicPageAlternates('mining','en'),
  robots:{index:true,follow:true},
};
export default async function Market(){
  // The server-rendered overview is intentionally the same public projection
  // for every visitor. Wallet and owner responses are fetched separately.
  const initial=await Promise.resolve().then(()=>marketPublicOverview(database())).catch(()=>null);
  return <LammbMarketDesk initial={initial}/>;
}
