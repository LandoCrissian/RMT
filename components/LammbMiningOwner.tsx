'use client';

import './utility-ui.css';
import {useCallback,useEffect,useRef,useState} from 'react';
import {Copy,ShieldCheck} from 'lucide-react';
import {miningOwnerPath} from '@/lib/account-navigation';
import {clearFirebaseAuthProblem,signOutRmt} from '@/lib/firebase-client';
import FirebaseAccount,{FirebaseSessionBridge} from './FirebaseAccount';
import {LammbBraiinsConnection} from './LammbBraiinsConnection';
import {PhaseThreeOwner} from './LammbPhaseThree';
import {LammbMiningNav} from './LammbMiningNav';
import type {marketPublicOverview} from '@/lib/server/lammb-market';
import './account.css';
import './lammb-vault.css';
import './lammb-market.css';

type OwnerSession={authenticated:boolean;controlRole:string|null;emailVerified:boolean;provider:string|null;suspended:boolean;email:string|null};
type Evidence=Pick<Awaited<ReturnType<typeof marketPublicOverview>>,'sevenDay'|'sample'|'stale'|'marketAvailable'>;
type Check={state:'checking'|'error'}|{state:'ready';session:OwnerSession};

export function LammbMiningOwner(){
 const [check,setCheck]=useState<Check>({state:'checking'}),[switching,setSwitching]=useState(false);
 const [message,setMessage]=useState(''),[copyValue,setCopyValue]=useState(''),[treasury,setTreasury]=useState(false);
 const [evidence,setEvidence]=useState<Evidence|null>(null);
 const active=useRef<AbortController|null>(null);
 const confirm=useCallback(async()=>{
  active.current?.abort();
  const c=new AbortController();active.current=c;
  try{
   const r=await fetch('/api/session',{cache:'no-store',credentials:'same-origin',signal:c.signal});
   if(!r.ok)throw Error();
   const session=await r.json() as OwnerSession;
   if(!c.signal.aborted)setCheck({state:'ready',session});
  }catch{if(!c.signal.aborted)setCheck({state:'error'});}
 },[]);
 useEffect(()=>{
  void confirm();
  const visible=()=>{if(!document.hidden)void confirm();};
  window.addEventListener('pageshow',visible);
  document.addEventListener('visibilitychange',visible);
  return()=>{active.current?.abort();window.removeEventListener('pageshow',visible);document.removeEventListener('visibilitychange',visible);};
 },[confirm]);
 const session=check.state==='ready'?check.session:null;
 const owner=session?.authenticated&&session.emailVerified&&!session.suspended&&session.controlRole==='owner'&&!switching;
 useEffect(()=>{
  if(!owner||!treasury)return;
  const c=new AbortController();
  void fetch('/api/lammb-market/overview',{cache:'no-store',signal:c.signal}).then(async r=>{
   if(r.ok&&!c.signal.aborted){const value=await r.json() as Evidence;if(!c.signal.aborted)setEvidence(value);}
  }).catch(()=>{if(!c.signal.aborted)setEvidence(null);});
  return()=>c.abort();
 },[owner,treasury]);
 async function switchAccount(){
  setSwitching(true);setMessage('');
  try{await signOutRmt();clearFirebaseAuthProblem();setCheck({state:'checking'});await confirm();}
  catch{setMessage('RMT could not finish signing out. Try switching accounts again.');}
  finally{setSwitching(false);}
 }
 async function copyLink(){
  const url=window.location.origin+miningOwnerPath;
  try{await navigator.clipboard.writeText(url);setMessage('Link copied. Open it in Safari or Chrome.');}
  catch{setCopyValue(url);}
 }
 return <main id="operations-content" tabIndex={-1} className="lm-shell lm-owner-page utility-adjacent">
  <FirebaseSessionBridge onChange={()=>void confirm()}/>
  <LammbMiningNav owner/>
  <header className="lm-owner-header"><div className="lm-kicker"><ShieldCheck size={16}/> LAMMB VAULT</div><h1>Owner access</h1><p>Connect Braiins for read-only pool telemetry.</p></header>
  {owner?<>
   <LammbBraiinsConnection/>
   <details className="lm-disclosure" onToggle={e=>{if(e.currentTarget.open)setTreasury(true);}}><summary>Treasury &amp; pilot records</summary>
    {treasury&&<PhaseThreeOwner week={evidence?.sevenDay} sample={evidence?.sample} stale={!evidence?.marketAvailable||evidence.stale}/>}
   </details>
   <div className="lm-owner-session"><span>Signed in as {session.email??'RMT owner'}</span><button className="lm-button" type="button" onClick={()=>void switchAccount()}>Switch account</button></div>
  </>:<div className="lm-owner-login">
   {switching||check.state==='checking'?<p role="status">{switching?'Switching accounts…':'Checking your RMT session…'}</p>:check.state==='error'?<>
    <h2>Couldn’t check your session</h2><p>Try again to reconnect to RMT.</p><button className="lm-button lm-primary" type="button" onClick={()=>{setCheck({state:'checking'});void confirm();}}>Check again</button>
   </>:session?.authenticated?<>
    <h2>{session.suspended?'This account is suspended':!session.emailVerified?'Verify your email':'Switch to the owner account'}</h2>
    <p>{session.email?'You’re signed in as '+session.email+'.':'This RMT session does not have owner access.'} {!session.emailVerified&&session.provider==='firebase'&&!session.suspended?'Verify your email, then check again.':'Use the account you use to manage RMT.'}</p>
    {!session.emailVerified&&session.provider==='firebase'&&!session.suspended&&<FirebaseAccount authenticated emailVerified={false} allowAccountLinking={false} ownerAccess onChange={()=>void confirm()}/>}
    <button className="lm-button lm-primary" type="button" onClick={()=>void switchAccount()}>Switch account</button>
   </>:<FirebaseAccount authenticated={false} allowAccountLinking={false} ownerAccess onChange={()=>void confirm()}/>}
   <details className="lm-owner-help"><summary>Can’t sign in on your phone?</summary><p>If you opened this inside ChatGPT or another app, open the link in Safari or Chrome and use the same account and browser that you use for RMT.</p>
    <button className="lm-button" type="button" onClick={()=>void copyLink()}><Copy size={15}/> Copy this sign-in link</button>
    {copyValue&&<input className="lm-copy-link" aria-label="Owner sign-in link to copy" readOnly value={copyValue} onFocus={e=>e.target.select()}/>}
   </details>
  </div>}
  {message&&<p className="lm-note" role="status">{message}</p>}
 </main>;
}
