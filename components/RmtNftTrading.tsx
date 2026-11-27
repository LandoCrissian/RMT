import {RmtOperationsNav} from './RmtOperationsNav';
import {UtilityTitle,UtilityStatus,UtilityNotice} from './utility-ui';
import {LammbNftPaper} from './LammbNftPaper';
import './lammb-mint-desk.css';
import './rmt-public-operations.css';
import {readPaperDesk} from '../lib/server/lammb-nft-paper';
import {runtime} from '../lib/server/runtime';

export async function RmtNftTrading({es=false}:{es?:boolean}){
 const paper=await readPaperDesk(runtime().BUCKET,Date.now()).catch(()=>null);
 return <main id="operations-content" tabIndex={-1} className="rmt-ops-shell ops-workspace" lang={es?'es':'en'}>
  <RmtOperationsNav active="paper" es={es}/>
  <UtilityTitle title={es?'Trading NFT simulado':'NFT Paper Trading'} kicker={<UtilityStatus>{es?'Solo simulación':'Simulation only'}</UtilityStatus>} description={es?'Sigue la cartera de prueba de LAMMB. Sin órdenes ni fondos reales.':'Follow the LAMMB test portfolio. No real orders or funds.'}/>
  {paper?<LammbNftPaper state={paper.state} audit={paper.audit} tip={paper.tip} pausedUntil={paper.pausedUntil} receipt={paper.receipt} es={es}/>:<UtilityNotice tone="unavailable" announce>{es?'La cartera no está disponible en este momento.':'The portfolio is temporarily unavailable.'}</UtilityNotice>}
  <footer className="rmt-ops-members"><a href={es?'/es/mint-radar':'/mint-radar'}>{es?'Volver al radar de acuñación':'Back to Mint Radar'}</a></footer>
 </main>;
}
