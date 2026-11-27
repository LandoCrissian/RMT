import type {Metadata} from 'next';
import LammbMarketDesk from '@/components/LammbMarketDesk';
import {database} from '@/lib/server/runtime';
import {marketPublicOverview} from '@/lib/server/lammb-market';
import {publicPageAlternates} from '@/lib/public-locales';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Panel de minería de Bitcoin | RMT',description:'Consulta cotizaciones observadas y resultados simulados de minería de Bitcoin.',alternates:publicPageAlternates('mining','es')};
export default async function Market(){
 const initial=await Promise.resolve().then(()=>marketPublicOverview(database())).catch(()=>null);
 return <LammbMarketDesk initial={initial} es/>;
}
