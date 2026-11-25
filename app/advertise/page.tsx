import type {Metadata} from 'next';
import AdvertisingDesk from '@/components/AdvertisingDesk';
export const metadata:Metadata={title:'Sponsor a project | RMT',description:'Clearly labeled 30-day sponsorships for verified RMT project owners.'};
export default function Advertise(){return <AdvertisingDesk/>;}
