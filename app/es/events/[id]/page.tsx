import {eventMetadata,renderEvent,type EventPageProps} from '@/lib/server/public-event-page';
export const dynamic='force-dynamic';
export function generateMetadata(props:EventPageProps){return eventMetadata(props,'es');}
export default function Page(props:EventPageProps){return renderEvent(props,'es');}
