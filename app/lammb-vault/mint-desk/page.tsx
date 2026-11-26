import {LammbMintDesk} from '@/components/LammbMintDesk';
import '@/components/lammb-mint-desk.css';
import type {Metadata} from 'next';
export const metadata:Metadata={title:'Mint Desk | RMT',description:'Reviewed Robinhood Chain mint phases and access rules.',robots:{index:false,follow:false}};
export default function Page(){return <LammbMintDesk/>;}
