import {calendarMetadata,renderCalendar} from '@/lib/server/public-calendar';
export const dynamic='force-dynamic';
export const metadata=calendarMetadata('en');
export default function Page(){return renderCalendar('en');}
