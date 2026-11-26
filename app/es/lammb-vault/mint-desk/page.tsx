import {LammbMintDesk} from '@/components/LammbMintDesk';
import '@/components/lammb-mint-desk.css';
import type {Metadata} from 'next';
export const metadata:Metadata={title:'Mint Desk | RMT',description:'Fases de acuñación y requisitos de acceso revisados en Robinhood Chain.',robots:{index:false,follow:false}};
export default function Page(){return <LammbMintDesk language="es"/>;}
