import type {Metadata} from 'next';
import LammbMarketDesk from '@/components/LammbMarketDesk';
export const metadata:Metadata={title:'Operator Market Desk | LAMMB Vault',robots:{index:false,follow:false}};
export default function Market(){return <LammbMarketDesk/>;}
