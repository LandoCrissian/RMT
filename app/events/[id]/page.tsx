import {eventMetadata,renderEvent,type EventPageProps} from '@/lib/server/public-event-page';
export const dynamic='force-dynamic';
export function generateMetadata(props:EventPageProps){return eventMetadata(props,'en');}
export default function Page(props:EventPageProps){return renderEvent(props,'en');}
