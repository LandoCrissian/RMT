import {guideMetadata,renderGuide} from '@/lib/server/public-guide';
export const dynamic = 'force-dynamic';
export const metadata=guideMetadata('en');
export default function Guide(){return renderGuide('en');}
