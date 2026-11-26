import type {Metadata} from 'next';
import {RmtPublicOperations} from '@/components/RmtPublicOperations';
import {publicPageAlternates} from '@/lib/public-locales';
export const metadata:Metadata={title:'Operaciones públicas | RMT',description:'Radar de acuñación, análisis de minería de Bitcoin y regalías verificadas.',alternates:publicPageAlternates('operations','es')};
export default function Operations(){return <RmtPublicOperations es/>;}
