'use client';
import {useEffect,useState} from 'react';
import {Activity,ArrowRight,ArrowUpRight,Bitcoin,Download,Landmark,LockKeyhole,RefreshCw,ShieldCheck,Wallet} from 'lucide-react';
import {PAPER_START,PAPER_HOURS,PAPER_CYCLES,type replayPaper} from '@/lib/lammb-paper';
import {miningOwnerPath} from '@/lib/account-navigation';
import {LammbSpotReplay,LammbSpotSignal} from './LammbSpotPaper';
import {LammbScalePortfolios} from './LammbScalePortfolios';
import type {marketPublicOverview,marketReport} from '@/lib/server/lammb-market';
import {Amounts} from './LammbVault';
import {PhaseThreeEvidence} from './LammbPhaseThree';
import {UtilityNotice,UtilityStatus,UtilityTime,UtilityTitle} from './utility-ui';
import {UtilityMiningChart} from './UtilityMiningChart';
import {utilityCount} from '@/lib/utility-presentation';
import {LammbMiningNav} from './LammbMiningNav';
import {LammbWalletPanel,useLammbWallet} from './LammbWalletAccess';
import './lammb-vault.css';
import './lammb-market.css';

type Replay=ReturnType<typeof replayPaper>;
type Desk={paper:Omit<Replay,'decisions'>;decisions?:Replay['decisions'];phase4?:Awaited<ReturnType<typeof marketReport>>['phase4'];portfolios?:Awaited<ReturnType<typeof marketReport>>['portfolios']};
type Overview=Awaited<ReturnType<typeof marketPublicOverview>>;
const clock=(n:number)=>new Date(n).toISOString().slice(0,16).replace('T',' ')+' UTC';
export default function LammbMarketDesk({initial,es=false}:{initial:Overview|null;es?:boolean}){
  const t=(en:string,sp:string)=>es?sp:en;
  const language=es?'es':'en';
  const number=(n:number)=>utilityCount(n,language);
  const sats=(n:number)=>number(n)+' sats';
  const wallet=useLammbWallet();
  useEffect(()=>{
    const reveal=()=>{
      const id=window.location.hash.slice(1);
      if(id!=='holder-access'&&id!=='weekly-evidence'&&id!=='lm-evidence-title'&&id!=='lm-infrastructure')return;
      const section=document.getElementById(id),group=section?.closest('details');
      if(group&&!group.open){group.open=true;section?.scrollIntoView();}
    };
    reveal();window.addEventListener('hashchange',reveal);
    return()=>window.removeEventListener('hashchange',reveal);
  },[]);
  const [overview,setOverview]=useState<Overview|null>(initial),[publicError,setPublicError]=useState(false),[refreshing,setRefreshing]=useState(false);
  const [desk,setDesk]=useState<Desk|null>(null),[role,setRole]=useState<'holder'|'owner'|null>(null),[privateError,setPrivateError]=useState(false);
  const holder=wallet.member?.eligible===true&&wallet.member.balance>=10;
  const walletAddress=wallet.member?.address;
  async function loadOverview(signal?:AbortSignal){
    setRefreshing(true);setPublicError(false);
    try{
      const response=await fetch('/api/lammb-market/overview',{cache:'no-store',signal});
      if(!response.ok)throw Error('unavailable');
      const value=await response.json() as Overview;if(!signal?.aborted)setOverview(value);
    }catch{if(!signal?.aborted)setPublicError(true);}
    finally{if(!signal?.aborted)setRefreshing(false);}
  }
  useEffect(()=>{
    const c=new AbortController();
    const read=()=>{if(!document.hidden)void loadOverview(c.signal);};
    read();
    const timer=setInterval(read,120_000);
    document.addEventListener('visibilitychange',read);
    return()=>{c.abort();clearInterval(timer);document.removeEventListener('visibilitychange',read);};
  },[]);
  useEffect(()=>{
    setDesk(null);setRole(null);setPrivateError(false);
    const c=new AbortController();let busy=false;
    const check=async()=>{
      if(busy||document.hidden)return;busy=true;
      try{
        let current:'owner'|'holder'='owner';
        const get=(route:string)=>fetch(route,{cache:'no-store',signal:c.signal,credentials:'same-origin'});
        let response=await get('/api/lammb-market');
        if(!response.ok&&holder){current='holder';response=await get('/api/lammb-vault?view=market');}
        if(!response.ok){if(!c.signal.aborted){setDesk(null);setRole(null);setPrivateError(response.status!==401&&response.status!==403&&response.status!==404);}return;}
        const value=await response.json() as Desk;
        if(!c.signal.aborted){setDesk(value);setRole(current);setPrivateError(false);}
      }catch{if(!c.signal.aborted){setDesk(null);setRole(null);setPrivateError(true);}}
      finally{busy=false;}
    };
    void check();
    const timer=setInterval(()=>void check(),45_000);
    document.addEventListener('visibilitychange',check);
    return()=>{c.abort();clearInterval(timer);document.removeEventListener('visibilitychange',check);};
  },[holder,walletAddress,wallet.member?.balance]);
  const sample=overview?.sample,v=overview?.verdict,p=desk?.paper;
  const stale=Boolean(publicError||overview?.stale||!overview?.marketAvailable);
  const signal=sample&&v?!stale?v.reason==='pass'?t("Passes paper screen","Cumple los criterios de simulación"):t("Skip rental","No alquilar en la simulación"):t("Snapshot stale","Datos desactualizados"):t("Awaiting data","Esperando datos");
  const displayDate=sample?clock(sample.observed):null;
  function exportLog(){
    if(!desk?.decisions)return;
    const url=URL.createObjectURL(new Blob([JSON.stringify({kind:'paper simulation only',observations:desk.paper.samples,decisions:desk.decisions},null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='lammb-paper-decisions.json';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),200);
  }
  return <main id="operations-content" tabIndex={-1} className="lm-shell ops-workspace">
    <LammbMiningNav es={es}/>
    <UtilityTitle id="operator" title={t("Bitcoin Mining Desk","Panel de minería de Bitcoin")} description={t("Compare observed hashpower quotes with a Bitcoin benchmark. Modeled results are not mining income.","Compara las cotizaciones observadas de potencia con una referencia de Bitcoin. Los resultados simulados no son ingresos de minería.")} kicker={<><UtilityStatus>{t("Paper mining only","Solo minería simulada")}</UtilityStatus><UtilityStatus tone={sample&&!stale?'evidence':'limited'}>{sample&&!stale?t("Market snapshot verified","Datos de mercado verificados"):sample?t("Last snapshot is stale","Los últimos datos están desactualizados"):t("Waiting for market data","Esperando datos de mercado")}</UtilityStatus></>}>
      <a className="lm-button" href="#markets">{t("Mining overview","Resumen de minería")} <ArrowRight size={15}/></a>{sample&&<span className="ut-kicker">{t("Observed","Observación")} <UtilityTime at={sample.observed} language={language}/></span>}
    </UtilityTitle>

    <section className="lm-section" id="markets" aria-labelledby="lm-market-title">
      <div className="lm-section-head"><div><h2 id="lm-market-title">{t("Mining overview","Resumen de minería")}</h2></div>
        <button className="lm-button lm-refresh" disabled={refreshing} onClick={()=>void loadOverview()} type="button"><RefreshCw size={16}/> {refreshing?t("Checking…","Comprobando…"):t("Refresh data","Actualizar datos")}</button></div>
      <div className="lm-market-grid"><article className="lm-card lm-signal"><div className="lm-card-head"><strong>{t("6-hour paper signal","Señal simulada de 6 horas")}</strong><span className="ut-status" data-tone={sample&&!stale&&v?.reason==='pass'?'evidence':'limited'}>{signal}</span></div>
          {sample&&v?<><div className="lm-number">{new Intl.NumberFormat(language,{minimumFractionDigits:2,maximumFractionDigits:2}).format(v.margin/100)}<small>%</small></div><p>{stale?t("Last modeled margin · not a current signal","Último margen simulado · no es una señal actual"):v.reason==='pass'?t("Modeled margin after assumed fees","Margen simulado tras comisiones estimadas"):es?'Margen simulado tras comisiones estimadas':'Modeled margin after assumed fees · '+v.reason}</p>
            <dl><div><dt>{t("Rental quote","Cotización de alquiler")}</dt><dd>{number(sample.ask)} sats</dd></div><div><dt>{t("Gross network benchmark","Referencia bruta de la red")}</dt><dd>{number(sample.hashvalue)} sats</dd></div><div><dt>{t("Break-even quote","Cotización de equilibrio")}</dt><dd>{v.breakEvenAsk===null?t("Below minimum","Por debajo del mínimo"):sats(v.breakEvenAsk)}</dd></div></dl>
            <p className="lm-source">{t("Quotes in sats per PH/s-day","Cotizaciones en sats por PH/s-día")} · {displayDate}</p></>:<p>{t("We won’t show a signal before an observation has been verified.","La señal solo aparece tras verificar una observación.")}</p>}
        </article>
        <details className="lm-disclosure lm-market-history"><summary>{t("7-day market chart","Gráfico de mercado de 7 días")}</summary><article className="lm-card lm-chart-card"><div className="lm-card-head"><strong>{t("Hashpower economics","Costos de potencia de minería")}</strong><span>{t("7-DAY WINDOW","PERIODO DE 7 DÍAS")}</span></div>
        <UtilityMiningChart es={es} points={overview?.history??[]}/>
        <p className="lm-source">{t("Hourly Braiins quotes and Bitcoin network difficulty + fees. The gross benchmark is not a pool payout.","Cotizaciones por hora de Braiins, dificultad de la red de Bitcoin y comisiones. La referencia bruta no es un pago del pool.")}</p></article></details>
      </div>
      {publicError&&<UtilityNotice tone="unavailable" announce>{t("The feed couldn’t be refreshed.","No se pudieron actualizar los datos.")} {sample?t("Showing the last response, with no current signal.","Se muestran los últimos datos, sin señal actual."):t("Try Refresh data in a moment.","Vuelve a intentar la actualización en un momento.")}</UtilityNotice>}
      {overview&&!overview.marketAvailable&&!publicError&&<UtilityNotice tone="unavailable" announce>{t("Market observations are temporarily unavailable. Treasury data loads independently.","Los datos de mercado no están disponibles por ahora. La tesorería se consulta por separado.")}</UtilityNotice>}
    </section>

    {es&&<p className="lm-note">Los módulos avanzados, las herramientas de cartera y los controles de propietario están disponibles en inglés.</p>}
    <div lang="en"><LammbSpotSignal signal={publicError?null:overview?.phase4??null}/></div>
    <details className="lm-disclosure"><summary>{t("Paper results & royalties","Simulación y regalías")}</summary>
    <section className="lm-section" aria-labelledby="lm-evidence-title"><div className="lm-kicker">{t("02 / PROOF OF WORK","02 / PRUEBA DE TRABAJO")}</div><h2 id="lm-evidence-title">{t("Paper vs. actual","Simulación y datos reales")}</h2><div className="lm-evidence">
      <article className="lm-card"><Activity size={21}/><div className="lm-kicker">{t("SIMULATED ONLY","SOLO SIMULACIÓN")}</div><h3>{t("Mine or keep the sats?","¿Minar o conservar los sats?")}</h3>
        {v?<><dl><div><dt>{t("Same budget kept in BTC","Mismo presupuesto mantenido en BTC")}</dt><dd>{sats(v.btcBenchmark)}</dd></div><div><dt>{t("Modeled mining payout","Pago de minería simulado")}</dt><dd>{sats(v.returned)}</dd></div></dl><p>{stale?t("Last observation only. ","Solo la última observación. "):''}{v.advantage===0?t('Matches the benchmark.','Coincide con la referencia.'):sats(Math.abs(v.advantage))+(v.advantage<0?t(' less than',' menos que'):t(' more than',' más que'))+t(' the direct BTC benchmark.',' la referencia directa de BTC.')}</p></>:<p>{t("Waiting for enough data to compare the same budget.","Faltan datos para comparar el mismo presupuesto.")}</p>}
        <p className="lm-source">{t("Model includes estimated fees and an exit reserve. No trade or BTC purchase.","El modelo incluye comisiones estimadas y una reserva de salida. No se negocia ni se compra BTC.")}</p></article>
      <article className="lm-card"><Landmark size={21}/><div className="lm-kicker">{t("VERIFIED ON-CHAIN RECEIPTS","RECIBOS VERIFICADOS EN CADENA")}</div><h3>{t("LAMMB royalties","Regalías de LAMMB")}</h3>
        {overview?.treasury?<><Amounts totals={overview.treasury.totals} empty={t("No verified royalty receipts logged.","No hay recibos de regalías verificados.")}/><p>{number(overview.treasury.count)} {overview.treasury.count===1?t('verified receipt','recibo verificado'):t('verified receipts','recibos verificados')}. {t('These are royalties, not mined BTC or a wallet balance.','Son regalías, no BTC minado ni el saldo de una cartera.')}</p></>:<p>{refreshing?t("Checking the royalty ledger…","Consultando el registro de regalías…"):t("Verified royalty totals are unavailable right now.","Los totales verificados de regalías no están disponibles por ahora.")}</p>}
        <a href={es?"/es/treasury":"/treasury"}>{t("Treasury details","Detalles de tesorería")} <ArrowUpRight size={15}/></a></article>
      <article className="lm-card"><Bitcoin size={21}/><div className="lm-kicker">{t("ACTUAL MINING","MINERÍA REAL")}</div><h3>{t("BTC paid out","BTC pagado")}</h3><p>{t("No verified BTC mining payout is published in this desk. Simulated sats and royalty receipts are never counted as mining income.","Este panel no publica pagos verificados por minería de BTC. Los sats simulados y las regalías no se cuentan como ingresos de minería.")}</p><a href="/lammb-vault#wallet-access">{t("5+ holder mining activity","Actividad minera para titulares de 5+ (en inglés)")} <ArrowUpRight size={15}/></a></article>
    </div></section>

    </details>
    {overview&&<details className="lm-disclosure"><summary>{t("Profitability report & calculator","Informe de rentabilidad y calculadora (en inglés)")}</summary><div lang="en"><PhaseThreeEvidence week={overview.sevenDay} archive={overview.closedWeeks} sample={sample??null} stale={stale}/></div></details>}
    <details className="lm-disclosure"><summary>{t("Mining infrastructure research","Investigación sobre infraestructura minera (en inglés)")}</summary>
    <div lang="en"><p><strong>Lightning.</strong> Braiins Pool supports Lightning Address and one-time Lightning invoices. An address with no Lightning receiving route cannot receive these payouts. Liquidity, custody and moving funds to the on-chain treasury still need review. <a href="https://academy.braiins.com/braiins-pool/rewards-and-payouts" target="_blank" rel="noreferrer">Braiins payout documentation</a></p>
    <p><strong>Used vs. efficient hardware.</strong> The 104 TH/s S19j Pro is rated at 3,068 W. The 200 TH/s S21 is rated at 3,500 W. At a hypothetical $0.07/kWh they use about $5.15 and $5.88 of power per day, respectively, before hosting, repairs or machine cost. Compare all-in costs and removal rights before shortlisting a machine.</p>
    <section className="lm-section" aria-labelledby="lm-infrastructure"><div className="lm-kicker">04 / INFRASTRUCTURE</div><h2 id="lm-infrastructure">Rental, equipment, and contracted capacity</h2>
      <div className="lm-evidence"><article className="lm-card"><h3>Rent hashpower</h3><p>Short-term test of delivery and fees. No hardware or resale value.</p><a href="https://hashpower.braiins.com/" target="_blank" rel="noreferrer">Braiins market reference <ArrowUpRight size={15}/></a></article>
      <article className="lm-card"><h3>Own a hosted ASIC</h3><p>Hardware ownership depends on the contract. Compare purchase cost, power, repairs, uptime and removal rights.</p><a href="https://www.simplemining.io/documents/Hosting_Agreement.pdf" target="_blank" rel="noreferrer">Example hosting agreement <ArrowUpRight size={15}/></a></article>
      <article className="lm-card"><h3>Third-party vault units</h3><p>Operator-managed exposure, not titled hardware. Check custody, fees, vesting and exit liquidity.</p><a href="https://www.bankerlabs.io/vault-paper/latest.pdf" target="_blank" rel="noreferrer">Example vault structure <ArrowUpRight size={15}/></a></article>

      </div>
      <details className="lm-card lm-phase-details"><summary>Incremental capacity research</summary>
        <ul><li><strong>GoMining</strong> markets digital units tied to computing capacity. Verify service terms, fees and resale liquidity. No title to a specific ASIC was established. <a href="https://docs.gomining.com/assets/product/miners/about" target="_blank" rel="noreferrer">Product documentation</a></li>
        <li><strong>Futura</strong> offers economic fractions but its terms deny individual possession or inspection to partial holders. No low-budget quote was verified. <a href="https://futura-mining.com/terms-conditions" target="_blank" rel="noreferrer">Fractional terms</a></li>
        <li><strong>Braiins and Luxor</strong> offer deliverable contracts. These can extend access to hashrate but have terms, counterparty exposure and no machine title. <a href="https://docs.luxor.tech/platform/derivatives/luxor-contract-and-market-details/luxors-deliverable-bitcoin-hashrate-forward" target="_blank" rel="noreferrer">Luxor contract documentation</a></li></ul>
        <p>No verified $20 path to owning an interest in a specifically titled, removable hosted ASIC. Renting capacity and buying operator units remain distinct from equipment ownership.</p>
      </details>
    </section>
    </div></details>
    <details id="holder-access" className="lm-disclosure"><summary>{t("Holder tools & access levels","Herramientas y niveles de acceso para titulares (en inglés)")}</summary>
      <div lang="en"><a className="lm-button" href={miningOwnerPath} target="_top"><ShieldCheck size={16}/> Owner access <ArrowRight size={15}/></a>
      <p className="lm-leadin">Verify a Genesis wallet with a message signature. No transaction or token approval is requested.</p>
      <div className="lm-card lm-access"><h3><Wallet size={19}/> Verify a Genesis wallet</h3><LammbWalletPanel access={wallet} id="market-provider" market/></div>
      <ul className="lm-tiers" aria-label="Vault access levels"><li><strong>5+</strong><span>Vault ledger &amp; pool activity</span></li><li><strong>10+</strong><span>Private paper replay &amp; evidence coverage</span></li><li><strong>25+</strong><span>Time-stamped decision log &amp; export</span></li></ul>
      {privateError&&<p className="lm-note" role="status">Private data couldn’t be rechecked. The public dashboard is still available.</p>}
      <LammbSpotReplay replay={desk?.phase4??null}/>
      {desk&&<LammbScalePortfolios reports={desk.portfolios??null}/>}
      {p&&<div className="lm-card lm-private"><div className="lm-card-head"><h3><LockKeyhole size={18}/> Legacy paper replay</h3><span>{role==='owner'?'OWNER':'VERIFIED HOLDER'}</span></div>
        <p>{sats(PAPER_START)} fictional starting balance. An assumed fill settles only after {PAPER_HOURS} consecutive observations.</p>
        <dl><div><dt>Simulated cash</dt><dd>{sats(p.cash)}</dd></div><div><dt>Settled simulated P&amp;L</dt><dd>{sats(p.pnl)}</dd></div><div><dt>Evidence coverage</dt><dd>{p.samples} / {PAPER_CYCLES} hours</dd></div></dl>
        <p>{p.blocked?'A missing hour froze an open paper position.':p.open?'A paper position is awaiting evidence.':'No open paper position.'} {p.settled} settled · {p.losses} losses.</p>
        {desk?.decisions&&<details className="lm-log"><summary>Founders Circle decision log</summary><button className="lm-button" type="button" onClick={exportLog}><Download size={16}/> Export JSON</button>
          <ul>{desk.decisions.slice(-16).reverse().map((item,i)=><li key={item.hour+'-'+i}><time dateTime={new Date(item.hour).toISOString()}>{clock(item.hour)}</time><span>{item.decision}</span><strong>{item.profit===undefined?'—':sats(item.profit)}</strong></li>)}</ul>
          {desk.decisions.length===0&&<p>Waiting for observations.</p>}</details>}
      </div>}
    </div></details>
    <footer className="lm-footer"><strong>RMT<span>.</span> / {t("OPERATIONS","OPERACIONES")}</strong><a href={es?"/es/operations":"/operations"}>{t("Back to RMT Operations","Volver a Operaciones de RMT")} <ArrowUpRight size={15}/></a></footer>
  </main>;
}
