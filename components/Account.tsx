'use client';

import {usePublicLocale} from './PublicLocaleContext';
import { useEffect, useState } from 'react';
import { ArrowRight, ChevronRight, Cloud, Copy, Database, Globe2, LoaderCircle, LogOut, RefreshCw, ShieldCheck, Smartphone, UserRound } from 'lucide-react';
import { signInHref, type AccountContinuation } from '@/lib/account-navigation';
import {authContinuation, clearAttempt, handlerRecovery, readAttempt} from '@/lib/auth-attempt';
import {clearFirebaseAuthProblem, signOutRmt} from '@/lib/firebase-client';
import type { StudioSession } from './studio-shared';
import type { ProjectLibrary, SessionStatus } from './use-project-library';
import './account.css';
import './workspace-polish.css';
import './community-profiles.css';
import PublicLanguageLink from './PublicLanguageLink';
import FirebaseAccount from './FirebaseAccount';

export { signInHref };

export function LibrarySyncStatus({ library }: { library: ProjectLibrary }) {
  const {t}=usePublicLocale();
  const Icon = library.status === 'loading' || library.busy ? LoaderCircle : library.isCloud ? Cloud : Smartphone;
  const label = library.status === 'loading' ? 'Opening your library' : library.busy ? 'Saving to your account' : library.status === 'error' ? 'Connection needs attention' : library.isCloud ? 'Saved to your account' : library.storageAvailable ? 'Saved on this device' : 'Available for this visit';
  return <span className={'library-sync ' + (library.status === 'error' ? 'sync-error' : '')} role="status"><Icon size={14} className={library.status === 'loading' || library.busy ? 'rmt-spin' : ''} />{t(label)}</span>;
}

type Props = {
  session: StudioSession; sessionStatus: SessionStatus; library: ProjectLibrary;
  onRetrySession: () => void; onToast: (message: string) => void;
  onReview: () => void; onProfile: () => void; onControl:()=>void;
};

