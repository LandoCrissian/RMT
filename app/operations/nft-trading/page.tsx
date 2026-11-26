import {RmtNftTrading} from '@/components/RmtNftTrading';
import {publicPageAlternates} from '@/lib/public-locales';
export const dynamic='force-dynamic';
export const metadata={title:'NFT Paper Trading | RMT',alternates:publicPageAlternates('nftPaper','en')};
export default function Page(){return <RmtNftTrading/>;}
