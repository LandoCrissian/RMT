import type {Metadata} from 'next';
import {SignalRoomPage} from '@/components/SignalRoomPage';
import {publicPageAlternates} from '@/lib/public-locales';

export const metadata:Metadata={title:'Sala de señales · LAMMB Labs | RMT',description:'Revisa decisiones ilustrativas de LAMMB Labs y su evidencia, controles de riesgo y contabilidad simulada. Sin conexión en vivo.',alternates:publicPageAlternates('signalRoom','es')};
export default function Page(){return <SignalRoomPage es/>;}
