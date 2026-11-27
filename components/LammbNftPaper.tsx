import {UtilityMetrics,UtilityNotice,UtilityStatus,UtilityTable,UtilityTime} from './utility-ui';
import {utilityCount,utilityUsd} from '@/lib/utility-presentation';
import type {PaperProfitReceipt} from '../lib/server/lammb-nft-journal';
import {bankroll,limits,strategy,type LegacyAudit,type Paper,type Reason} from '../lib/lammb-nft-paper';
const labels:Record<Reason,[string,string]>={
 'no-market':['No reviewed public mint in this scan','No hubo acuñación pública revisada'],
 'no-fx':['Fresh ETH/USD quote missing','Sin cotización reciente de ETH/USD'],
 'not-checked':['Offer check skipped or unavailable','Consulta de ofertas omitida o no disponible'],
 'no-funded-bid':['No supported funded bid verified','Sin oferta compatible y con fondos verificados'],
 'no-royalty-proof':['Bid funded; mint costs and royalties not verified','Oferta con fondos; costos y regalías sin verificar'],
 'no-mint-proof':['Mint execution not verified','Ejecución de acuñación sin verificar'],
 'no-lot-proof':['Exact lot exit not proven','Salida del lote exacto sin verificar'],
 'legacy-unverified':['Legacy result unverified','Resultado anterior sin verificar'],
 risk:['Risk limit or minimum edge not met','No se cumplió el límite o margen mínimo'],
 acquired:['Paper acquisition','Adquisición simulada'],exited:['Paper sale','Venta simulada'],listed:['Paper listing','Anuncio simulado'],drawdown:['Drawdown stop','Pausa por caída'],
};
export function LammbNftPaper({state,es,audit,tip,pausedUntil,receipt}:{state:Paper;es:boolean;audit?:LegacyAudit;tip?:string|null;pausedUntil?:number|null;receipt?:PaperProfitReceipt|null}){
 const i=es?1:0,t=(a:string,b:string)=>es?b:a;
 const language=es?'es':'en';
 const usd=(v:number|null|undefined)=>utilityUsd(v,language);
 const count=(v:number)=>utilityCount(v,language);
 const eth=state.initialEth&&state.lastEth?Math.floor(bankroll*state.lastEth/state.initialEth):null;
 const checkText:Record<string,string>={
  'cooldown':t('The scan paused when the marketplace entered cooldown.','La consulta se pausó por el periodo de espera del mercado.'),
  'not-checked':t('An offer check was unavailable.','No se pudo consultar las ofertas.'),
  'quota-reserve':t('No offers checked. The collector reserved its remaining request budget.','No se consultaron ofertas. El recolector reservó las solicitudes disponibles.'),
  'http-429':t('The marketplace rate-limited this scan. No trades were booked.','El mercado limitó las solicitudes. No se contabilizaron operaciones.'),
  'no-fx':t('No recent ETH/USD quote. No trades were booked.','Sin cotización reciente de ETH/USD. No se contabilizaron operaciones.'),
 };
 const legacy=audit==='unverifiable',active=state.inventory.length, cost=state.inventory.reduce((n,l)=>n+l.cost,0);
 return <section aria-labelledby="md-paper-title" className="md-live">
  <div className="md-section-title"><h2 id="md-paper-title">{t('$20 NFT paper portfolio','Cartera NFT simulada de $20')}</h2><span>{t('Simulation only','Solo simulación')}</span></div>
  <div className="md-card md-paper-card">
    <p>{t('Separate from Bitcoin mining. No wallet, real orders, or funds.','Independiente de la minería de Bitcoin. Sin billetera, órdenes ni fondos reales.')}</p>
    <UtilityMetrics summary={t('Simulation results','Resultados de la simulación')} items={[
      {label:t('Paper cash','Efectivo simulado'),value:legacy?usd(state.cash)+' · '+t('Unverified','Sin verificar'):usd(state.cash)},
      {label:t('Realized paper P&L','Resultado realizado simulado'),value:legacy?t('Unverified','Sin verificar'):usd(state.realized)},
      {label:t('Open inventory','Inventario abierto'),value:count(active)+' · '+usd(cost)},
      {label:t('Cash benchmark','Referencia en efectivo'),value:usd(bankroll)},
      {label:t('Hold ETH benchmark','Referencia mantener ETH'),value:usd(eth)},
      {label:t('Max drawdown','Caída máxima'),value:usd(state.drawdown)},
    ]}/>
    <p className="ut-status-row md-rank-note">
      {state.run?<span>{t('Last decision check','Última revisión')} · <UtilityTime at={state.run} language={language}/></span>:<UtilityStatus>{t('Waiting for the first eligible radar cycle.','Esperando el primer ciclo del radar.')}</UtilityStatus>}
      {state.fxAt?<span>{t('ETH quote observed','Cotización ETH observada')} · <UtilityTime at={state.fxAt} language={language}/></span>:null}
    </p>
    {!legacy&&!!state.run&&<p className="md-rank-note">{checkText[state.checks.status]??(state.checks.status==='observed'?t('Offers with complete proof','Ofertas con verificación completa')+' · '+count(state.checks.count):t('A complete offer check was not available.','No se pudo completar la verificación de ofertas.'))}</p>}
    {!legacy&&pausedUntil&&<p className="md-rank-note">{t('Marketplace reads paused until','Consultas al mercado en pausa hasta')} <UtilityTime at={pausedUntil} language={language}/>.</p>}
    {!legacy&&receipt&&<section className="md-card" aria-labelledby="md-profit-title">
     <h3 id="md-profit-title">{t('First net-positive paper result','Primer resultado neto positivo en simulación')}</h3>
     <p>{receipt.slug} #{receipt.token} · {t('Exact NFT, simulated sale','NFT exacto, venta simulada')} · <UtilityTime at={receipt.at} language={language}/></p>
     <dl className="md-facts">
       <div><dt>{t('Total entry cost','Costo total de entrada')}</dt><dd>{usd(receipt.entryCost)}</dd></div>
       <div><dt>{t('Gross sale','Venta bruta')}</dt><dd>{usd(receipt.gross)}</dd></div>
       <div><dt>{t('Fees and royalties','Comisiones y regalías')}</dt><dd>{usd(receipt.deductions)}</dd></div>
       <div><dt>{t('Exit gas','Gas de salida')}</dt><dd>{usd(receipt.exitGas)}</dd></div>
       <div><dt>{t('Net on this sale','Neto de esta venta')}</dt><dd>{usd(receipt.net)}</dd></div>
       <div><dt>{t('Realized total at the time','Total realizado en ese momento')}</dt><dd>{usd(receipt.portfolio)}</dd></div>
     </dl>
     <p className="md-rank-note">{t('Verified paper evidence','Evidencia simulada verificada')} · {t('Block','Bloque')} {receipt.block} · <code>{receipt.evidence.slice(0,12)}</code></p>
    </section>}
    {!legacy&&!receipt&&<p className="md-rank-note">{t('No net-positive paper result has been verified yet.','Aún no se ha verificado un resultado neto positivo en simulación.')}</p>}
    {!legacy&&state.realized===0&&<p className="md-rank-note">{t('An open position or advertised bid is not profit. Net profit is recorded only after a simulated sale and costs.','Una posición abierta o una oferta anunciada no es ganancia. Solo se registra la ganancia neta tras una venta simulada y sus costos.')}</p>}
    {state.stopped&&<UtilityNotice tone="limited">{t('New entries paused by drawdown control.','Nuevas entradas en pausa por caída.')}</UtilityNotice>}
    {legacy&&<UtilityNotice tone="limited">{t('The portfolio above is based on retained, unverified legacy records. Forecasts and new paper fills are paused because prior lots lack exact-token evidence.','La cartera anterior se basa en registros históricos sin verificar. Las previsiones y nuevas operaciones simuladas están en pausa porque faltan pruebas del token exacto.')}</UtilityNotice>}
    <details className="md-details"><summary>{t('Decisions, evidence, and limits','Decisiones, evidencia y límites')}</summary>
      <p>{t('A public phase or an advertised bid is not enough. Mint preflight, gas, all applicable fees and royalties, and funded exit evidence must agree before a paper fill.', 'Una fase pública o una oferta anunciada no basta. La simulación de acuñación, el gas, las comisiones, las regalías y una salida financiada deben verificarse antes de simular una operación.')}</p>
      <p>{t('Strategy','Estrategia')} {strategy}. {tip?t('Evidence','Evidencia')+' '+tip.slice(0,12):t('Waiting for the first execution record.','Esperando el primer registro de ejecución.')}</p>
      <p>{t('A paper sale requires a fresh funded offer for the exact original token. The simulated ownership transfer does not move any real NFT.','Una venta simulada requiere una oferta vigente y con fondos para el token original exacto. La transferencia simulada no mueve ningún NFT real.')}</p>
      <p>{t('Booked gas','Gas contabilizado')} {usd(state.totalGas)} · {t('Booked fees and royalties','Comisiones y regalías contabilizadas')} {usd(state.totalDeductions)}.</p>
      <p>{t('Maximum new exposure per day','Exposición nueva máxima al día')} {usd(limits.day)} · {t('Gas budget per day','Gas máximo al día')} {usd(limits.gasDay)} · {t('Drawdown stop','Pausa por caída')} {usd(limits.drawdown)}.</p>
      {state.log.length>0&&<UtilityTable label={t('Recent paper decisions','Decisiones simuladas recientes')} columns={[t('Decision','Decisión'),t('Observed at','Observación')]}>
        {state.log.slice(0,8).map((v,n)=><tr key={n}><td>{labels[v.reason]?.[i]??t('Unverified decision','Decisión sin verificar')}{v.slug&&<small>{v.slug}</small>}</td><td><UtilityTime at={v.at} language={language}/></td></tr>)}
      </UtilityTable>}
      {!!active&&<UtilityTable label={t('Simulated open inventory','Inventario simulado abierto')} columns={[t('Collection and status','Colección y estado'),t('Simulated cost','Costo simulado')]}>
        {state.inventory.map(v=><tr key={v.id}><td>{v.slug}<small>{v.listed?t('Paper listed','Anunciado en papel'):t('Held','En cartera')}</small></td><td>{usd(v.cost)}</td></tr>)}
      </UtilityTable>}
    </details>
  </div>
 </section>;
}
