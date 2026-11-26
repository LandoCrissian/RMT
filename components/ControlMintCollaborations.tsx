'use client';
import {useState} from 'react';
import {ArrowUpRight,ChevronDown} from 'lucide-react';
import {outreachDraft,type BuilderInvite,type Lead,type LeadStatus,type RadarCandidate} from '@/lib/mint-collaborations';
import {useControlMutation,useControlResource,type ControlApi} from '@/lib/client/use-control';
import {Field,Empty,ErrorPanel,Loading,RefreshButton} from './control-primitives';
import {usePublicLocale} from './PublicLocaleContext';

const path='/api/control/mint-collaborations';
function parse(value:unknown){
 const x=value as {revision:number;leads:Lead[];candidates:RadarCandidate[];builder:BuilderInvite[];builderAvailable:boolean;marketStatus:string;marketCheckedAt:number};
 if(!x||!Number.isSafeInteger(x.revision)||!Array.isArray(x.leads)||!Array.isArray(x.candidates)||!Array.isArray(x.builder))throw Error('Invalid collaboration inbox');
 return x;
}
export default function ControlMintCollaborations({api}:{api:ControlApi}){
 const {language}=usePublicLocale(), es=language==='es', t=(en:string,sp:string)=>es?sp:en;
 const [open,setOpen]=useState(false),[source,setSource]=useState(''),[excerpt,setExcerpt]=useState('');
 const [notice,setNotice]=useState('');
 const resource=useControlResource(api,open?path:null,parse), mutation=useControlMutation(api,path);
 const data=resource.data;
 const blocked=mutation.busy||resource.loading||mutation.needsRefresh;
 const date=(stamp:number)=>new Intl.DateTimeFormat(language,{dateStyle:'medium',timeStyle:'short'}).format(stamp);
 async function save(action:'add'|'review'|'track',id?:string,status?:LeadStatus,sourceRevision?:number){
  if(!data)return;
  setNotice('');
  const saved=await mutation.run(path,'PATCH',{revision:data.revision,action,...(action==='add'?{source,excerpt}:{id,status,sourceRevision})},parse);
  if(!saved)return;
  if(action==='add'){setSource('');setExcerpt('');}
  setNotice(t('Saved. Nothing was sent.','Guardado. No se envió ningún mensaje.'));
  await resource.reload();
 }
 const statusLabels={review:t('Review','Revisar'),draft:t('Draft ready','Borrador listo'),dismissed:t('Dismissed','Descartado'),'opt-out':t('Do not contact','No contactar')};
 const signalLabels={allocation:t('Possible allowlist / GTD','Posible allowlist / GTD'),collaboration:t('Possible collaboration','Posible colaboración'),unclear:t('Invitation unclear','Invitación sin confirmar')};
 return <details className="cc-panel mint-collab" onToggle={event=>setOpen(event.currentTarget.open)}>
  <summary><strong>{t('Mint collaboration inbox','Colaboraciones de acuñación')}</strong><ChevronDown size={16}/></summary>
  <div className="mint-collab-body">
   <p>{t('Public invitations from verified RMT builders appear here automatically. Marketplace phases are tracked separately. Nothing is sent.','Las invitaciones públicas de equipos verificados en RMT aparecen aquí automáticamente. Las fases del mercado se muestran por separado. No se envían mensajes.')}</p>
   {resource.error?<ErrorPanel message={resource.error} onRetry={()=>void resource.reload()}/>:!data?<Loading/>:<>
    <div className="mint-collab-head"><strong>{t('New builder invitations','Nuevas invitaciones')} · {data.builder.length}</strong><RefreshButton busy={resource.loading} onClick={()=>void resource.reload()}/></div>
    {data.builder.length?<ul className="mint-collab-list">{data.builder.map(x=><li key={x.id}>
     <div className="mint-collab-head"><strong>{x.name}</strong><small>{x.signal==='gtd'?'GTD':t('Allowlist','Lista de acceso')}</small></div>
     <a href={(es?'/es':'')+x.source} target="_blank" rel="noreferrer noopener">{x.title} <ArrowUpRight size={13}/></a>
     <small>{t('Published','Publicado')} · {date(x.publishedAt)}</small>
     <details><summary>{t('Invitation excerpt','Extracto de la invitación')}</summary><blockquote>{x.excerpt}</blockquote></details>
     <div className="mint-collab-actions"><button className="cc-button cc-primary" type="button" disabled={blocked} onClick={()=>void save('track',x.id,'review',x.revision)}>{t('Track for review','Seguir para revisión')}</button><button className="cc-button" type="button" disabled={blocked} onClick={()=>void save('track',x.id,'dismissed',x.revision)}>{t('Dismiss','Descartar')}</button><button className="cc-button" type="button" disabled={blocked} onClick={()=>void save('track',x.id,'opt-out',x.revision)}>{t('Do not contact','No contactar')}</button></div>
    </li>)}</ul>:<p className="cc-muted">{data.builderAvailable?t('No matching public builder invitations in the recent scan. X posts can still be added manually.','No hay invitaciones públicas que coincidan en la consulta reciente. Puedes agregar publicaciones de X manualmente.'):t('Builder announcements could not be checked. Refresh to retry.','No se pudieron consultar los anuncios. Actualiza para volver a intentar.')}</p>}
    <details className="mint-collab-candidates"><summary>{t('Marketplace phase watch','Fases del mercado')} · {data.candidates.length}</summary>
     <p className="cc-muted">{t('Observed or scheduled phases only. These are not team invitations or wallet eligibility.','Solo fases observadas o programadas. No son invitaciones del equipo ni prueban elegibilidad.')}</p>
     {data.marketStatus!=='observed'&&<p className="cc-muted">{t('The last marketplace scan was incomplete.','La última consulta del mercado fue incompleta.')}{data.marketCheckedAt?' '+date(data.marketCheckedAt):''}</p>}
     {data.candidates.length?<ul className="mint-collab-phase-list">{data.candidates.map(x=><li key={x.slug}><a href={'https://opensea.io/collection/'+encodeURIComponent(x.slug)+'/overview'} target="_blank" rel="noreferrer noopener">{x.name} <ArrowUpRight size={13}/></a><small>{x.phase?(x.phase.kind==='gtd'?'GTD':x.phase.kind==='fcfs'?'FCFS':t('Allowlist','Lista de acceso'))+' · '+(x.phase.state==='upcoming'?t('Scheduled','Programada')+' '+date(x.phase.start):t('Open at last check','Abierta al consultar')):t('No fresh restricted phase','Sin fase restringida reciente')}</small></li>)}</ul>:<p>{t('No recent marketplace observations.','No hay observaciones recientes del mercado.')}</p>}
    </details>
    <details className="mint-collab-candidates"><summary>{t('Add a public X invitation','Añadir invitación pública de X')}</summary>
    <form className="mint-collab-form" onSubmit={event=>{event.preventDefault();void save('add');}}>
     <Field label={t('Public post from the team','Publicación del equipo')}><input type="url" placeholder="https://x.com/…/status/…" required maxLength={240} value={source} onChange={event=>setSource(event.target.value)}/></Field>
     <Field label={t('Excerpt showing the invitation','Extracto de la invitación')}><textarea rows={2} required minLength={12} maxLength={500} value={excerpt} onChange={event=>setExcerpt(event.target.value)}/></Field>
     <button className="cc-button cc-primary" type="submit" disabled={blocked}>{t('Save for review','Guardar para revisión')}</button>
    </form>
    </details>
    {notice&&<p role="status">{notice}</p>}
    {mutation.error&&<p role="alert">{mutation.error} {mutation.needsRefresh&&<RefreshButton busy={resource.loading} onClick={()=>void resource.reload().then(value=>{if(value)mutation.clear();})}/>}</p>}
    {!data.leads.length?<Empty title={t('No leads saved yet','Aún no hay invitaciones guardadas')} description={t('Track a public builder invitation or add a public X post.','Sigue una invitación pública o agrega una publicación pública de X.')}/>:<ul className="mint-collab-list">{data.leads.map(lead=><li key={lead.id}>
     <div className="mint-collab-head"><strong>{lead.builder?.name??'@'+lead.team}</strong><small>{statusLabels[lead.status]} · {signalLabels[lead.signal]}</small></div>
     {lead.sourceInactive?<p className="cc-muted">{t('The original invitation is no longer confirmed. Drafting is paused.','La invitación original ya no está confirmada. No se puede preparar un borrador.')}</p>:<><a href={(es&&lead.builder?'/es':'')+lead.source} target="_blank" rel="noreferrer noopener">{t('Open original post','Abrir publicación original')} <ArrowUpRight size={13}/></a>
     <details><summary>{t('Saved excerpt','Extracto guardado')}</summary><blockquote>{lead.excerpt}</blockquote></details></>}
     {lead.status==='draft'&&!lead.sourceInactive&&<details><summary>{t('View outreach draft','Ver borrador')}</summary><textarea rows={5} value={outreachDraft(lead,es)??''} readOnly aria-label={t('Outreach draft','Borrador')}/></details>}
     {lead.status!=='opt-out'&&<div className="mint-collab-actions">
      {lead.status==='review'&&!lead.sourceInactive&&lead.signal!=='unclear'&&<button className="cc-button" type="button" disabled={blocked} onClick={()=>void save('review',lead.id,'draft')}>{t('I verified the invitation · prepare draft','Verifiqué la invitación · preparar borrador')}</button>}
      {lead.status!=='dismissed'&&<button className="cc-button" type="button" disabled={mutation.busy||resource.loading||mutation.needsRefresh} onClick={()=>void save('review',lead.id,'dismissed')}>{t('Dismiss','Descartar')}</button>}
      <button className="cc-button" type="button" disabled={mutation.busy||resource.loading||mutation.needsRefresh} onClick={()=>void save('review',lead.id,'opt-out')}>{t('Do not contact this team','No contactar a este equipo')}</button>
     </div>}
    </li>)}</ul>}
   </>}
  </div>
 </details>;
}