export default function Account({ session, sessionStatus, library, onRetrySession, onToast, onReview, onProfile, onControl }: Props) {
  const {t,language,path}=usePublicLocale();
  const [continuation, setContinuation] = useState<AccountContinuation | null>(null);
  const [signingOut,setSigningOut]=useState(false);
  const [signOutError,setSignOutError]=useState('');
  useEffect(() => {
    const update = () => {
      const search = window.location.search;
      const target = authContinuation(search);
      if (sessionStatus === 'ready' && session.authenticated && session.provider === 'firebase' && (handlerRecovery(search) || readAttempt()?.phase === 'recovery')) {
        window.history.replaceState(window.history.state,'',signInHref(target?.href));
        clearAttempt(); clearFirebaseAuthProblem();
      } else if (handlerRecovery(search) && target && !new URLSearchParams(search).has('continue')) {
        window.history.replaceState(window.history.state,'','/?authRecovery=handler&continue='+encodeURIComponent(target.href)+'#account');
      }
      setContinuation(target);
    };
    update();
    window.addEventListener('popstate', update); window.addEventListener('hashchange', update);
    return () => { window.removeEventListener('popstate', update); window.removeEventListener('hashchange', update); };
  }, [session.authenticated,session.provider,sessionStatus]);
  const initials = (session.displayName || 'RMT').split(/\s+/).map(part => part[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();
  const signInMethod=session.signInMethod==='google'?'Google':session.signInMethod==='email'?'email and password':session.signInMethod==='chatgpt'||session.provider==='legacy'?'ChatGPT':'Firebase';
  async function endSession(){
    setSigningOut(true);setSignOutError('');
    try{await signOutRmt();location.assign(path('/#account'));location.reload();}
    catch{setSignOutError('We could not finish signing out. Try again before switching accounts.');setSigningOut(false);onRetrySession();}
  }
  async function copyReference() {
    if (!session.userId) return;
    try { await navigator.clipboard.writeText(session.userId); onToast(t('Your RMT account reference was copied.')); }
    catch { onToast(t('Copy the account reference shown on this page.')); }
  }
  const role=session.controlRole==='owner'?'RMT owner':session.controlRole==='admin'?'RMT administrator':session.isAdmin?'RMT moderator':'RMT member';
  return <div className="account-page account-settings">
    <h1 className="workspace-title">{t("Account")}</h1>
    {session.authenticated && <section className="account-person" aria-label={t('Current sign-in')}>
      <span className="account-avatar" aria-hidden="true">{initials}</span>
      <div><h2>{session.displayName || t('RMT member')}</h2>
        {session.email&&<p className="account-email">{session.email}</p>}
        <p>{t(role)} · {t(signInMethod)}</p>
      </div>
    </section>}
    {sessionStatus==='loading'&&<p className="account-state" role="status"><LoaderCircle className="rmt-spin" size={16}/> {t('Checking your account…')}</p>}
    {sessionStatus==='error'&&<div className="inline-notice" role="alert"><p>{t('Your account connection could not be checked. Your saved information has not been changed.')}</p><button className="button button-outline" onClick={onRetrySession}><RefreshCw size={16}/> {t('Check again')}</button></div>}
    {continuation&&<section className="library-import" aria-label={t('Continue where you left off')}>
      <div><h2>{t('Continue where you left off')}</h2><p>{sessionStatus==='ready'&&session.authenticated?t(session.emailVerified?'Your account is ready.':'Verify your email below to continue with this account.'):t(continuation.context)}</p></div>
      {sessionStatus==='ready'&&session.authenticated&&session.emailVerified&&<a className="button button-lime" href={continuation.href}>{t(continuation.label)} <ArrowRight size={16}/></a>}
    </section>}
    {sessionStatus==='ready'&&<FirebaseAccount authenticated={session.authenticated&&session.provider==='firebase'} emailVerified={session.emailVerified} allowAccountLinking={session.controlRole!=='owner'} onChange={onRetrySession}/>}
    <div className="account-group">
      {session.authenticated&&<button type="button" className="account-setting" onClick={onProfile}><UserRound size={18}/><span>{t('My profile')}</span><ChevronRight size={16}/></button>}
      <div className="account-setting account-setting-static"><Globe2 size={18}/><span>{t('Language')}</span><PublicLanguageLink to={language==='es'?'en':'es'} currentPath={path('/#account')}/></div>
      <details className="account-data">
        <summary className="account-setting"><Database size={18}/><span>{t('Saved data and privacy')}</span><ChevronRight size={16}/></summary>
        <div className="account-data-content">
          <LibrarySyncStatus library={library}/>
          <p>{t('Signed-in libraries, submissions, and claims are saved to your RMT account. Guest saves stay in this browser and can be lost if you clear its data.')}</p>
          <p>{t('Your profile is private until you publish it. Your email and library stay private. External projects manage their own accounts and progress.')}</p>
          {!!session.userId&&<div className="account-data-reference"><strong>{t('Account reference')}</strong><code>{session.userId}</code><button type="button" className="text-link" onClick={copyReference}><Copy size={14}/> {t('Copy reference')}</button></div>}
        </div>
      </details>
    </div>
    {session.isAdmin&&<section className="account-admin"><h2>{t('Administration')}</h2><div className="account-group">
      <button type="button" className="account-setting" onClick={onControl}><ShieldCheck size={18}/><span>{t('Control Center')}</span><ChevronRight size={16}/></button>
      <button type="button" className="account-setting" onClick={onReview}><ShieldCheck size={18}/><span>{t('Review queue')}</span><ChevronRight size={16}/></button>
    </div></section>}
    {session.authenticated&&<button type="button" className="account-end-session" disabled={signingOut} onClick={()=>void endSession()}><LogOut size={17}/> {t(signingOut?'Signing out…':'Sign out')}</button>}
    {signOutError&&<p className="inline-notice" role="alert">{t(signOutError)}</p>}
  </div>;
}
