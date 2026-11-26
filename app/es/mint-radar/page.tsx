import '@/components/rmt-public-operations.css';
import {runtime} from '@/lib/server/runtime';
import {readMintRadar} from '@/lib/server/lammb-mint-radar';
import {readRadarProfiles} from '@/lib/server/mint-collaboration-sources';
import {LammbLiveRadar} from '@/components/LammbLiveRadar';
import {LammbMintDesk} from '@/components/LammbMintDesk';
import '@/components/lammb-mint-desk.css';
import type {Metadata} from 'next';
import {publicPageAlternates} from '@/lib/public-locales';
export const metadata:Metadata={title:'Radar de acuñación | RMT',description:'Fases de acuñación y requisitos de acceso revisados en Robinhood Chain.',alternates:publicPageAlternates('mintRadar','es')};
export const dynamic='force-dynamic';
export default async function Page(){const now=Date.now(),env=runtime();const {r}=await readMintRadar(env.BUCKET,now).catch(()=>({r:null}));const profiles=await readRadarProfiles(env.DB,r?.frames??[],now,r?.discovered).catch(()=>({}));return <LammbMintDesk language="es" radar={<LammbLiveRadar r={r} profiles={profiles} finder={env.RMT_PUBLIC_MINT_FINDER==='1'} chainPreview={env.RMT_NFT_DISCOVERY_PREVIEW==='1'&&env.RMT_NFT_DISCOVERY_PROVISIONAL==='1'} now={now} es={true}/>}/>;}
