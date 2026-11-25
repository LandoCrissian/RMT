'use client';
import {useId,useState} from 'react';
import {comparePayoutRoutes,PAYOUT,type WindowDays} from '@/lib/lammb-phase41';
import type {marketReport} from '@/lib/server/lammb-market';

type Reports=Awaited<ReturnType<typeof marketReport>>['portfolios'];
const format=(n:number)=>n.toLocaleString('en-US');
const sats=(n:number|null)=>n===null?'—':format(n)+' sats';
const signed=(n:number|null)=>n===null?'—':(n>0?'+':'')+sats(n);
const field=(v:string)=>/^\d{1,9}$/.test(v)?Number(v):null;

function PayoutComparison(){
  const id=useId(),[amount,setAmount]=useState(''),[cost,setCost]=useState('');
  const size=field(amount),fee=field(cost);
  const result=size!==null&&(!cost||fee!==null)?comparePayoutRoutes(size,fee):null;
  return <details className="lm-card lm-scale-cost">
    <summary>Compare payout costs</summary>
    <p>Enter a hypothetical pool balance after mining fees. The Lightning estimate must include any wallet, liquidity, custody and on-chain withdrawal costs to reach the treasury.</p>
    <div className="lm-scale-inputs"><label htmlFor={id+'-amount'}>Pool balance (sats)
      <input id={id+'-amount'} inputMode="numeric" maxLength={9} value={amount} onChange={e=>setAmount(e.target.value)} placeholder="e.g. 25,000 sats" /></label>
      <label htmlFor={id+'-cost'}>Total Lightning route cost (sats)
      <input id={id+'-cost'} inputMode="numeric" maxLength={9} value={cost} onChange={e=>setCost(e.target.value)} placeholder="Leave blank if unknown" /></label></div>
    <div aria-live="polite">{result?<dl className="lm-scale-facts">
      <div><dt>Direct on-chain</dt><dd>{result.direct===null?'Below minimum':sats(result.direct)}</dd></div>
      <div><dt>Lightning to treasury</dt><dd>{size!>PAYOUT.lightningMax?'Above pool limit':result.lightningCostsUnknown?'Cost unknown':result.lightning===null?'No net proceeds':sats(result.lightning)}</dd></div>
      <div><dt>Lower modeled cost</dt><dd>{result.lightningCostsUnknown&&size!<PAYOUT.freeAt?'Need a Lightning quote':result.result==='wait'?'Wait for a larger balance':result.result==='lightning'?'Lightning route':'Direct on-chain'}</dd></div>
      {result.lightningMaxCostToBeat!==null&&<div><dt>Lightning cost to beat direct</dt><dd>At most {sats(result.lightningMaxCostToBeat)}</dd></div>}
    </dl>:amount||cost?<p>Use whole numbers without separators. Enter a balance from 1 to 500,000,000 sats.</p>:null}</div>
    <p className="lm-source">Braiins Pool lists a 20,000-sat on-chain minimum and a 10,000-sat fee below 500,000 sats. Lightning is free from Braiins for payouts up to 500,000 sats, before any costs to reach the treasury. <a href="https://academy.braiins.com/braiins-pool/rewards-and-payouts" target="_blank" rel="noreferrer">Pool terms</a></p>
  </details>;
}

export function LammbScalePortfolios({reports}:{reports:Reports}){
  const [days,setDays]=useState<WindowDays>(7),[budget,setBudget]=useState(20),id=useId();
  const items=reports?.find(r=>r.days===days)?.portfolios??[];
  const selected=items.find(r=>r.usd===budget),quote=selected?.quote;
  return <details className="lm-card lm-scale">
    <summary>Paper portfolios <span>$20 / $100 / $500</span></summary>
    <p className="lm-scale-notice">Simulated only. The original $20 replay above is unchanged. These comparisons start from the first paired snapshot in each rolling window.</p>
    <div className="lm-scale-switch" role="group" aria-label="Paper performance window">
      {([7,30] as const).map(d=><button className="lm-button" key={d} type="button" aria-pressed={d===days} aria-controls={id} onClick={()=>setDays(d)}>{d} days</button>)}
    </div>
    <div id={id}>
      {selected?<><p className="lm-scale-note" aria-live="polite">{selected.observed} / {selected.expected} paired hours{selected.observed<selected.expected?' · partial coverage':''}{selected.stale?' · no current quote':''}</p>
        <div className="lm-scale-grid" role="group" aria-label="Select a simulated portfolio">
          {items.map(item=><button className="lm-scale-budget" key={item.usd} type="button" aria-pressed={budget===item.usd} onClick={()=>setBudget(item.usd)}>
            <span>${item.usd} paper</span><strong>{signed(item.pnl)}</strong><small>vs. holding BTC</small>
          </button>)}
        </div>
        <dl className="lm-scale-facts" aria-label={'$'+budget+' paper portfolio'}>
          <div><dt>Fee-adjusted BTC hold</dt><dd>{sats(selected.funding)}</dd></div>
          <div><dt>Settled paper value</dt><dd>{sats(selected.settledEquity)}</dd></div>
          <div><dt>Max settled drawdown</dt><dd>{sats(selected.drawdown)}{selected.drawdownBps===null?'':' · '+(selected.drawdownBps/100).toFixed(2)+'%'}</dd></div>
          <div><dt>Settled / no fills</dt><dd>{selected.funding===null?'—':selected.settled+' / '+selected.unfilled}</dd></div>
        </dl>
        {selected.anchor!==null&&<p className="lm-scale-note">BTC hold anchored {new Date(selected.anchor).toISOString().slice(0,16).replace('T',' ')} UTC. {selected.reserved>0?'An unsettled position is excluded from returns. ':''}{selected.stopped?'Drawdown stop triggered.':selected.paused?'An evidence gap froze the open simulation.':''}</p>}
        <details className="lm-scale-model"><summary>Break-even &amp; execution model</summary>
          {quote?<><p>Price units are sats per PH/s-day. Size tested is {quote.speed/1000} PH/s with a {selected.maxMilliPh/1000} PH/s cap.</p>
          <dl className="lm-scale-facts"><div><dt>Observed bid</dt><dd>{format(quote.bid)}</dd></div>
            <div><dt>Stressed break-even</dt><dd>{quote.breakEven===null?'—':format(quote.breakEven)}</dd></div>
            <div><dt>Max modeled entry bid</dt><dd>{quote.entryLimit===null?'—':format(quote.entryLimit)}</dd></div>
            <div><dt>Simulated status</dt><dd>{selected.stopped?'Drawdown stop':selected.paused?'Frozen':quote.reason==='depth'?'Insufficient depth':quote.reason==='cap'?'Over budget':quote.reason==='hurdle'?'Below return hurdle':'Clears price screen'}</dd></div></dl></>:<p>No fresh paired quote. The model will not show a current break-even price.</p>}
          <p className="lm-source">Requires two consecutive qualifying hours at the same modeled size. Models up to six hours at the entry limit, visible depth, 90% delivery, a further 10% yield haircut and at least a 1% spot fee reserve. A 10% settled drawdown stops that replay. Quotes are not fills.</p>
        </details></>:<p role="status">Paired market history is temporarily unavailable. The original replay is unaffected.</p>}
    </div>
    <PayoutComparison/>
  </details>;
}
