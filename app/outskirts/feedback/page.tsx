import OutskirtsFeedbackInbox from '@/components/OutskirtsFeedbackInbox';
import type {Metadata} from 'next';
export const metadata:Metadata={title:'Outskirts Playtest Feedback | RMT Owner',robots:{index:false,follow:false}};
export default function Page(){return <OutskirtsFeedbackInbox/>;}
