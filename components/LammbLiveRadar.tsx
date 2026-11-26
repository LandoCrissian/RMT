import {MintRadarFilters} from './MintRadarFilters';
import {Clock3,ArrowUpRight,ChevronDown} from 'lucide-react';
import {mintAnnouncements} from '../lib/lammb-mint-announcements';
import {currentPhase,priceEth,radarWatchlist,rankRadar,type Radar,type Phase} from '../lib/lammb-mint-radar';
import {LammbMintCountdown,LammbMintWarmup} from './LammbMintCountdown';
import type {RadarProfiles} from '../lib/radar-directory';

const copy={
 en:{title:'Mint radar',caption:'OpenSea · Robinhood Chain',sub:'Ranked by phase timing and public mint price, not returns.',pending:'Waiting for the first verified feed check.',down:'The last source check was incomplete. Check the venue before acting.',empty:'No verified drops returned in this check. This is not a chain-wide result.',observed:'Open at last check',upcoming:'Scheduled',stale:'Stale',exhausted:'Supply exhausted',unconfirmed:'Not confirmed open',free:'Free + gas',unknown:'Unknown',left:'remaining',source:'OpenSea source',phases:'Phases and history',history:'Recent source observations',ends:'Ends in',starts:'Starts in',public:'Public',gtd:'GTD',fcfs:'FCFS',allowlist:'Allowlist',checked:'Checked',notWallet:'Wallet eligibility not checked.',currency:'Non-ETH price',minted:'minted'},
 es:{title:'Radar de acuñación',caption:'OpenSea · Robinhood Chain',sub:'Ordenado por horario y precio público, no por rentabilidad.',pending:'Esperando la primera consulta verificada.',down:'La última consulta fue incompleta. Verifica en la fuente antes de actuar.',empty:'No se encontraron drops verificados en esta consulta. No cubre toda la red.',observed:'Abierta al consultar',upcoming:'Programada',stale:'Desactualizada',exhausted:'Agotada',unconfirmed:'Apertura sin confirmar',free:'Gratis + gas',unknown:'Desconocido',left:'disponibles',source:'Fuente en OpenSea',phases:'Fases e historial',history:'Observaciones recientes',ends:'Termina en',starts:'Empieza en',public:'Pública',gtd:'GTD',fcfs:'FCFS',allowlist:'Lista de acceso',checked:'Consultado',notWallet:'No se comprobó la elegibilidad de tu billetera.',currency:'Precio en otra moneda',minted:'acuñados'},
};
export function LammbLiveRadar({r,now,es,profiles={}}:{r:Radar|null;now:number;es:boolean;profiles?:RadarProfiles}){
 const t=copy[es?'es':'en'],date=(ms:number)=>new Intl.DateTimeFormat(es?'es':'en-US',{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'}).format(ms)+' UTC';
 const watch=radarWatchlist(r?.frames??[],now),drops=rankRadar(watch.map(row=>row.drop),now);
 const earlier=new Set(watch.filter(row=>row.previous).map(row=>row.drop.slug));
 const announced=mintAnnouncements(now),firstUpcoming=announced.find(e=>e.startsAt>now)?.id;
 const l=(en:string,sp:string)=>es?sp:en;
 const phaseType=(p:Phase)=>t[p.kind];
 const price=(p:Phase)=>{if(p.wei==='0'&&p.currency)return t.free;const eth=priceEth(p);return eth!==null?eth+' ETH':p.wei&&p.currency?t.currency:t.unknown;};
 return <section className="md-live" aria-labelledby="md-live-title"><LammbMintWarmup/>
  <div className="md-section-title" id="mint-highlights"><h2 id="md-live-title">{l('Mint highlights','Acuñaciones destacadas')}</h2><span>{l('Creator announcements','Anuncios de creadores')}</span></div>
  {!!announced.length&&<section aria-label={l('Creator-announced mints','Acuñaciones anunciadas por creadores')}>

   <MintRadarFilters es={es} cards={announced.map(e=>({id:e.id,access:e.accessKind,content:<article className={"md-card md-announcement"+(e.id===firstUpcoming?" md-featured":"")}>
    <div className="md-card-head"><div className="md-card-name"><h3>{es?e.es.title:e.title}</h3><p>{es?e.es.access:e.access}</p></div><span className="md-state md-ended">{e.id===firstUpcoming?l('Next up','Próxima'):e.startsAt<=now?l('Check timing','Verifica la hora'):l('Announced','Anunciada')}</span></div>
    <p className="md-announcement-time"><time dateTime={new Date(e.startsAt).toISOString()}>{date(e.startsAt)}</time>{e.windowEnd?' / '+date(e.windowEnd):''}</p>
    <details className="md-details"><summary>{l('Access and source details','Acceso y fuentes')}<ChevronDown size={15}/></summary><p>{es?e.es.description:e.description}</p><p>{l('Final wallet eligibility unverified.','Elegibilidad final de la billetera sin verificar.')}</p></details>
    <div className="md-links">{e.destination&&<a href={e.destination} target="_blank" rel="noopener noreferrer">{t.source}<ArrowUpRight size={14}/></a>}<a href={e.sourceUrl} target="_blank" rel="noopener noreferrer">{l('Creator announcement','Anuncio del creador')}<ArrowUpRight size={14}/></a></div>
   </article>}))}/>
  </section>}
  {!announced.length&&<p className="md-rank-note">{l('No current creator announcements on the watchlist.','No hay anuncios vigentes en la lista.')}</p>}
  <details className="md-disclosure" id="marketplace-watch"><summary><strong>{l('Marketplace watch','Seguimiento del mercado')}</strong><span>{drops.length} {l('recent','recientes')} <ChevronDown size={16}/></span></summary>
  <div className="md-disclosure-body"><p className="md-rank-note">{t.sub}</p>
  {r?.status!=='observed'&&<div className="md-source"><Clock3 size={14} aria-hidden="true"/><p>{r?.status==='waiting'||!r?.attempt?t.pending:r.status==='no-verified-records'?t.empty:t.down}</p>{r?.attempt?<time dateTime={new Date(r.attempt).toISOString()}>{date(r.attempt)}</time>:null}</div>}
  {!!drops.length&&<div className="md-cards">{drops.map(d=>{
   const {phase,kind,remaining}=currentPhase(d,now);
   const history=(r?.frames??[]).flatMap(f=>f.drops.filter(v=>v.slug===d.slug&&v.contract===d.contract&&v.at<d.at)).slice(0,4);
   return <article className="md-card" key={d.slug} aria-label={d.name}>
    <div className="md-card-head"><span className="md-art" aria-hidden="true">{d.name.slice(0,2).toUpperCase()}</span><div className="md-card-name"><h3>{d.name}</h3><p>{phase?phaseType(phase)+' · '+price(phase):t.notWallet}</p></div><span className={'md-state '+(kind==='observed'?'':'md-ended')}>{t[kind]}</span></div>
    <div className="md-timing"><span>{remaining===null?t.unknown:remaining.toLocaleString(es?'es':'en-US')} {t.left}</span>{phase&&(kind==='observed'||kind==='upcoming')&&<span>{kind==='observed'?t.ends:t.starts} <LammbMintCountdown until={kind==='observed'?phase.end:phase.start} initial={now} es={es}/></span>}</div>
    <p className="md-rank-note md-checked">{earlier.has(d.slug)?l('Prior scan · ', 'Consulta anterior · '):''}{t.checked} <time dateTime={new Date(d.at).toISOString()}>{date(d.at)}</time></p>
    <details className="md-details"><summary>{t.phases}<ChevronDown size={15}/></summary><ul className="md-phases">{d.phases.map(p=><li key={p.id}><div><strong>{p.label||phaseType(p)}</strong><small>{phaseType(p)} · {date(p.start)} – {date(p.end)}</small></div><strong>{price(p)}</strong></li>)}</ul>
    {!!history.length&&<><p>{t.history}</p><ul className="md-phases">{history.map(x=><li key={x.at}><time dateTime={new Date(x.at).toISOString()}>{date(x.at)}</time><span>{x.minted===null?t.unknown:x.minted+' '+t.minted}</span></li>)}</ul></>}</details>
    <div className="md-links"><a href={'https://opensea.io/collection/'+d.slug+'/overview'} target="_blank" rel="noopener noreferrer">{t.source}<ArrowUpRight size={14}/></a>{Object.hasOwn(profiles,d.slug)&&<a href={(es?'/es':'')+'/projects/'+encodeURIComponent(profiles[d.slug].slug)}>{l('RMT project profile','Perfil en RMT')}<ArrowUpRight size={14}/></a>}</div>
   </article>;
  })}</div>}</div></details>
  <details className="md-disclosure md-builder"><summary><strong>{l('Launching a mint?','¿Preparas una acuñación?')}</strong><ChevronDown size={16}/></summary>
   <div className="md-disclosure-body"><p>{l('Claim your existing RMT listing from its project page, or add a new project for review. Once verified, publish a builder announcement if your team is opening allowlist or GTD spots to other communities.','Reclama tu ficha desde la página del proyecto o envía un proyecto nuevo para revisión. Tras verificarlo, publica un anuncio si tu equipo ofrece cupos de allowlist o GTD a otras comunidades.')}</p>
   <div className="md-actions"><a className="button button-outline" href={(es?'/es':'/')+'#discover'}>{l('Find my project','Encontrar mi proyecto')}</a><a className="button button-outline" href={(es?'/es':'/')+'?studio=add#studio'}>{l('Add a project','Añadir un proyecto')}</a></div></div>
  </details>
 </section>;
}
