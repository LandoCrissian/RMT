import React from 'react';
import {ArrowLeft,ArrowUpRight,ChevronDown,Clock3,Layers3} from 'lucide-react';
import {LammbMintWalletCheck} from './LammbMintWalletCheck';
import {mintDrops,reviewedDrop,type MintDrop} from '../lib/lammb-mint-desk';

const strings={
 en:{home:'RMT home',nav:'Mint Desk navigation',directory:'Directory',vault:'LAMMB Vault',intro:'Robinhood Chain · LAMMB Vault',title:'Mint Desk',dek:'Track mint phases, access rules, and what’s still unverified.',preview:'Read-only preview',source:'Reviewed sources',sourceNote:'Marketplace snapshots, not live mint status. Confirm current terms at the source.',reviewed:'Reviewed Nov 25, 2026',observed:'Public phase observed',past:'Completed drop',observedPill:'At review',pastPill:'Closed',archived:'Archive example',gas:'plus gas',wallet:'Wallet',unchecked:'Not checked',exit:'Resale',unverified:'Unverified',walletCap:'per wallet',terms:'Phase details',price:'Mint price',access:'Access',limit:'Wallet cap',venue:'View OpenSea source',profile:'RMT project profile',closedNote:'The GTD phase ended. Its allocation wasn’t available to every wallet.',termsNote:'Public access does not confirm your remaining allocation. Gas and funded resale offers were not verified.',archiveNote:'Only selected historical phases are shown. No entry or resale is modeled.',free:'Free',review:'Seen open at review',ended:'Ended',listed:'Listed in schedule',public:'Public',allowlist:'Allowlist',gtd:'GTD',fcfs:'FCFS',next:'What would make this actionable?',nextBody:'A fresh phase check, confirmed wallet eligibility, a gas estimate, and a funded offer for the actual NFT. Until then, there’s no buy signal.',language:'Español'},
 es:{home:'Inicio de RMT',nav:'Navegación de Mint Desk',directory:'Directorio',vault:'Bóveda LAMMB',intro:'Robinhood Chain · Bóveda LAMMB',title:'Mint Desk',dek:'Consulta las fases de acuñación, los requisitos de acceso y lo que falta por verificar.',preview:'Vista de solo lectura',source:'Fuentes revisadas',sourceNote:'Capturas del mercado, no estados en vivo. Confirma las condiciones vigentes en la fuente.',reviewed:'Revisado el 25 nov 2026',observed:'Fase pública observada',past:'Acuñación finalizada',observedPill:'Al revisar',pastPill:'Cerrada',archived:'Ejemplo de archivo',gas:'más gas',wallet:'Billetera',unchecked:'Sin comprobar',exit:'Reventa',unverified:'Sin verificar',walletCap:'por billetera',terms:'Detalles de las fases',price:'Precio de acuñación',access:'Acceso',limit:'Límite por billetera',venue:'Ver fuente en OpenSea',profile:'Perfil en RMT',closedNote:'La fase GTD terminó. Su asignación no estaba disponible para todas las billeteras.',termsNote:'La fase pública no confirma tu cupo restante. No se verificaron el gas ni las ofertas de reventa con fondos.',archiveNote:'Solo se muestran algunas fases históricas. No se simulan compras ni reventas.',free:'Gratis',review:'Abierta al revisar',ended:'Finalizada',listed:'En el calendario',public:'Pública',allowlist:'Lista de acceso',gtd:'GTD',fcfs:'FCFS',next:'¿Qué falta para evaluar una compra?',nextBody:'Verificar la fase y el cupo de la billetera, estimar el gas y confirmar una oferta con fondos para ese NFT. Hasta entonces, no hay señal de compra.',language:'English'},
} as const;
type Language=keyof typeof strings;

