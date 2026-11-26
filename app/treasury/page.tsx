import type {Metadata} from 'next';
import {RmtPublicTreasury} from '@/components/RmtPublicTreasury';
import {database} from '@/lib/server/runtime';
import {royaltySummary} from '@/lib/server/lammb-royalties';
import {publicPageAlternates} from '@/lib/public-locales';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Treasury | RMT',description:'Verified LAMMB creator royalty receipts, separate from simulated results.',alternates:publicPageAlternates('treasury','en')};
export default async function Treasury(){
 const data=await Promise.resolve().then(()=>royaltySummary(database())).catch(()=>null);
 return <RmtPublicTreasury data={data} />;
}
