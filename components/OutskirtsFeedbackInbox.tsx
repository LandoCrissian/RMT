'use client';
import {useEffect,useState,type FormEvent} from 'react';
import type {FeedbackReport} from '@/lib/server/outskirts-feedback';
import {outskirtsPath} from '@/lib/outskirts-playtest';
import './outskirts.css';

type Reply={day:string;reports:FeedbackReport[];nextCursor:string|null};
export default function OutskirtsFeedbackInbox(){
 const [day,setDay]=useState(''),[reply,setReply]=useState<Reply|null>(null),[status,setStatus]=useState('Loading…'),[loading,setLoading]=useState(false);
 async function load(date='',cursor=''){
  setLoading(true);setStatus('Loading…');
  try{
   const query=new URLSearchParams({...date?{day:date}:{},...cursor?{cursor}:{}});
   const r=await fetch('/api/outskirts/feedback?'+query,{cache:'no-store'});
   if(r.status===401||r.status===403){setReply(null);setStatus('Sign in to RMT with the site owner account to read feedback.');return;}
   if(!r.ok)throw Error();
   const data:Reply=await r.json();
   setDay(data.day);setReply(data);setStatus(data.reports.length?'':'No reports for this date.');
  }catch{setReply(null);setStatus('Feedback could not be loaded. Try again.');}finally{setLoading(false);}
 }
 useEffect(()=>{void load();},[]);
 function filter(e:FormEvent<HTMLFormElement>){e.preventDefault();void load(day);}
 return <main className="outskirts-page outskirts-owner">
 <a href={outskirtsPath.en}>Back to the playtest</a><h1>The Outskirts feedback</h1>
 <p>Owner inbox. Dates are UTC and reports are not public.</p>
 <form onSubmit={filter}><label>Report date (UTC)<input aria-label="Report date" type="date" value={day} onChange={e=>setDay(e.target.value)}/></label><button className="outskirts-action outskirts-secondary" disabled={loading}>Load reports</button></form>
 <p role="status">{status}</p>
 {reply?.reports.map(r=><article key={r.id}><strong>{r.rating}/5 · {r.category} · {r.device} · {r.outcome}</strong><p>{r.message}</p><small>{r.createdAt.replace('T',' ').slice(0,16)} UTC · {r.language.toUpperCase()} · {r.build}</small></article>)}
 {reply?.nextCursor?<button className="outskirts-action outskirts-secondary" type="button" disabled={loading} onClick={()=>void load(reply.day,reply.nextCursor??'')}>Next page</button>:null}
 <p><a href="/#account">RMT account</a></p>
 </main>;
}
