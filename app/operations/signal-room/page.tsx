import type {Metadata} from 'next';
import {SignalRoomPage} from '@/components/SignalRoomPage';
import {publicPageAlternates} from '@/lib/public-locales';

export const metadata:Metadata={title:'Signal Room · LAMMB Labs | RMT',description:'Replay illustrative LAMMB Labs decisions and inspect the evidence, risk checks, and paper accounting. No live connection.',alternates:publicPageAlternates('signalRoom','en')};
export default function Page(){return <SignalRoomPage/>;}
