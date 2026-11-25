import {calendarMetadata,renderCalendar} from '@/lib/server/public-calendar';
export const dynamic='force-dynamic';
export const metadata=calendarMetadata('es');
export default function Page(){return renderCalendar('es');}
