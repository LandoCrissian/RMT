'use client';
import './utility-ui.css';
import {useEffect,useState} from 'react';
import {ArrowDown,ArrowLeft,ArrowUpRight,Check,ChevronDown,LockKeyhole,ShieldCheck} from 'lucide-react';
import {ASSETS,GENESIS_CONTRACT,GENESIS_OPENSEA,ROBINHOOD_EXPLORER,
  VAULT_PATH,formatUnits,type Asset,type AssetTotals,type MiningStatus,type VaultPublic} from '@/lib/lammb-vault';
import {NONFINANCIAL_TIERS} from '@/lib/rmt-commercial';
import {MONEY_LAB_PATH} from '@/lib/lammb-money-lab';
import {LammbWalletPanel,useLammbWallet,request,short} from './LammbWalletAccess';
import './lammb-vault.css';

export function VaultTop({manage=false}:{manage?:boolean}){
  return <div className="lv-top">
    <a className="lv-brand" href="/">RMT<span>.</span></a>
    <a href={manage?VAULT_PATH:'/projects/lammbs'}><ArrowLeft size={16}/>{manage?'Back to the Vault':'Back to LAMMBs'}</a>
  </div>;
}
export function Amounts({totals,empty}:{totals:AssetTotals;empty:string}){
  const present=(Object.keys(ASSETS) as Asset[]).filter(asset=>totals[asset]!==undefined);
  return present.length?<ul className="lv-amounts">{present.map(asset=><li key={asset}><strong>{formatUnits(totals[asset]!,asset)}</strong> <span>{asset}</span></li>)}</ul>:<p className="lv-empty">{empty}</p>;
}
export function MiningActivity({mining}:{mining:MiningStatus}){
  if(mining.status!=='reported')return <div><p className="lv-empty">{mining.status==='unconfigured'?'No LAMMB mining account connected.':'Mining data is temporarily unavailable.'}</p>
    <p>No hashrate or earnings are reported until RMT receives data from the LAMMB mining account.</p></div>;
  const hashrate=new Intl.NumberFormat('en-US',{maximumSignificantDigits:4});
  return <div>
    <ul className="lv-amounts">
      <li><strong>{hashrate.format(mining.hashrate1hTH)} TH/s</strong> <span>1-hour average</span></li>
      <li><strong>{hashrate.format(mining.hashrate24hTH)} TH/s</strong> <span>24-hour average</span></li>
      <li><strong>{mining.workersOk}</strong> <span>healthy workers reported</span></li>
      <li><strong>{mining.cumulativePoolRewardBTC} BTC</strong> <span>lifetime pool reward</span></li>
    </ul>
    {mining.worker&&<p>Worker {mining.worker.name}: {mining.worker.status}.
      {mining.worker.hashrate1hTH!==undefined&&<> {hashrate.format(mining.worker.hashrate1hTH)} TH/s (1 hour), {hashrate.format(mining.worker.hashrate24hTH!)} TH/s (24 hours).</>}
      {mining.worker.lastShare!==undefined&&<> Last accepted share: {mining.worker.lastShare?new Date(mining.worker.lastShare*1000).toISOString():'none reported'}.</>}
    </p>}
    <p>{mining.provider} · Checked {new Date(mining.checkedAt).toISOString().slice(0,16).replace('T',' ')} UTC. Pool rewards are not verified wallet payouts or net profit.</p>
  </div>;
}
export default function LammbVault(){
  const [overview,setOverview]=useState<VaultPublic|null>(null);
  const [publicState,setPublicState]=useState<'loading'|'ready'|'error'>('loading');
  const refreshOverview=(signal?:AbortSignal)=>{
    setPublicState('loading');
    return request<VaultPublic>('',undefined,signal).then(data=>{setOverview(data);setPublicState('ready');})
      .catch(()=>{if(!signal?.aborted)setPublicState('error');});
  };
  useEffect(()=>{const controller=new AbortController();void refreshOverview(controller.signal);return()=>controller.abort();},[]);
  useEffect(()=>{
    const reveal=()=>{const disclosure=document.getElementById('wallet-access');if(location.hash==='#wallet-access'&&disclosure instanceof HTMLDetailsElement)disclosure.open=true;};
    reveal();window.addEventListener('hashchange',reveal);return()=>window.removeEventListener('hashchange',reveal);
  },[]);
  const access=useLammbWallet(),member=access.member;
  const routed=Boolean(overview?.treasury&&overview.royalty?.receiver===overview.treasury.address);
  const source=ROBINHOOD_EXPLORER+'/token/'+GENESIS_CONTRACT;
  return <main className="lv-shell utility-adjacent">
    <VaultTop/>
    <header className="lv-hero">
      <div className="lv-herocopy">
        <div className="lv-eyebrow"><span/> RMT × LAMMBs Genesis</div>
        <h1>LAMMB <em>Vault.</em></h1>
        <p>The home for LAMMBs Genesis royalties and holder tools. You can view the public treasury without connecting a wallet.</p>
        <div className="lv-hero-actions"><a className="lv-btn primary" href="#treasury"><ArrowDown size={17}/> Public treasury</a><a className="lv-btn" href="/operations">RMT Operations <ArrowUpRight size={17}/></a></div>
      </div>
      <div className="lv-seal" aria-hidden="true"><span>GENESIS</span><strong>5<em>+</em></strong><span>WALLET ACCESS</span></div>
    </header>

    <section className="lv-public" id="treasury" aria-labelledby="lv-treasury-title">
      <div className="lv-eyebrow"><span/> Public treasury</div>
      <h2 id="lv-treasury-title">Follow the royalties.</h2>
      <p>On-chain observations and verified receipts, shown separately from project plans.</p>
      <div className="lv-public-grid">
        <article className="lv-card"><h3>On-chain royalty setting</h3>
          {overview?.royalty?<><strong className="lv-metric">{overview.royalty.rateBps/100}%</strong>
            <a className="lv-long" href={ROBINHOOD_EXPLORER+'/address/'+overview.royalty.receiver} target="_blank" rel="noreferrer">{short(overview.royalty.receiver)}<ArrowUpRight size={14}/></a>
            <p>ERC-2981 sample of #{overview.royalty.sampleIds.join(', #')} at block {overview.royalty.block.toLocaleString()}. Marketplace payout settings and enforcement may differ.</p></>:
            <p className="lv-empty">{publicState==='loading'?'Checking Robinhood Chain…':'No uniform royalty setting verified in the latest check.'}</p>}
        </article>
        <article className="lv-card"><h3>Dedicated treasury</h3>
          {overview?.treasury?<><div className={'lv-status '+(routed?'good':'')}><span/>{routed?'Matches sampled on-chain recipient':'Payout routing not verified'}</div>
            <a className="lv-long" href={ROBINHOOD_EXPLORER+'/address/'+overview.treasury.address} target="_blank" rel="noreferrer">{short(overview.treasury.address)}<ArrowUpRight size={14}/></a>
            <Amounts totals={overview.treasury.balances} empty="Live balances unavailable."/>
            <p>{overview.treasury.block?'Balances at block '+overview.treasury.block.toLocaleString()+'. ':''}Balances may include funds unrelated to royalties.</p></>:
            <p className="lv-empty">{overview?'No dedicated wallet configured. RMT does not receive or route royalties.':publicState==='loading'?'Checking treasury setup…':'Treasury status unavailable.'}</p>}
        </article>
        <article className="lv-card"><h3>Royalties tracked</h3>
          <Amounts totals={overview?.tracked??{}} empty={overview?'No verified receipts logged.':publicState==='loading'?'Loading receipts…':'Receipt totals unavailable.'}/>
          {overview&&<p>{overview.count} verified {overview.count===1?'receipt':'receipts'} across recipient addresses. This ledger is not a complete sales history.</p>}
        </article>
      </div>
      {publicState==='error'&&<button className="lv-btn" onClick={()=>void refreshOverview()}>Retry treasury check</button>}
    </section>
    <section className="lv-public" aria-label="Membership tiers"><div className="lv-eyebrow"><span/> Membership</div><h2>More access, same gate.</h2>
      <p>The five-LAMMB Vault gate stays in place. Higher tiers unlock read-only tools, not rewards or spending authority.</p>
      <div className="lv-public-grid">{NONFINANCIAL_TIERS.map(t=><article className="lv-card" key={t.min}><h3>{t.name} · {t.min}+</h3><p>{t.detail}</p></article>)}</div>
    </section>
    <section className="lv-plan" aria-labelledby="lv-plan-title">
      <div><div className="lv-eyebrow"><span/> Project treasury</div><h2 id="lv-plan-title">How funds are handled.</h2></div>
      <p>The treasury and any future mining expenses are controlled outside RMT. No automatic royalty split or holder payouts are active.</p>
    </section>
    <details id="wallet-access" className="lv-holder-details"><summary><LockKeyhole size={17}/> <strong>Holder access</strong><span>5+ LAMMBs</span><ChevronDown size={16}/></summary>
    <section className="lv-gate" aria-labelledby="lv-gate-title">
      <div className="lv-gate-intro">
        <div className="lv-eyebrow"><span/> Holder access</div>
        <h2 id="lv-gate-title">One wallet. Five LAMMBs.</h2>
        <p>Verify your Genesis holdings on Robinhood Chain. Your signature is free and cannot move or approve tokens.</p>
        <a href={GENESIS_OPENSEA} target="_blank" rel="noreferrer">View Genesis on OpenSea <ArrowUpRight size={14}/></a>
      </div>
      <LammbWalletPanel access={access} id="vault-provider"/>
    </section>

    {member?.eligible&&member.member&&<section className="lv-member" aria-labelledby="lv-member-title">
      <div className="lv-eyebrow"><ShieldCheck size={17}/> Verified holders</div>
      <h2 id="lv-member-title">Inside the Vault</h2>
      <p>Holdings checked at Robinhood Chain block {member.block.toLocaleString()}. Access follows the NFTs if they leave your wallet.</p>
      <p>Membership <strong>{member.member.tier??'Vault'}</strong> {member.balance>=10&&<a href="/bitcoin-mining">Open Bitcoin mining desk <ArrowUpRight size={14}/></a>}</p>
      <div className="lv-member-grid">
        <article className="lv-card"><h3>Received by the treasury</h3><Amounts totals={member.member.treasuryReceipts} empty="No verified receipts to a configured treasury."/>
          <p>Only separately identified royalty payments logged to the configured address. This is not the wallet balance.</p></article>
        <article className="lv-card"><h3>Mining activity</h3><MiningActivity mining={member.member.mining??{status:'unconfigured'}}/></article>
      </div>
      <div className="lv-ledger">
        <h3>Latest verified royalty receipts</h3>
        {member.member.receipts.length?<ul>{member.member.receipts.map(row=><li key={row.hash}><div><strong>Genesis #{row.tokenId}</strong><small>{new Date(row.timestamp*1000).toISOString().slice(0,10)} UTC · {short(row.recipient)}</small></div><strong>{formatUnits(row.amount,row.asset)} {row.asset}</strong><a href={ROBINHOOD_EXPLORER+'/tx/'+row.hash} target="_blank" rel="noreferrer">View proof <ArrowUpRight size={14}/></a></li>)}</ul>:
          <p>No supported sales have been imported. Absence from the ledger does not mean no creator earnings were received.</p>}
      </div>
    </section>}

    </details>
    <footer className="lv-footer"><a href={source} target="_blank" rel="noreferrer">Genesis contract <ArrowUpRight size={14}/></a>
      <a href={MONEY_LAB_PATH}>Money Lab <ArrowUpRight size={14}/></a>
      <a href={VAULT_PATH+'/manage'}>Owner console <Check size={14}/></a></footer>
  </main>;
}
