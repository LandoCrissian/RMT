'use client';
import {usePublicLocale} from './PublicLocaleContext';
import {useState,type FormEvent} from 'react';

import type {CalendarType as EventType,CalendarEvent,EventFields} from '@/lib/calendar';
type ManagedEvent=CalendarEvent&{sourceUrl?:string};
export type {EventType,ManagedEvent,EventFields};
export function localTime(value:number|null|undefined){
  if(!Number.isFinite(value)||value==null)return '';
  const d=new Date(value);
  return new Date(d.getTime()-d.getTimezoneOffset()*60_000).toISOString().slice(0,19);
}
export function EventForm({types,artworkChoices,initial,busy,onSave,onClose,reviewOnly=false}:{
  types:EventType[];artworkChoices:string[];initial?:Partial<EventFields>;busy:boolean;
  onSave:(fields:EventFields,submit:boolean)=>Promise<void>;onClose:()=>void;reviewOnly?:boolean;
}){
  const {t}=usePublicLocale();
  const [error,setError]=useState('');
  async function save(e:FormEvent<HTMLFormElement>){
    e.preventDefault();const form=new FormData(e.currentTarget),text=(key:string)=>String(form.get(key)??'').trim();
    const startsAt=new Date(text('start')).getTime(),endsAt=text('end')?new Date(text('end')).getTime():null;
    if(!Number.isFinite(startsAt)||(endsAt!==null&&(!Number.isFinite(endsAt)||endsAt<=startsAt))){setError('Choose an end time later than the start time.');return;}
    setError('');
    const fields={title:text('title'),description:text('description'),destination:text('destination'),access:text('access'),typeId:text('typeId'),artwork:text('artwork'),startsAt,endsAt};
    await onSave(fields,(e.nativeEvent as SubmitEvent).submitter?.getAttribute('value')==='submit');
  }
  return <form onSubmit={save} className="st-panel"><fieldset disabled={busy} className="calendar-fields">
    <label className="st-field">{t("Event title")}<input name="title" required defaultValue={initial?.title} maxLength={100}/></label>
    <label className="st-field">{t("Event type")}<select name="typeId" required defaultValue={initial?.typeId??(types.some(t=>t.id==='community'&&!t.archived)?'community':'')}><option value="" disabled>{t("Choose an event type")}</option>{types.filter(t=>!t.archived).map(type=><option key={type.id} value={type.id}>{t(type.name)}</option>)}</select></label>
    <label className="st-field">{t("Description")}<textarea name="description" required maxLength={2000} rows={4} defaultValue={initial?.description}/></label>
    <p>{t("Times shown in")} {Intl.DateTimeFormat().resolvedOptions().timeZone}.</p>
    <div className="st-fields-two"><label className="st-field">{t("Starts")}<input type="datetime-local" name="start" required step="1" defaultValue={localTime(initial?.startsAt)}/></label>
    <label className="st-field">{t("Ends (optional)")}<input type="datetime-local" name="end" step="1" defaultValue={localTime(initial?.endsAt)}/></label></div>
    <label className="st-field">{t("Event destination")}<input type="url" name="destination" required placeholder="https://" defaultValue={initial?.destination}/></label>
    <label className="st-field">{t("Access details")}<input name="access" maxLength={300} defaultValue={initial?.access}/></label>
    <label className="st-field">{t("Project artwork")}<select name="artwork" defaultValue={initial?.artwork??''}><option value="">{t("Default project artwork")}</option>{artworkChoices.map((url,i)=><option key={url} value={url}>{i+1} · {url.split('/').pop()}</option>)}</select></label>
    {error&&<p role="alert" className="st-error">{t(error)}</p>}
    <div className="up-owned-actions">{!reviewOnly&&<button className="st-button st-secondary" type="submit" value="draft">{t("Save draft")}</button>}<button className="st-button st-primary" type="submit" value="submit">{t(reviewOnly?'Send suggestion to review':'Submit for review')}</button><button type="button" className="st-text-button" onClick={onClose}>{t("Close editor")}</button></div>
    </fieldset></form>;
}

