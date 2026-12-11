import {database,runtime} from '@/lib/server/runtime';
import {catalog} from '@/lib/server/repository';
import {readDirectoryFloorSnapshot} from '@/lib/server/directory-floors';
import {readDirectoryOfferSnapshot} from '@/lib/server/directory-offers';
import {readMarket} from '@/lib/server/market-intelligence';
import {readForwardChainMarket} from '@/lib/server/chain-market';
import {publicRadarObservations,readRadarObservations} from '@/lib/server/radar-observability';
import {forwardAnchor} from '@/lib/server/forward-anchor';
import {publicMarkets,finalizedHistory,type Lane} from '@/lib/ecosystem';
import {listApps} from '@/lib/app-center';
import type {PublicLanguage} from '@/lib/public-locales';
import Intelligence from './Intelligence';
import './intelligence.css';

export default async function Ecosystem({lang}:{lang:PublicLanguage}){
 const now=Date.now(),bucket=runtime().BUCKET;
 const [directory,floors,offers,market,forward,radar,log]=await Promise.all([
  Promise.resolve().then(()=>catalog(database())).catch(()=>null),
  readDirectoryFloorSnapshot(bucket,now).catch(()=>null),readDirectoryOfferSnapshot(bucket,now).catch(()=>null),
  readMarket(bucket,now).catch(()=>null),readForwardChainMarket(bucket,now).catch(()=>null),
  bucket?publicRadarObservations(bucket,now).catch(()=>null):null,bucket?readRadarObservations(bucket).catch(()=>null):null
 ]);
 const rows=publicMarkets(directory?.projects??[],floors?.quotes??{},offers?.quotes??{},market?.trends??[],now);
 const lanes:Lane[]=['mints','phases','deployments'].map(id=>radar?.coverage?.find(r=>r.id===id)??{id,through:null,remaining:null,at:null,state:'unavailable'});
 lanes.push({id:'sales',through:forward?.through??null,remaining:forward?.lagBlocks??null,at:forward?.asOf??null,state:forward?.status??'unavailable'});
 return <Intelligence lang={lang} data={{now,projects:directory?.projects.length??null,apps:listApps().length,rows,lanes,anchor:forwardAnchor.block,
  history:finalizedHistory(log?.runs??[],now),snapshot:market?.asOf??null,covered:market?.covered??null}}/>;
}
