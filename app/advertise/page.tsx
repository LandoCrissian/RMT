import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import {PUBLIC_SPONSORSHIPS_ENABLED} from '@/lib/rmt-commercial';
import AdvertisingDesk from '@/components/AdvertisingDesk';
export const metadata:Metadata=PUBLIC_SPONSORSHIPS_ENABLED?{title:'Sponsor a project | RMT',description:'Clearly labeled 30-day sponsorships for verified RMT project owners.'}:{title:'Page not found | RMT',robots:{index:false,follow:false}};
export default function Advertise(){if(!PUBLIC_SPONSORSHIPS_ENABLED)notFound();return <AdvertisingDesk/>;}
