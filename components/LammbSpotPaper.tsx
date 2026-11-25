'use client';
import type {marketPublicOverview,marketReport} from '@/lib/server/lammb-market';

type Signal=Awaited<ReturnType<typeof marketPublicOverview>>['phase4'];
type Replay=Awaited<ReturnType<typeof marketReport>>['phase4'];
const sats=(n:number|null|undefined)=>n==null?'—':n.toLocaleString('en-US')+' sats';
const signed=(n:number)=>n>0?'+'+sats(n):sats(n);
const labels:Record<string,string>={'risk-cap':'Exceeds the paper risk limit','insufficient-depth':'Insufficient visible supply','below-hurdle':'Below the stressed return threshold',candidate:'Passes the individual snapshot screen'};
export function LammbSpotSignal({signal}:{signal:Signal}){
 const latest=signal?.latest, fresh=latest&&!signal?.stale;
 return <details className="lm-disclosure lm-spot"><summary>$20 spot paper strategy</summary>
  <p>{fresh?labels[latest.reason]:'Waiting for a fresh paired hashpower and BTC/USD snapshot.'} <strong>Simulation only.</strong></p>
  <dl><div><dt>Paired observations this UTC week</dt><dd>{signal?.rows??0} / 168</dd></div>
   <div><dt>Direct BTC benchmark after modeled costs</dt><dd>{sats(signal?.funding)}</dd></div>
   {fresh&&<><div><dt>Simulated budget reserved if eligible</dt><dd>{sats(latest.budget)}</dd></div>
    <div><dt>Stressed edge vs. keeping BTC</dt><dd>{signed(latest.upside)}</dd></div></>}
  </dl>
  <p>Uses the first paired quote each UTC week to value a fictional $20. Assumes a 1% BTC conversion cost and a 250-sat funding reserve. Bids require two passing captures. Six hours are modeled at or below the opening limit, using visible supply and conservative delivery. Quotes are snapshots, not fills.</p>
 </details>;
}
export function LammbSpotReplay({replay}:{replay:Replay}){
 if(!replay)return null;
 return <details className="lm-disclosure lm-spot"><summary>Weekly $20 simulated ledger</summary>
  <dl><div><dt>Starting BTC after modeled costs</dt><dd>{sats(replay.funding)}</dd></div>
   <div><dt>Uncommitted paper BTC</dt><dd>{sats(replay.cash)}</dd></div><div><dt>Reserved in paper bid</dt><dd>{sats(replay.reserved)}</dd></div>
   <div><dt>Modeled spend / returned</dt><dd>{sats(replay.spent)} / {sats(replay.received)}</dd></div>
   <div><dt>Settled edge vs. holding</dt><dd>{signed(replay.pnl)}</dd></div><div><dt>Settled bids / losses</dt><dd>{replay.settled} / {replay.losses}</dd></div></dl>
  <p>{replay.blocked?'Missing or irregular evidence. The simulated reserve is locked this week.':replay.review==='paper-review'?'Paper results meet the review screen. No real action is authorized.':'Not enough profitable evidence for paper review.'}</p>
  {replay.decisions&&replay.decisions.length>0&&<details className="lm-phase-details"><summary>Latest paper decisions</summary><ul className="lm-phase-archive">{replay.decisions.slice(-12).reverse().map(x=><li key={x.hour}><time>{new Date(x.hour).toISOString().slice(5,16).replace('T',' ')} UTC</time><span>{x.kind.replaceAll('-',' ')}</span><strong>{x.delta===undefined?'—':signed(x.delta)}</strong></li>)}</ul></details>}
 </details>;
}
