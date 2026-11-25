'use client';
import {useState} from 'react';
import {useControlResource,useControlMutation,type ControlApi} from '@/lib/client/use-control';
import {SourceReview} from './control-source-review';
import {ConfirmDialog,ErrorPanel,Loading,PanelHeading,SaveNotice} from './control-primitives';
import {type EventType,type ManagedEvent} from './EventForm';
import './calendar-management.css';

type Workspace={canApproveDiscovered?:boolean;events:(ManagedEvent&{requiresOwnerApproval?:boolean})[];types:EventType[];history:{eventId:string;actor:string;revision:number;action:string;reason:string;createdAt:number}[];
  stats:{published:number;saved:number;reminders:number};projects:{id:string;name:string;artworkChoices:string[]}[]};
function parse(v:unknown){
  const d=v as Workspace;
  if(![d?.events,d?.types,d?.history,d?.projects].every(Array.isArray)||![d?.stats?.published,d?.stats?.saved,d?.stats?.reminders].every(Number.isSafeInteger))throw Error('Calendar workspace is incomplete.');
  return d;
}
type Decision={label:string;detail:string;body:Record<string,unknown>};
const path='/api/control/calendar';
export default function ControlCalendar({api}:{api:ControlApi}){
  const resource=useControlResource(api,path,parse,'calendar'),mutation=useControlMutation(api,'calendar');
  const [decision,setDecision]=useState<Decision|null>(null),[notice,setNotice]=useState(''),[filter,setFilter]=useState('pending');
  const [typeId,setTypeId]=useState('');
  const data=resource.data;
  async function refreshIntelligence(){
    const result=await mutation.run('/api/control/intelligence','POST',{},value=>{
      const status=(value as {status?:unknown})?.status;
      if(!['not-configured','recent','incomplete','observed'].includes(String(status)))throw Error('Could not verify the refresh.');
      return String(status);
    });
    if(result)setNotice(({ 'not-configured':'The market source is not configured.',recent:'A market refresh was attempted recently.',incomplete:'The market source returned incomplete data. No rankings were published.',observed:'Market data refreshed. Only collections that pass the activity safeguards will appear.' })[result]??'');
  }
  async function reload(){setDecision(null);mutation.clear();await resource.reload();}
  async function confirm(reason:string){
    if(!decision)return;
    const result=await mutation.run(path,'PATCH',{...decision.body,reason},v=>{if(!v||typeof v!=='object')throw Error('Incomplete calendar response.');return true;});
    if(result){setDecision(null);setNotice('Calendar change saved.');await resource.reload();}
  }
  if(resource.error)return <ErrorPanel message={resource.error} onRetry={()=>void reload()}/>;
  if(!data)return <Loading label="Loading calendar workspace…"/>;
  const types=data.types,editingType=types.find(t=>t.id===typeId);
  const rows=data.events.filter(e=>filter==='all'||e.status===filter);
  function review(event:ManagedEvent,action:string,label:string){setDecision({label,detail:event.projectName+' · '+event.title,body:{action,id:event.id,expectedRevision:event.revision}});}
  return <section className="cc-section calendar-management"><PanelHeading title="Calendar" description="Review events, schedule editorial picks and manage event types."/>
    {data.canApproveDiscovered&&<details className="cc-panel"><summary>RMT Intelligence</summary>
      <p>Discovered events appear under Pending and require owner approval. The market feed uses completed sales, and publishes nothing if coverage is incomplete.</p>
      <button className="cc-button" disabled={mutation.busy||mutation.needsRefresh} onClick={()=>void refreshIntelligence()}>Refresh market data</button>
    </details>}
    <dl className="calendar-stats">{Object.entries(data.stats).map(([key,value])=><div key={key}><dt>{key==='saved'?'Saves':key==='published'?'Published':'Reminders'}</dt><dd>{value}</dd></div>)}</dl>
    <section className="cc-panel"><h3>Event moderation</h3><label>Status <select aria-label="Event status" value={filter} onChange={e=>setFilter(e.target.value)}>{['pending','published','rejected','cancelled','removed','all'].map(s=><option key={s} value={s}>{s==='all'?'All events':s[0].toUpperCase()+s.slice(1)}</option>)}</select></label>
    {!rows.length&&<p>No events in this view.</p>}
    {rows.map(e=><article key={e.id}><p>{e.projectName} · {types.find(t=>t.id===e.typeId)?.name??e.typeId} · {e.status}{e.featured?' · Featured':''}</p><h4>{e.title}</h4><p>{e.description}</p><p>{new Date(e.startsAt).toLocaleString()}{e.endsAt?' – '+new Date(e.endsAt).toLocaleString():''}</p>
      {e.sourceUrl&&<p><a href={e.sourceUrl} target="_blank" rel="noreferrer">Official source evidence</a></p>}{e.destination&&<a href={e.destination} target="_blank" rel="noreferrer">Event destination</a>}{e.access&&<p>{e.access}</p>}{e.artwork&&<p>Artwork: {e.artwork}</p>}
      <div className="calendar-actions">{e.status==='pending'&&<>{e.requiresOwnerApproval&&!data.canApproveDiscovered?<span>Owner approval required</span>:<button className="cc-button cc-primary" onClick={()=>review(e,'approve','Approve event')}>Approve</button>}<button className="cc-button" onClick={()=>review(e,'reject','Reject event')}>Reject</button></>}
      {e.hasPublished&&!['cancelled','removed'].includes(e.status)&&<button className="cc-button" onClick={()=>review(e,e.featured?'unfeature':'feature',e.featured?'Remove editorial pick':'Feature event')}>{e.featured?'Unfeature':'Feature event'}</button>}{e.status!=='removed'&&<button className="cc-button" onClick={()=>review(e,'remove','Remove event')}>Remove event</button>}</div></article>)}
    </section>
    <details className="cc-panel"><summary>Event types</summary><label>Event type<select value={typeId} onChange={e=>setTypeId(e.target.value)}><option value="">New event type</option>{types.map(t=><option key={t.id} value={t.id}>{t.name}{t.archived?' · archived':''}</option>)}</select></label>
    <form className="calendar-fields" key={typeId+'-'+(editingType?.revision??0)} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);const name=String(f.get('name')).trim();setDecision({label:'Save event type',detail:name,body:{action:'type',id:editingType?.id??String(f.get('id')).trim(),name,archived:f.has('archived'),expectedRevision:editingType?.revision??0}});}}>
    {!editingType&&<label>Type identifier<input name="id" required placeholder="community" pattern="[a-z][a-z0-9-]*"/></label>}<label>Type name<input required name="name" defaultValue={editingType?.name} maxLength={60}/></label><label><input type="checkbox" name="archived" defaultChecked={editingType?.archived}/> Archive event type</label><button className="cc-button">Save type</button></form></details>
    <SourceReview api={api}/>
    <details className="cc-panel"><summary>Moderation history</summary>{data.history.length?<ol>{data.history.map((h,i)=><li key={i}><strong>{h.action}</strong> · {new Date(h.createdAt).toLocaleString()} · {data.events.find(e=>e.id===h.eventId)?.title??h.eventId}<p>{h.reason}</p><small>Revision {h.revision} · {h.actor}</small></li>)}</ol>:<p>No moderation decisions yet.</p>}</details>
    {notice&&<p role="status">{notice}</p>}
    {decision?<ConfirmDialog title={decision.label} description={decision.detail} busy={mutation.busy} error={mutation.error} needsRefresh={mutation.needsRefresh} onReload={()=>void reload()} onCancel={()=>{setDecision(null);mutation.clear();}} onConfirm={reason=>void confirm(reason)}/>:<SaveNotice busy={mutation.busy} error={mutation.error} needsRefresh={mutation.needsRefresh} onReload={()=>void reload()}/>}
  </section>;
}
