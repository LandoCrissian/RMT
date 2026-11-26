import '@/components/rmt-public-operations.css';
import {runtime} from '@/lib/server/runtime';
import {readPublicMintFinder} from '@/lib/server/public-mint-finder';
import {publicMintKeys} from '@/lib/public-mint-finder';
import {readAutonomousMintDrops,withAutonomousMintDrops} from '@/lib/server/autonomous-mint-radar';
import {readMintRadar} from '@/lib/server/lammb-mint-radar';
import {readRadarProfiles} from '@/lib/server/mint-collaboration-sources';
import {LammbLiveRadar} from '@/components/LammbLiveRadar';
import {LammbMintDesk} from '@/components/LammbMintDesk';
import '@/components/lammb-mint-desk.css';
import type {Metadata} from 'next';
import {publicPageAlternates} from '@/lib/public-locales';
export const metadata:Metadata={title:'Radar de acuñación | RMT',description:'Fases de acuñación y requisitos de acceso revisados en Robinhood Chain.',alternates:publicPageAlternates('mintRadar','es')};
export const dynamic='force-dynamic';
export default async function Page(){const now=Date.now(),env=runtime();const finder=env.RMT_PUBLIC_MINT_FINDER==='1';
const [{r:market},terms,discovered]=await Promise.all([readMintRadar(env.BUCKET,now).catch(()=>({r:null})),finder?readPublicMintFinder(env.BUCKET,env.DB,now).catch(()=>null):null,env.RMT_NFT_DISCOVERY_PUBLIC==='1'?readAutonomousMintDrops(env.BUCKET,env.DB,now).catch(()=>[]):[]]);
const r=withAutonomousMintDrops(market,discovered,now);
const profiles=await readRadarProfiles(env.DB,r?.frames??[],now,r?.discovered,[...(finder?publicMintKeys:[]),...discovered.flatMap(x=>x.marketplaceSlug?[x.marketplaceSlug]:[])]).catch(()=>({}));
return <LammbMintDesk language="es" radar={<LammbLiveRadar r={r} profiles={profiles} finder={finder} terms={terms} now={now} es={true}/>}/>;}
