'use client';
import {usePublicLocale} from './PublicLocaleContext';
import PublicLanguageLink from './PublicLanguageLink';
import {useEffect,useState} from 'react';
import {CalendarDays,ArrowLeft,ArrowUpRight,Bookmark,Bell,Share2,Download} from 'lucide-react';
import type {CalendarEvent,CalendarType} from '@/lib/calendar';
import './ecosystem-calendar.css';

type Option={id:string;name:string};
export function EventTime({ms}:{ms:number}){
  const {language}=usePublicLocale();
  const [local,setLocal]=useState(false);useEffect(()=>setLocal(true),[]);
  return <time dateTime={new Date(ms).toISOString()}>{new Intl.DateTimeFormat(language==='es'?'es':local?undefined:'en-US',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short',...(local?{}:{timeZone:'UTC'})}).format(ms)}</time>;
}
function Header(){const {t,path,language}=usePublicLocale();return <header className="ec-top"><a href={path('/')}><img src="/icons/rmt-mark-v5.png" width="32" height="32" alt=""/> RMT<span>.</span></a><a href={path('/')}><ArrowLeft size={15}/> {t('Directory')}</a><PublicLanguageLink to={language==='es'?'en':'es'} surface="calendar" /></header>;}
type MemberRow={id:string;reminder:number};
function useCalendarAccount(){
  const [user,setUser]=useState(''),[rows,setRows]=useState<MemberRow[]>([]),[error,setError]=useState(''),[ready,setReady]=useState(false);
  useEffect(()=>{
    let generation=0;
    function clear(){generation++;setRows([]);setUser('');setReady(false);setError('');}
    async function load(){
      clear();const current=generation;
      try{
        const resp=await fetch('/api/session',{cache:'no-store'});if(!resp.ok)throw Error();
        const session=await resp.json() as {authenticated:boolean;emailVerified:boolean;suspended:boolean;userId:string};
        if(current!==generation)return;
        if(session.authenticated&&session.emailVerified&&!session.suspended){
          const r=await fetch('/api/calendar/member',{headers:{'x-rmt-account':session.userId},cache:'no-store'});if(!r.ok)throw Error();
          const values=await r.json() as MemberRow[];
          if(current!==generation)return;
          setRows(values);setUser(session.userId);
        }
        setReady(true);
      }catch{if(current===generation)setError('Your saved events could not be loaded. Refresh to reconnect.');}
    }
    function shown(e:PageTransitionEvent){if(e.persisted)void load();}
    function visibility(){if(document.visibilityState==='visible')void load();else clear();}
    void load();window.addEventListener('pagehide',clear);window.addEventListener('pageshow',shown);document.addEventListener('visibilitychange',visibility);
    return()=>{generation++;window.removeEventListener('pagehide',clear);window.removeEventListener('pageshow',shown);document.removeEventListener('visibilitychange',visibility);};
  },[]);
  return {user,rows,setRows,error,ready};
}
export function Calendar({events,projects,categories,types,initialNow}:{initialNow:number;events:CalendarEvent[];projects:Option[];categories:Option[];types:CalendarType[]}){
  const {t,path,language}=usePublicLocale();
  const [view,setView]=useState('Upcoming'),[project,setProject]=useState(''),[category,setCategory]=useState(''),[type,setType]=useState(''),[now,setNow]=useState(initialNow);
  const member=useCalendarAccount();useEffect(()=>{setNow(Date.now());const timer=setInterval(()=>setNow(Date.now()),60000);return()=>clearInterval(timer);},[]);
  const list=events.filter(e=>(!project||e.projectId===project)&&(!category||e.categories.includes(category))&&(!type||e.typeId===type)&&
    (view==='Saved'?member.rows.some(r=>r.id===e.id):view==='Agenda'?true:now!==null&&(view==='Past'?(e.endsAt??e.startsAt)<now:e.status!=='cancelled'&&(e.endsAt??e.startsAt)>=now)));
  if(view==='Past')list.reverse();
  return <main className="ec"><Header/><header className="ec-intro"><CalendarDays/><h1>{t('Ecosystem calendar')}</h1><p>{t('Find launches, community sessions and events across Robinhood Chain.')}</p></header>
    <nav className="ec-tabs" aria-label={t('Calendar views')}>{['Upcoming','Past','Agenda',...(member.user?['Saved']:[])].map(v=><button key={v} aria-pressed={v===view} onClick={()=>setView(v)}>{t(v)}</button>)}</nav>
    <details className="ec-filter"><summary>{t('Filter events')}{[project,category,type].filter(Boolean).length?' · '+[project,category,type].filter(Boolean).length:''}</summary><div>{([['Project',projects,project,setProject],['Category',categories,category,setCategory],['Event type',types,type,setType]] as const).map(([label,options,val,set])=><label key={label}>{t(label)}<select value={val} onChange={e=>set(e.target.value)}><option value="">{t('All')}</option>{options.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>)}</div></details>
    {member.error&&<p role="alert">{member.error}</p>}{list.length?<ol className="ec-list">{list.map(e=><li key={e.id}><a href={path('/events/'+e.id)}>{e.artwork&&<img src={e.artwork} alt=""/>}<div><small>{e.projectName}{e.featured?' · Editorial pick':''}</small><h2>{language==='es' ? e.es?.title??e.title : e.title}</h2><EventTime ms={e.startsAt}/>{e.status==='cancelled'&&<em>Cancelled</em>}</div><ArrowUpRight size={18}/></a></li>)}</ol>:
    <section className="ec-empty"><CalendarDays/><h2>{now===null?'Loading agenda…':view==='Saved'?'No saved events':project||category||type?'No matching events':view==='Upcoming'?'No upcoming events published':view==='Past'?'No past events published':'No events published'}</h2><a href={path('/')}>{t('Explore projects →')}</a></section>}</main>;
}
export function EventDetail({event:e}:{event:CalendarEvent}){
 const {t,path,language}=usePublicLocale(),copy=language==='es'&&e.es?e.es:e;
 const member=useCalendarAccount(),row=member.rows.find(r=>r.id===e.id),[busy,setBusy]=useState(false),[msg,setMsg]=useState('');
 async function save(saved:boolean,reminder:boolean){setBusy(true);try{
  const r=await fetch('/api/calendar/member',{method:'POST',headers:{'content-type':'application/json','x-rmt-account':member.user},body:JSON.stringify({id:e.id,saved,reminder})});if(!r.ok)throw Error(((await r.json()) as {error:string}).error);
  member.setRows(values=>[...values.filter(v=>v.id!==e.id),...(saved?[{id:e.id,reminder:+reminder}]:[])]);setMsg(reminder?'Reminder enabled for the 24 hours before the event.':saved?'Event saved.':'Event removed from Saved.');
 }catch(err){setMsg(err instanceof Error?err.message:'Could not save. Try again.');}finally{setBusy(false);}}
 async function share(){try{const url='https://rmtlaunch.fun'+path('/events/'+encodeURIComponent(e.id));if(navigator.share)await navigator.share({title:copy.title,url});else{await navigator.clipboard.writeText(url);setMsg('Event link copied.');}}catch(err){if(!(err instanceof DOMException&&err.name==='AbortError'))setMsg('Copy the event URL from your address bar to share.');}}
 return <main className="ec"><Header/><a className="ec-back" href={path('/calendar')}><ArrowLeft size={16}/> {t('Ecosystem calendar')}</a><article className="ec-detail">{e.artwork&&<img className="ec-art" src={e.artwork} alt={e.projectName+' artwork'}/>}<div><a href={path('/projects/'+e.projectSlug)}>{e.projectName}</a><h1>{copy.title}</h1>{e.status==='cancelled'&&<strong>{t('Cancelled')}</strong>}<p><EventTime ms={e.startsAt}/>{e.endsAt&&<> – <EventTime ms={e.endsAt}/></>}</p><p lang={language==='es'&&!e.es?'en':undefined}>{copy.description}</p>{copy.access&&<p><b>{t('Access')}</b> <span lang={language==='es'&&!e.es?'en':undefined}>{copy.access}</span></p>}
 <div className="ec-actions">{e.status!=='cancelled'&&<a href={e.destination} rel="noopener noreferrer" target="_blank">{t('Official event')} <ArrowUpRight size={15}/></a>}{e.editorial&&e.sourceUrl&&e.sourceUrl!==e.destination&&<a href={e.sourceUrl} rel="noopener noreferrer" target="_blank">{t('Organizer announcement')} <ArrowUpRight size={15}/></a>}<a href={'/events/'+e.id+'/calendar.ics'} download><Download size={16}/> {t('Add to calendar (.ics)')}</a><button onClick={share}><Share2 size={16}/> {t('Share')}</button></div>
 {!e.editorial&&member.user&&e.status!=='cancelled'?<div className="ec-actions"><button disabled={busy} aria-pressed={!!row} onClick={()=>save(!row,false)}><Bookmark size={16}/>{row?'Unsave event':'Save event'}</button><button disabled={busy} aria-pressed={!!row?.reminder} onClick={()=>save(true,!row?.reminder)}><Bell size={16}/>{row?.reminder?'Disable reminder':'Remind me in RMT'}</button></div>:!e.editorial&&member.ready&&!member.user?<a href={path('/#account')}>{t('Sign in to save events and set reminders')}</a>:null}<p role="status">{member.error||msg}</p></div></article></main>;
}
