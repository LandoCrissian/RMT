'use client';
import {useEffect,useState,type FormEvent} from 'react';
import type {FeedbackReport} from '@/lib/server/outskirts-feedback';
import {archivedPlaytestVersion,outskirtsPath,outskirtsVersion,outskirtsVersionLabel,previousCommunityVersion,priorCommunityVersion} from '@/lib/outskirts-playtest';
import './outskirts.css';

type Reply={day:string;reports:FeedbackReport[];nextCursor:string|null};
export default function OutskirtsFeedbackInbox(){
 const [day,setDay]=useState(''),[reply,setReply]=useState<Reply|null>(null),[status,setStatus]=useState('Loading…'),[loading,setLoading]=useState(false);
 const [build,setBuild]=useState<string>(outskirtsVersion);
 async function load(date='',cursor='',version=outskirtsVersion as string){
  setLoading(true);setStatus('Loading…');
  try{
   const query=new URLSearchParams({build:version,...date?{day:date}:{},...cursor?{cursor}:{}});
   const r=await fetch('/api/outskirts/feedback?'+query,{cache:'no-store'});
   if(r.status===401||r.status===403){setReply(null);setStatus('Sign in to RMT with the site owner account to read feedback.');return;}
   if(!r.ok)throw Error();
   const data:Reply=await r.json();
   setDay(data.day);setReply(data);setStatus(data.reports.length?'':'No reports for this date.');
  }catch{setReply(null);setStatus('Feedback could not be loaded. Try again.');}finally{setLoading(false);}
 }
 useEffect(()=>{void load();},[]);
 function filter(e:FormEvent<HTMLFormElement>){e.preventDefault();setReply(null);void load(day,'',build);}
 return <main className="outskirts-page outskirts-owner">
 <a href={outskirtsPath.en}>Back to the playtest</a><h1>The Outskirts feedback</h1>
 <p>Owner inbox. Dates are UTC and reports are not public.</p>
 <form onSubmit={filter}><label>Release<select value={build} onChange={e=>{setBuild(e.target.value);setReply(null);}}><option value={outskirtsVersion}>{outskirtsVersionLabel} Community</option><option value={previousCommunityVersion}>WF008 Community v1 (archive)</option><option value={priorCommunityVersion}>WF007 Community v1 (archive)</option><option value={archivedPlaytestVersion}>WF004 v7 (archive)</option></select></label><label>Report date (UTC)<input aria-label="Report date" type="date" value={day} onChange={e=>{setDay(e.target.value);setReply(null);}}/></label><button className="outskirts-action outskirts-secondary" disabled={loading}>Load reports</button></form>
 <p role="status">{status}</p>
 {reply?.reports.map(r=><article key={r.id}><strong>{[r.rating+'/5',(r.topics??[r.category]).join(', '),r.device,r.browser,r.outcome].filter(Boolean).join(' · ')}</strong><p>{r.message}</p><small>{r.createdAt.replace('T',' ').slice(0,16)} UTC · {r.language.toUpperCase()} · {r.build}</small></article>)}
 {reply?.nextCursor?<button className="outskirts-action outskirts-secondary" type="button" disabled={loading} onClick={()=>void load(reply.day,reply.nextCursor??'',build)}>Next page</button>:null}
 <p><a href="/#account">RMT account</a></p>
 </main>;
}
