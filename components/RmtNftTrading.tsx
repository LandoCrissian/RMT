import {LammbNftPaper} from './LammbNftPaper';
import './lammb-mint-desk.css';
import './rmt-public-operations.css';
import {readPaperDesk} from '../lib/server/lammb-nft-paper';
import {runtime} from '../lib/server/runtime';

export async function RmtNftTrading({es=false}:{es?:boolean}){
 const paper=await readPaperDesk(runtime().BUCKET,Date.now()).catch(()=>null);
 return <main className="rmt-ops-shell" lang={es?'es':'en'}>
  <header className="rmt-ops-nav"><a href={es?'/es/operations':'/operations'}><img src="/icons/rmt-mark-v5.png" width="30" height="30" alt=""/><strong>RMT<span>.</span></strong>{es?'Operaciones':'Operations'}</a><a href={es?'/operations/nft-trading':'/es/operations/nft-trading'} hrefLang={es?'en':'es'}>{es?'English':'Español'}</a></header>
  <section className="rmt-ops-hero"><p>{es?'OPERACIONES · SIMULACIÓN':'OPERATIONS · SIMULATION'}</p><h1>{es?'Trading NFT simulado':'NFT Paper Trading'}<span>.</span></h1><p>{es?'Sigue la cartera de prueba de LAMMB. Sin órdenes ni fondos reales.':'Follow the LAMMB test portfolio. No real orders or funds.'}</p></section>
  {paper?<LammbNftPaper state={paper.state} audit={paper.audit} tip={paper.tip} pausedUntil={paper.pausedUntil} receipt={paper.receipt} es={es}/>:<p role="status">{es?'La cartera no está disponible en este momento.':'The portfolio is temporarily unavailable.'}</p>}
  <footer className="rmt-ops-members"><a href={es?'/es/mint-radar':'/mint-radar'}>{es?'Volver al radar de acuñación':'Back to Mint Radar'}</a></footer>
 </main>;
}
