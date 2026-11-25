'use client';

import {useEffect,useRef,useState} from 'react';
import {ArrowUpRight,ShieldCheck} from 'lucide-react';

const endpoint='/api/lammb-market/braiins';
type Connection={state:'ready'|'managed'|'environment'|'unavailable';account:string;poolAccount:string|null;revision:string|null;verifiedAt:number|null};

export function LammbBraiinsConnection(){
 const [connection,setConnection]=useState<Connection|null>(null),[reading,setReading]=useState(true);
 const [message,setMessage]=useState(''),[problem,setProblem]=useState(''),[busy,setBusy]=useState(false);
 const field=useRef<HTMLInputElement>(null),pending=useRef(false);
 const statusRequest=useRef<AbortController|null>(null);
 const enabled=connection!==null&&connection.state!=='unavailable';

 async function load(){
  statusRequest.current?.abort();
  const c=new AbortController();statusRequest.current=c;
  setReading(true);setProblem('');setMessage('');
  try{
   const r=await fetch(endpoint,{credentials:'same-origin',cache:'no-store',redirect:'error',signal:c.signal});
   if(!r.ok)throw new Error();
   const value=await r.json() as Connection;
   if(!c.signal.aborted)setConnection(value);
  }catch{
   if(!c.signal.aborted){setConnection(null);setProblem('Could not load the connection. Confirm you are signed in as the RMT owner and retry.');}
  }finally{if(!c.signal.aborted)setReading(false);}
 }

 useEffect(()=>{
  void load();
  const clear=()=>{if(field.current)field.current.value='';};
  window.addEventListener('pagehide',clear);
  return()=>{statusRequest.current?.abort();clear();window.removeEventListener('pagehide',clear);};
 },[]);

 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();
  const input=field.current,token=input?.value.trim()??'';
  if(!connection||!enabled||!input||!token||pending.current)return;
  input.value='';
  pending.current=true;setBusy(true);setMessage('');setProblem('');
  try{
   const r=await fetch(endpoint,{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',
    headers:{'Content-Type':'application/json','X-RMT-Account':connection.account},body:JSON.stringify({token,revision:connection.revision})});
   if(r.status===401||r.status===403||r.status===409){
    setConnection(null);setProblem('The session or credential changed. Reload connection status before trying again.');return;
   }
   if(r.status===422){setProblem('Braiins could not verify that token for this account. Check the account and web API access, then paste a new token.');return;}
   if(r.status===429){setProblem('Too many attempts. Wait one minute before trying again.');return;}
   if(!r.ok)throw new Error();
   setConnection(await r.json() as Connection);
   setMessage(connection.state==='ready'?'Token verified and saved.':'Replacement token verified and saved. Revoke the old access profile in Braiins if it is still active.');
  }catch{setProblem('The save could not be confirmed. Reload connection status before trying again.');}
  finally{pending.current=false;setBusy(false);}
 }

 return <section className="lm-card lm-braiins" aria-labelledby="lm-braiins-title">
  <div className="lm-card-head"><h3 id="lm-braiins-title"><ShieldCheck size={19}/> Braiins Pool connection</h3><span>OWNER ONLY</span></div>
  <p>Connect the pool’s read-only telemetry. This cannot start mining, move BTC, or change payouts.</p>
  <div className="lm-braiins-status">
   <strong>{reading?'Checking connection…':connection?.state==='managed'?'Token verified and stored':connection?.state==='environment'?'Runtime token configured':connection?.state==='ready'?'Ready to connect':'Connection unavailable'}</strong>
   {connection?.poolAccount&&<span>Pool account <b>{connection.poolAccount}</b></span>}
   {connection?.verifiedAt&&<span>Last token validation <time dateTime={new Date(connection.verifiedAt).toISOString()}>{new Date(connection.verifiedAt).toISOString().slice(0,16).replace('T',' ')} UTC</time></span>}
  </div>
  {connection?.state==='unavailable'&&<p>Encrypted storage or the pool account is not configured. Token entry is disabled.</p>}
  {enabled&&<form method="post" autoComplete="off" onSubmit={submit} className="lm-braiins-form">
   <label className="lv-field" htmlFor="lm-braiins-token">{connection?.state==='ready'?'Braiins API token':'New Braiins API token'}
    <input id="lm-braiins-token" ref={field} type="password" autoComplete="off" autoCapitalize="none" spellCheck={false}
     autoCorrect="off" data-1p-ignore data-lpignore="true" maxLength={512} required disabled={busy||reading} aria-describedby="lm-braiins-help"/>
   </label>
   <p id="lm-braiins-help">In Braiins, create a separate <strong>Read-only</strong> access profile and enable <strong>Allow access to web APIs</strong>. Don’t use a mobile pairing code. A replacement is saved only after Braiins verifies the configured account.</p>
   <button className="lm-button lm-primary" type="submit" disabled={busy||reading}>{busy?'Verifying with Braiins…':connection?.state==='ready'?'Verify and connect':'Verify and replace token'}</button>
  </form>}
  {problem&&<p className="lm-note" role="alert">{problem}</p>}
  {message&&<p className="lm-note" role="status">{message}</p>}
  <div className="lm-braiins-actions">
   <a className="lm-button" href="https://pool.braiins.com/settings/access" target="_blank" rel="noreferrer">Braiins Access Profiles <ArrowUpRight size={16}/></a>
   <button className="lm-button" type="button" onClick={()=>{if(field.current)field.current.value='';void load();}} disabled={busy||reading}>Reload connection status</button>
  </div>
 </section>;
}
