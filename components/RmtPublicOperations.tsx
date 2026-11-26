import {Activity,ArrowUpRight,Bitcoin,Landmark,Radio,ChartNoAxesCombined} from 'lucide-react';
import './rmt-public-operations.css';
import {RmtOperationsNav} from './RmtOperationsNav';

export function RmtOperationsLink({es=false}:{es?:boolean}){
 return <a className="rmt-ops-entry" href={es?'/es/operations':'/operations'}>
  <span className="rmt-ops-icon"><Activity size={18} aria-hidden="true"/></span>
  <span><strong>{es?'Operaciones RMT':'RMT Operations'}</strong><small>{es?'Radar de acuñación, minería y tesorería':'Mint Radar, Bitcoin research and treasury'}</small></span>
  <ArrowUpRight size={17} aria-hidden="true"/>
 </a>;
}

const labels={
 en:{home:'Back to RMT',other:'Español',eyebrow:'PUBLIC OPERATIONS',title:'See what RMT is building',body:'Follow upcoming mints, Bitcoin mining research, and verified royalty receipts. No account or wallet needed.',open:'Open',mint:['Mint Radar','PUBLIC · READ-ONLY','See highlighted drops, review mint phases and check a public wallet for supported collections.'],mining:['Bitcoin Mining','RESEARCH · SIMULATION','Compare modeled hashpower costs with holding Bitcoin. Simulated results are not mining revenue.'],treasury:['Treasury','VERIFIED RECEIPTS','See the creator royalty receipts RMT has verified and learn how the LAMMB treasury is accounted for.'],member:'LAMMB holder access',note:'Private tools remain in the Vault. Public operations are open to everyone.'},
 es:{home:'Volver a RMT',other:'English',eyebrow:'OPERACIONES PÚBLICAS',title:'Mira lo que construye RMT',body:'Sigue próximas acuñaciones, el análisis de minería de Bitcoin y los recibos de regalías verificados. Sin cuenta ni billetera.',open:'Abrir',mint:['Radar de acuñación','PÚBLICO · SOLO LECTURA','Ve las colecciones destacadas, revisa las fases y consulta una billetera pública para las colecciones compatibles.'],mining:['Minería de Bitcoin','ANÁLISIS · SIMULACIÓN','Compara los costos estimados de potencia con mantener Bitcoin. Las simulaciones no son ingresos mineros. Panel en inglés.'],treasury:['Tesorería','RECIBOS VERIFICADOS','Consulta las regalías de creadores verificadas por RMT y cómo se registran en LAMMB.'],member:'Acceso para titulares de LAMMB',note:'Las herramientas privadas siguen en la bóveda. Las operaciones públicas están abiertas a todos.'}
} as const;
export function RmtPublicOperations({es=false}:{es?:boolean}){
 const t=labels[es?'es':'en'];
 const cards=[{copy:t.mint,href:es?'/es/mint-radar':'/mint-radar',Icon:Radio},{copy:es?['Trading NFT simulado','SIMULACIÓN','Consulta la cartera de prueba de LAMMB y sus resultados simulados.']:['NFT Paper Trading','SIMULATION','Follow the LAMMB test portfolio and its simulated results.'],href:es?'/es/operations/nft-trading':'/operations/nft-trading',Icon:ChartNoAxesCombined},{copy:t.mining,href:'/bitcoin-mining',Icon:Bitcoin},{copy:t.treasury,href:es?'/es/treasury':'/treasury',Icon:Landmark}];
 return <main className="rmt-ops-shell ops-workspace" lang={es?'es':'en'}>
  <RmtOperationsNav es={es}/>
  <section className="rmt-ops-hero ops-page-title"><h1>{es?'Operaciones':'Operations'}<span>.</span></h1><p>{es?'Herramientas públicas de RMT. Sin cuenta ni billetera.':'Explore RMT’s public tools. No account or wallet needed.'}</p></section>
  <div className="ops-directory">{cards.map(({copy,href,Icon})=><a className="ops-tool" key={href} href={href}>
   <span className="rmt-ops-icon"><Icon size={19} aria-hidden="true"/></span><span className="ops-tool-text"><strong>{copy[0]}</strong><span>{copy[2]}</span><small className="ops-tag">{copy[1]}</small></span>
   <ArrowUpRight className="ops-tool-arrow" size={17} aria-hidden="true"/>
  </a>)}</div>
  <footer className="rmt-ops-members"><p>{es?'Herramientas privadas para titulares.':'Private tools for holders.'}</p><a href="/lammb-vault#wallet-access">{t.member} <ArrowUpRight size={14} aria-hidden="true"/></a></footer>
 </main>;
}