function art(path:string,provided:Record<string,string>){return provided[path]??path;}
export function LammbMintDesk({language='en',portable=false,images={},radar}:{language?:Language;portable?:boolean;images?:Record<string,string>;radar?:React.ReactNode}){
 const t=strings[language],es=language==='es',base=portable?'https://rmtlaunch.fun':'';
 const home=base+(es?'/es':'/'), operations=base+(es?'/es/operations':'/operations');
 return <main className="md-shell" lang={language} id="mint-desk">
  <header className="md-nav">
   <a className="md-brand" href={home} aria-label={t.home}><img src={art('/icons/rmt-mark-v5.png',images)} width="29" height="29" alt=""/><span>RMT<span>.</span></span></a>
   <nav aria-label={t.nav}><a href={operations}>{es?"Operaciones":"Operations"}</a>{!portable&&<a className="md-lang" href={es?'/mint-radar':'/es/mint-radar'} hrefLang={es?'en':'es'}>{t.language}</a>}<a className="md-directory" href={home}><ArrowLeft size={14} aria-hidden="true"/>{t.directory}</a></nav>
  </header>
  {radar?<header className="md-intro md-intro-public">
   <div><p className="md-eyebrow">{es?'RMT OPERACIONES · ROBINHOOD CHAIN':'RMT OPERATIONS · ROBINHOOD CHAIN'}</p>
    <h1>{es?'Radar de acuñación':'Mint Radar'}<span>.</span></h1>
    <p className="md-dek">{es?'Descubre próximas acuñaciones, revisa las fases y consulta tu cupo en los proyectos compatibles.':'Find upcoming mints, review their phases, and check your wallet for supported drops.'}</p>
    <div className="md-actions"><a className="button button-lime" href="#mint-highlights">{es?'Ver destacados':'See highlights'}</a><a className="button button-outline" href="#mint-wallet">{es?'Consultar billetera':'Check a wallet'}</a></div>
   </div>
   <span className="md-mode"><span/>{es?'Público · solo lectura':'Public · read-only'}</span>
  </header>:<header className="md-intro"><div><p className="md-eyebrow">{t.intro}</p><h1>{t.title}</h1><p className="md-dek">{t.dek}</p></div><span className="md-mode"><span/>{t.preview}</span></header>}
  {radar}
  {radar?<section className="md-wallet-section" aria-labelledby="md-wallet-title">
   <div className="md-section-title"><h2 id="md-wallet-title">{es?'Tu billetera':'Your wallet'}</h2><span>{es?'Sin conexión ni firma':'No connection or signature'}</span></div>
   <LammbMintWalletCheck es={es}/>
  </section>:<>
  <div className="md-source md-snapshot"><Clock3 size={16} aria-hidden="true"/><p>{t.sourceNote}</p><time dateTime="2026-11-25">{t.reviewed}</time></div>
  <section aria-labelledby="mint-observed">
   <div className="md-section-title"><h2 id="mint-observed">{t.observed}</h2></div>
   <div className="md-cards">{mintDrops.filter(d=>d.state==='observed').map(d=><DropCard key={d.id} d={d} t={t} base={base} es={es} images={images}/>)}</div>
  </section>
  <section className="md-archive" aria-labelledby="mint-archive">
   <div className="md-section-title"><h2 id="mint-archive">{t.past}</h2><span>{t.archived}</span></div>
   {mintDrops.filter(d=>d.state==='ended').map(d=><DropCard key={d.id} d={d} t={t} base={base} es={es} images={images}/>)}
  </section>
  </>}
  <footer className="md-footer"><Layers3 size={17} aria-hidden="true"/><div><strong>{t.next}</strong><p>{t.nextBody}</p></div></footer>
 </main>;
}

function DropCard({d,t,base,es,images}:{d:MintDrop;t:typeof strings[Language];base:string;es:boolean;images:Record<string,string>}){
 const {phase}=reviewedDrop(d),ended=d.state==='ended';
 return <article className="md-card" aria-labelledby={'mint-'+d.id}>
  <div className="md-card-head">
   <span className="md-art" aria-hidden="true">{d.art?<img src={art(d.art,images)} width="42" height="42" alt=""/>:d.initials}</span>
   <div className="md-card-name"><h3 id={'mint-'+d.id}>{d.name}</h3><p>{ended?t.closedNote:phase?(es?'Fase pública':'Public sale')+' · '+phase.limit+' '+t.walletCap:t.unverified}</p></div>
   <span className={ended?'md-state md-ended':'md-state'}>{ended?t.pastPill:t.observedPill}</span>
  </div>
  {!ended&&<dl className="md-facts"><div><dt>{t.price}</dt><dd>{phase?phase.priceEth==='0'?t.free:phase.priceEth+' ETH':t.unverified}</dd>{phase&&<small>{t.gas}</small>}</div>
  <div><dt>{t.wallet}</dt><dd>{t.unchecked}</dd></div><div><dt>{t.exit}</dt><dd>{t.unverified}</dd></div></dl>}
  <details className="md-details"><summary>{t.terms}<ChevronDown size={16} aria-hidden="true"/></summary>
   <ul className="md-phases">{d.stages.map(s=><li key={s.name}><div><strong>{s.access==='public'?t.public:s.access==='gtd'?t.gtd:s.access==='fcfs'?t.fcfs:es?(s.name==='Collectors'?'Coleccionistas':s.name==='Community'?'Comunidad':'Equipo'):s.name}</strong><small>{s.status==='observed'?t.review:s.status==='ended'?t.ended:t.listed}</small></div><div><strong>{s.priceEth==='0'?t.free:s.priceEth+' ETH'}</strong><small>{s.limit} {t.walletCap}</small></div></li>)}</ul>
   <p>{ended?t.archiveNote:t.termsNote}</p>
  </details>
  <div className="md-links"><a href={d.source} target="_blank" rel="noopener noreferrer">{t.venue}<ArrowUpRight size={14} aria-hidden="true"/></a>
  {d.profile&&<a href={base+(es?'/es':'')+d.profile}>{t.profile}<ArrowUpRight size={14} aria-hidden="true"/></a>}</div>
 </article>;
}
