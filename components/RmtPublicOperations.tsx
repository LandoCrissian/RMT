import {Activity,ArrowUpRight,Bitcoin,Landmark,Radio,ChartNoAxesCombined} from 'lucide-react';
import './rmt-public-operations.css';
import {UtilityTitle,UtilityStatus} from './utility-ui';
import {RmtOperationsNav} from './RmtOperationsNav';
import {SignalLattice} from './SignalLattice';
import './signal-room.css';

export function RmtOperationsLink({es=false}:{es?:boolean}){
 return <a className="rmt-ops-entry" href={es?'/es/operations':'/operations'}>
  <span className="rmt-ops-icon"><Activity size={18} aria-hidden="true"/></span>
  <span><strong>{es?'Operaciones RMT':'RMT Operations'}</strong><small>{es?'Radar, simulaciones, minería y tesorería':'Mint Radar, simulations, mining and treasury'}</small></span>
  <ArrowUpRight size={17} aria-hidden="true"/>
 </a>;
}

export function RmtPublicOperations({es=false}:{es?:boolean}){
 const t=(en:string,sp:string)=>es?sp:en;
 const cards=[
  {title:t('Mint Radar','Radar de acuñación'),kind:t('Read-only discovery','Hallazgos de solo lectura'),description:t('Explore detected collections and reviewed mint schedules. Check supported public wallet caps.','Explora colecciones detectadas y horarios revisados. Consulta cupos públicos compatibles.'),href:'/mint-radar',Icon:Radio},
  {title:t('NFT Paper Trading','Trading NFT simulado'),kind:t('Simulation','Simulación'),description:t('See simulated results, evidence, and the limits on the LAMMB test portfolio.','Consulta resultados simulados, evidencia y límites de la cartera de prueba de LAMMB.'),href:'/operations/nft-trading',Icon:ChartNoAxesCombined},
  {title:t('Bitcoin Mining Desk','Panel de minería de Bitcoin'),kind:t('Research · simulation','Análisis · simulación'),description:t('Compare modeled hashpower costs with holding Bitcoin. Simulated results are not mining income.','Compara el costo estimado de potencia con mantener Bitcoin.'),href:'/bitcoin-mining',Icon:Bitcoin},
  {title:t('Treasury','Tesorería'),kind:t('Verified receipts','Recibos verificados'),description:t('View tracked LAMMB creator royalty receipts by asset, separate from mining and simulations.','Consulta regalías de LAMMB registradas por activo, separadas de la minería y las simulaciones.'),href:'/treasury',Icon:Landmark},
 ];
 return <main id="operations-content" tabIndex={-1} className="rmt-ops-shell ops-workspace" lang={es?'es':'en'}>
  <RmtOperationsNav es={es}/>
  <UtilityTitle title={t('Operations','Operaciones')} description={t('Explore RMT’s public tools. See what was observed, what was verified, and what is only a simulation. No account or wallet needed for the public dashboards.','Explora las herramientas públicas de RMT. Distingue lo observado, lo verificado y lo simulado. No necesitas una cuenta ni cartera para los paneles públicos.')}/>
  <a className="sig-entry" href={es?'/es/operations/signal-room':'/operations/signal-room'}>
   <span className="sig-entry-copy"><span>{t('LAMMB LABS · ILLUSTRATIVE SIMULATION','LAMMB LABS · SIMULACIÓN ILUSTRATIVA')}</span><strong>{t('Signal Room','Sala de señales')}</strong><small>{t('Replay an intelligence decision and inspect the evidence behind it.','Revisa una decisión de inteligencia y la evidencia que la sustenta.')}</small></span>
   <span className="sig-entry-art"><SignalLattice step={6} outcome="reject" preview/></span><ArrowUpRight size={18} aria-hidden="true"/>
  </a>
  <div className="ops-directory">{cards.map(({title,kind,description,href,Icon})=><a className="ops-tool" key={href} href={es?'/es'+href:href}>
   <span className="rmt-ops-icon"><Icon size={19} aria-hidden="true"/></span><span className="ops-tool-text"><strong>{title}</strong><span>{description}</span><UtilityStatus>{kind}</UtilityStatus></span>
   <ArrowUpRight className="ops-tool-arrow" size={17} aria-hidden="true"/>
  </a>)}</div>
 </main>;
}
