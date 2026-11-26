'use client';
import {useState} from 'react';
import {ArrowUpRight,ChevronDown} from 'lucide-react';
import {outreachDraft,type Lead,type LeadStatus,type RadarCandidate} from '@/lib/mint-collaborations';
import {useControlMutation,useControlResource,type ControlApi} from '@/lib/client/use-control';
import {Field,Empty,ErrorPanel,Loading,RefreshButton} from './control-primitives';
import {usePublicLocale} from './PublicLocaleContext';

const path='/api/control/mint-collaborations';
function parse(value:unknown){
 const x=value as {revision:number;leads:Lead[];candidates:RadarCandidate[]};
 if(!x||!Number.isSafeInteger(x.revision)||!Array.isArray(x.leads)||!Array.isArray(x.candidates))throw Error('Invalid collaboration inbox');
 return x;
}
export default function ControlMintCollaborations({api}:{api:ControlApi}){
 const {language}=usePublicLocale(), es=language==='es', t=(en:string,sp:string)=>es?sp:en;
 const [open,setOpen]=useState(false),[source,setSource]=useState(''),[excerpt,setExcerpt]=useState('');
 const [notice,setNotice]=useState('');
 const resource=useControlResource(api,open?path:null,parse), mutation=useControlMutation(api,path);
 const data=resource.data;
 async function save(action:'add'|'review',id?:string,status?:LeadStatus){
  if(!data)return;
  setNotice('');
  const saved=await mutation.run(path,'PATCH',{revision:data.revision,action,...(action==='add'?{source,excerpt}:{id,status})},parse);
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
   <p>{t('Private workspace for public team invitations. Discovery is not endorsement, and drafts are never sent by RMT.','Espacio privado para invitaciones públicas. Aparecer en el radar no es un respaldo y RMT nunca envía borradores.')}</p>
   {resource.error?<ErrorPanel message={resource.error} onRetry={()=>void resource.reload()}/>:!data?<Loading/>:<>
    <details className="mint-collab-candidates"><summary>{t('Recently spotted projects','Proyectos detectados recientemente')} · {data.candidates.length}</summary>
     {data.candidates.length?<ul>{data.candidates.map(x=><li key={x.slug}><a href={'https://opensea.io/collection/'+encodeURIComponent(x.slug)+'/overview'} target="_blank" rel="noreferrer noopener">{x.name} <ArrowUpRight size={13}/></a></li>)}</ul>:<p>{t('No recent marketplace observations.','No hay observaciones recientes del mercado.')}</p>}
     <p className="cc-muted">{t('Read from the cached Radar. No directory listing or ownership is implied.','Datos del radar. No implican publicación en el directorio ni titularidad.')}</p>
    </details>
    <form className="mint-collab-form" onSubmit={event=>{event.preventDefault();void save('add');}}>
     <Field label={t('Public post from the team','Publicación del equipo')}><input type="url" placeholder="https://x.com/…/status/…" required maxLength={240} value={source} onChange={event=>setSource(event.target.value)}/></Field>
     <Field label={t('Excerpt showing the invitation','Extracto de la invitación')}><textarea rows={2} required minLength={12} maxLength={500} value={excerpt} onChange={event=>setExcerpt(event.target.value)}/></Field>
     <button className="cc-button cc-primary" type="submit" disabled={mutation.busy||resource.loading||mutation.needsRefresh}>{t('Save for review','Guardar para revisión')}</button>
    </form>
    {notice&&<p role="status">{notice}</p>}
    {mutation.error&&<p role="alert">{mutation.error} {mutation.needsRefresh&&<RefreshButton busy={resource.loading} onClick={()=>void resource.reload().then(value=>{if(value)mutation.clear();})}/>}</p>}
    {!data.leads.length?<Empty title={t('No leads saved yet','Aún no hay invitaciones guardadas')} description={t('Add a team’s public invitation to start the review.','Añade una invitación pública del equipo para comenzar.')}/>:<ul className="mint-collab-list">{data.leads.map(lead=><li key={lead.id}>
     <div className="mint-collab-head"><strong>@{lead.team}</strong><small>{statusLabels[lead.status]} · {signalLabels[lead.signal]}</small></div>
     <a href={lead.source} target="_blank" rel="noreferrer noopener">{t('Open original post','Abrir publicación original')} <ArrowUpRight size={13}/></a>
     <details><summary>{t('Saved excerpt','Extracto guardado')}</summary><blockquote>{lead.excerpt}</blockquote></details>
     {lead.status==='draft'&&<details><summary>{t('View outreach draft','Ver borrador')}</summary><textarea rows={5} value={outreachDraft(lead)??''} readOnly aria-label={t('Outreach draft','Borrador')}/></details>}
     {lead.status!=='opt-out'&&<div className="mint-collab-actions">
      {lead.status==='review'&&lead.signal!=='unclear'&&<button className="cc-button" type="button" disabled={mutation.busy||resource.loading||mutation.needsRefresh} onClick={()=>void save('review',lead.id,'draft')}>{t('I verified the invitation · prepare draft','Verifiqué la invitación · preparar borrador')}</button>}
      {lead.status!=='dismissed'&&<button className="cc-button" type="button" disabled={mutation.busy||resource.loading||mutation.needsRefresh} onClick={()=>void save('review',lead.id,'dismissed')}>{t('Dismiss','Descartar')}</button>}
      <button className="cc-button" type="button" disabled={mutation.busy||resource.loading||mutation.needsRefresh} onClick={()=>void save('review',lead.id,'opt-out')}>{t('Do not contact this team','No contactar a este equipo')}</button>
     </div>}
    </li>)}</ul>}
   </>}
  </div>
 </details>;
}
