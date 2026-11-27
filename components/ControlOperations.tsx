'use client';
import {Activity,AlertTriangle,CheckCircle2,Clock3} from 'lucide-react';
import {operationsKinds,type OperationKind,type OperationsReport} from '@/lib/operations';
import {useControlResource,type ControlApi} from '@/lib/client/use-control';
import {ErrorPanel,Loading,PanelHeading,RefreshButton} from './control-primitives';
import {UtilityStatus,UtilityTime} from "./utility-ui";
import ControlMintCollaborations from './ControlMintCollaborations';
import './rmt-public-operations.css';
import {usePublicLocale} from './PublicLocaleContext';

const labels:Record<OperationKind,string>={sales:'OpenSea sales',floors:'Directory floors',chain:'Chain indexing',domain:'Apex domain',www:'WWW domain'};
const states={ok:'Healthy',error:'Failed',limited:'Rate limited',unknown:'Inconclusive'} as const;
const renewalStates={'not-configured':'Not configured',unverified:'Not verified',active:'Stored credential active',due:'Renewal due',expired:'Expired',unavailable:'Unavailable'} as const;
function report(value:unknown){
 const data=value as OperationsReport;
 if(!data||!Number.isSafeInteger(data.at)||!data.feeds||!data.renewal)throw Error('Invalid operations report');
 return data;
}
export default function ControlOperations({api}:{api:ControlApi}){
 const {t,language}=usePublicLocale();
 const result=useControlResource(api,'/api/control/operations',report);
 const date=(at:number|null|undefined)=>at==null?t('Not observed'):new Intl.DateTimeFormat(language,{dateStyle:'medium',timeStyle:'short'}).format(at);
 const data=result.data;
 const alerts=data?operationsKinds.flatMap(kind=>{
  const incident=data.feeds[kind]?.incidents.at(-1);
  return incident&&incident.resolvedAt===null?[{kind,...incident}]:[];
 }):[];
 return <div className="cc-section ops-center">
  <PanelHeading eyebrow={t('OWNER ONLY')} title={t('RMT Operations Center')} description={t('Collector health, verified data freshness, and recovery history.')}
    actions={<RefreshButton busy={result.loading} onClick={()=>void result.reload()}/>}/>
  {data&&!result.error&&<p className="ut-kicker">{t("Report generated")} · <UtilityTime at={data.at} language={language}/></p>}
  <ControlMintCollaborations api={api}/>
  {result.error?<ErrorPanel message={t('Could not load operations.')} onRetry={()=>void result.reload()}/>:!data?<Loading label={t('Loading operations…')}/>:<>
   <section className="cc-panel" aria-labelledby="ops-alerts">
    <h3 id="ops-alerts"><AlertTriangle size={17}/> {t('Needs attention')}</h3>
    {!data.storage&&<p>{t('Operations storage is unavailable.')}</p>}
    {!data.market?.fresh&&<p>{t('No fresh, complete sales snapshot is available.')}</p>}
    {!data.usd?.current&&<p>{t('A current USD conversion is not in cache.')}</p>}
    {(!data.chain?.at||data.at-data.chain.at>90*60_000)&&<p>{t('A recent verified chain checkpoint is not available.')}</p>}
    {data.renewal.state!=='active'&&<p>{t('OpenSea renewal')}: {t(renewalStates[data.renewal.state])}</p>}
    {alerts.map(i=><p key={i.kind}>{t(labels[i.kind])} · {t(states[i.state])} · {date(i.openedAt)}</p>)}
    {data.cooldownUntil&&<p>{t('OpenSea reads resume no earlier than')} {date(data.cooldownUntil)}</p>}
    {!alerts.length&&<p className="cc-muted">{t('No open recorded incidents. An unobserved service is not a health confirmation.')}</p>}
   </section>
   <div className="ops-grid">
    <section className="cc-panel"><h3><Activity size={17}/> {t('Market evidence')}</h3>
      <dl><dt>{t('Last sales collection')}</dt><dd>{date(data.market?.at)}{data.market&&<> · {data.market.covered}/{data.market.tracked}</>}</dd>
      <dt>{t('Active floor quotes')}</dt><dd>{data.floors?.active??'—'}{data.floors&&<> · {t('Last known')}: {data.floors.lastKnown}</>}</dd>
      <dt>{t('Newest floor observation')}</dt><dd>{date(data.floors?.newestAt)}</dd>
      <dt>{t('USD rate observed')}</dt><dd>{date(data.usd?.at)}{data.usd?.current&&<> · {t('Current')}</>}</dd></dl></section>
    <section className="cc-panel"><h3><Clock3 size={17}/> {t('Renewal and indexing')}</h3>
      <dl><dt>{t('OpenSea renewal')}</dt><dd>{t(renewalStates[data.renewal.state])}</dd>
      <dt>{t('Credential expires')}</dt><dd>{date(data.renewal.expiresAt)}</dd>
      <dt>{t('Renewal retry')}</dt><dd>{date(data.renewal.retryAt)}</dd>
      <dt>{t('Indexed through block')}</dt><dd>{data.chain?.through??'—'}{data.chain?.lagBlocks!=null&&<> · {t('Lag in blocks')}: {data.chain.lagBlocks}</>}</dd>
      <dt>{t('Checkpoint verified')}</dt><dd>{date(data.chain?.at)}</dd></dl></section>
   </div>
   <section className="cc-panel" aria-labelledby="ops-history"><h3 id="ops-history"><CheckCircle2 size={17}/> {t('Observations and incidents')}</h3>
    <p className="cc-muted">{t('Caps are per run, not provider plan quotas. Domain probes measure one vantage point.')}</p>
    {operationsKinds.map(kind=>{
      const feed=data.feeds[kind],latest=feed?.samples.at(-1);
      return <details className="ops-feed" key={kind}><summary><span>{t(labels[kind])}</span><UtilityStatus tone={latest?.state==='ok'?'evidence':latest?.state==='limited'?'limited':latest?.state==='error'?'unavailable':'neutral'}>{latest?t(states[latest.state]):t('Not observed')}</UtilityStatus></summary>
       {latest&&<ul>{feed!.samples.slice(-8).reverse().map(s=><li key={s.at}>{date(s.at)} · {t(states[s.state])}
        {s.http!=null&&<> · HTTP {s.http}</>}{s.ms!=null&&<> · {s.ms} ms</>}
        {s.covered!=null&&<> · {s.covered}/{s.tracked} {t('collections checked')}</>}
        {s.budget!=null&&<> · {s.requests??'—'}/{s.budget} {t('requests')}</>}
        {s.through!=null&&<> · {t('Block')} {s.through}</>}
        {s.run&&<> · <a href={'https://github.com/LandoCrissian/RMT/actions/runs/'+s.run} target="_blank" rel="noopener noreferrer">{t('Workflow run')}</a></>}</li>)}</ul>}
       {!!feed?.incidents.length&&<ul>{feed.incidents.slice(-8).reverse().map(i=><li key={i.openedAt}>{date(i.openedAt)} · {i.resolvedAt?t('Resolved'):t('Open incident')} · {t('Observations')}: {i.count}{i.resolvedAt&&<> · {date(i.resolvedAt)}</>}</li>)}</ul>}
      </details>;
    })}
   </section>
  </>}
 </div>;
}
