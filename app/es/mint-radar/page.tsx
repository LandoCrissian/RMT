import {readPaperDesk} from '@/lib/server/lammb-nft-paper';
import {seedPaper} from '@/lib/lammb-nft-paper';
import {LammbNftPaper} from '@/components/LammbNftPaper';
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
export default async function Page(){const now=Date.now(),env=runtime();const [{r,profiles},paper]=await Promise.all([readMintRadar(env.BUCKET,now).then(async ({r})=>({r,profiles:await readRadarProfiles(env.DB,r.frames,now).catch(()=>({}))})).catch(()=>({r:null,profiles:{}})),readPaperDesk(env.BUCKET,now).catch(()=>null)]);return <LammbMintDesk language="es" radar={<><LammbLiveRadar r={r} profiles={profiles} now={now} es={true}/><details className="md-disclosure"><summary><strong>Cartera NFT simulada</strong><span>Solo simulación</span></summary><div className="md-disclosure-body"><LammbNftPaper state={paper?.state??seedPaper()} audit={paper?.audit} tip={paper?.tip} pausedUntil={paper?.pausedUntil} receipt={paper?.receipt} es={true}/></div></details></>}/>;}
