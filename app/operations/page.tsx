import type {Metadata} from 'next';
import {RmtPublicOperations} from '@/components/RmtPublicOperations';
import {publicPageAlternates} from '@/lib/public-locales';
export const metadata:Metadata={title:'Public Operations | RMT',description:'Mint Radar, Bitcoin mining research, and verified royalties, open to everyone.',alternates:publicPageAlternates('operations','en')};
export default function Operations(){return <RmtPublicOperations/>;}
