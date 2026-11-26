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
 const usd=(v:number)=>new Intl.NumberFormat(es?'es-US':'en-US',{style:'currency',currency:'USD'}).format(v/100);
 const date=(n:number)=>new Intl.DateTimeFormat(es?'es':'en-US',{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'}).format(n)+' UTC';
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
    <dl className="md-facts"><div><dt>{t('Paper cash','Efectivo simulado')}</dt><dd>{usd(state.cash)}{legacy?' · '+t('Unverified','Sin verificar'):''}</dd></div><div><dt>{t('Realized paper P&L','Resultado realizado simulado')}</dt><dd>{legacy?t('Unverified','Sin verificar'):usd(state.realized)}</dd></div><div><dt>{t('Open inventory','Inventario abierto')}</dt><dd>{active} · {usd(cost)}</dd></div></dl>
    <dl className="md-facts"><div><dt>{t('Cash benchmark','Referencia en efectivo')}</dt><dd>{usd(bankroll)}</dd></div><div><dt>{t('Hold ETH benchmark','Referencia mantener ETH')}</dt><dd>{eth===null?'—':usd(eth)}</dd></div><div><dt>{t('Max drawdown','Caída máxima')}</dt><dd>{usd(state.drawdown)}</dd></div></dl>
    <p className="md-rank-note">{state.run?t('Last decision check','Última revisión')+' · '+date(state.run):t('Waiting for the first eligible radar cycle.','Esperando el primer ciclo del radar.')}{state.fxAt?t(' · ETH quote ',' · Cotización ETH ')+date(state.fxAt):''}</p>
    {!legacy&&!!state.run&&<p className="md-rank-note">{checkText[state.checks.status]??(state.checks.status==='observed'?t('Offers with complete proof','Ofertas con verificación completa')+' · '+state.checks.count:t('A complete offer check was not available.','No se pudo completar la verificación de ofertas.'))}</p>}
    {!legacy&&pausedUntil&&<p className="md-rank-note">{t('Marketplace reads paused until','Consultas al mercado en pausa hasta')} <time dateTime={new Date(pausedUntil).toISOString()}>{date(pausedUntil)}</time>.</p>}
    {!legacy&&receipt&&<section className="md-card" aria-labelledby="md-profit-title">
     <h3 id="md-profit-title">{t('First net-positive paper result','Primer resultado neto positivo en simulación')}</h3>
     <p>{receipt.slug} #{receipt.token} · {t('Exact NFT, simulated sale','NFT exacto, venta simulada')} · <time dateTime={new Date(receipt.at).toISOString()}>{date(receipt.at)}</time></p>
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
    {state.stopped&&<p>{t('New entries paused by drawdown control.','Nuevas entradas en pausa por caída.')}</p>}
    {legacy&&<p>{t('Legacy records are retained. Forecasts and new paper fills are paused because prior lots lack exact-token evidence.','Se conservan los registros anteriores. Las previsiones y nuevas operaciones simuladas están en pausa porque faltan pruebas del token exacto.')}</p>}
    <details className="md-details"><summary>{t('Decisions, evidence, and limits','Decisiones, evidencia y límites')}</summary>
      <p>{t('A public phase or an advertised bid is not enough. Mint preflight, gas, all applicable fees and royalties, and funded exit evidence must agree before a paper fill.', 'Una fase pública o una oferta anunciada no basta. La simulación de acuñación, el gas, las comisiones, las regalías y una salida financiada deben verificarse antes de simular una operación.')}</p>
      <p>{t('Strategy','Estrategia')} {strategy}. {tip?t('Evidence','Evidencia')+' '+tip.slice(0,12):t('Waiting for the first execution record.','Esperando el primer registro de ejecución.')}</p>
      <p>{t('A paper sale requires a fresh funded offer for the exact original token. The simulated ownership transfer does not move any real NFT.','Una venta simulada requiere una oferta vigente y con fondos para el token original exacto. La transferencia simulada no mueve ningún NFT real.')}</p>
      <p>{t('Booked gas','Gas contabilizado')} {usd(state.totalGas??0)} · {t('Booked fees and royalties','Comisiones y regalías contabilizadas')} {usd(state.totalDeductions??0)}.</p>
      <p>{t('Maximum new exposure per day','Exposición nueva máxima al día')} {usd(limits.day)} · {t('Gas budget per day','Gas máximo al día')} {usd(limits.gasDay)} · {t('Drawdown stop','Pausa por caída')} {usd(limits.drawdown)}.</p>
      {state.log.length>0&&<ul className="md-phases">{state.log.slice(0,8).map((v,n)=><li key={n}><div><strong>{labels[v.reason]?.[i]??t('Unverified decision','Decisión sin verificar')}</strong><small>{v.slug??''}</small></div><time dateTime={new Date(v.at).toISOString()}>{date(v.at)}</time></li>)}</ul>}
      {!!active&&<ul className="md-phases">{state.inventory.map(v=><li key={v.id}><strong>{v.slug}</strong><span>{usd(v.cost)} · {v.listed?t('Paper listed','Anunciado en papel'):t('Held','En cartera')}</span></li>)}</ul>}
    </details>
  </div>
 </section>;
}
