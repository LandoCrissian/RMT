import {RmtNftTrading} from '@/components/RmtNftTrading';
import {publicPageAlternates} from '@/lib/public-locales';
export const dynamic='force-dynamic';
export const metadata={title:'Trading NFT simulado | RMT',alternates:publicPageAlternates('nftPaper','es')};
export default function Page(){return <RmtNftTrading es/>;}
