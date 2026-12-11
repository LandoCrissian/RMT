import Ecosystem from '@/components/Ecosystem';
import {publicPageAlternates} from '@/lib/public-locales';
export const dynamic='force-dynamic';
export const metadata={title:'Ecosystem Intelligence | RMT',description:'Explore Robinhood Chain block progress, collection floors, top offers and verified sales on RMT.',alternates:publicPageAlternates('ecosystem','en')};
export default function Page(){return <Ecosystem lang="en"/>;}
