import type {Metadata} from 'next';
import {LammbMiningOwner} from '@/components/LammbMiningOwner';

export const metadata:Metadata={
 title:'Mining Desk Owner Access | RMT',
 robots:{index:false,follow:false},
 alternates:{canonical:'/lammb-vault/market/owner'},
};

export default function OwnerPage(){return <LammbMiningOwner/>;}
