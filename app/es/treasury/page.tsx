import type {Metadata} from 'next';
import {RmtPublicTreasury} from '@/components/RmtPublicTreasury';
import {database} from '@/lib/server/runtime';
import {royaltySummary} from '@/lib/server/lammb-royalties';
import {publicPageAlternates} from '@/lib/public-locales';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Tesorería | RMT',description:'Recibos de regalías verificados, separados de los resultados simulados.',alternates:publicPageAlternates('treasury','es')};
export default async function Treasury(){
 const data=await Promise.resolve().then(()=>royaltySummary(database())).catch(()=>null);
 return <RmtPublicTreasury data={data} es/>;
}
