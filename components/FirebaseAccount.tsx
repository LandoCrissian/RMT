'use client';
import {usePublicLocale} from './PublicLocaleContext';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { createUserWithEmailAndPassword, onIdTokenChanged, reload, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword } from 'firebase/auth';
import {firebaseAuth, firebaseAuthEnvironment, syncFirebaseSession, startGoogleSignIn, completeFirebaseRedirect, reportFirebaseAuthProblem, clearFirebaseAuthProblem, subscribeFirebaseAuthFlow, getFirebaseAuthFlowStatus, getFirebaseAuthFlowServerStatus} from '@/lib/firebase-client';
import {firebaseAuthProblem, googleRestriction, type FirebaseAuthEnvironment} from '@/lib/firebase-auth-flow';
import {externalAuthLink, handlerRecovery, readAttempt} from '@/lib/auth-attempt';
import {supportsSameOriginFirebaseAuth} from '@/lib/firebase-config';

export function FirebaseSessionBridge({onChange}: {onChange: () => void}) {
  useEffect(() => {
    let active = true;
    try {
      const auth = firebaseAuth();
      const failed = (error: unknown) => {if (!active) return; reportFirebaseAuthProblem(error); onChange();};
      const stop = onIdTokenChanged(auth, user => {
        if (user) void user.getIdToken().then(token => syncFirebaseSession(token, user.uid)).then(() => {if (active) onChange();}).catch(failed);
      }, failed);
      // The result is consumed once even if React remounts the bridge. Callback
      // failures remain visible when the user opens Account, rather than being
      // silently treated as an ordinary signed-out visit.
      void completeFirebaseRedirect().then(result => {if (result && active) onChange();}).catch(() => {if (active) onChange();});
      const refresh = () => {if (auth.currentUser) void auth.currentUser.getIdToken(true).catch(failed);};
      const timer = setInterval(refresh, 50 * 60 * 1000);
      // A back/forward-cache restoration also restores the unresolved redirect
      // promise and React's busy flag. Re-enter RMT once to consume the result.
      const resume = (event:PageTransitionEvent) => {
        if (event.persisted && readAttempt()?.phase === 'redirect') window.location.reload();
      };
      window.addEventListener('pageshow',resume);
      window.addEventListener('focus', refresh);
      return () => {active = false; stop(); clearInterval(timer); window.removeEventListener('focus', refresh); window.removeEventListener('pageshow',resume);};
    } catch (error) {
      reportFirebaseAuthProblem(error);
      onChange();
    }
  // The callback reads the current app session, but the subscription is per mount.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

export default function FirebaseAccount({authenticated, emailVerified, allowAccountLinking=true, ownerAccess=false, onChange}: {authenticated: boolean; emailVerified?: boolean; allowAccountLinking?: boolean; ownerAccess?: boolean; onChange: () => void}) {
  const {t}=usePublicLocale();
  const [mode, setMode] = useState<'signin' | 'register' | 'reset'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [noticeError, setNoticeError] = useState(false);
  const [notice, setNotice] = useState('');
  const [environment, setEnvironment] = useState<FirebaseAuthEnvironment>({origin: '', userAgent: ''});
  const [copyFallback, setCopyFallback] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  const flow = useSyncExternalStore(subscribeFirebaseAuthFlow, getFirebaseAuthFlowStatus, getFirebaseAuthFlowServerStatus);
  useEffect(() => {setEnvironment(firebaseAuthEnvironment());}, []);
  const controlsBusy = busy;
  const restriction = googleRestriction(environment);
  const recovery = Boolean(flow.problem?.needsBrowser || (environment.origin && (handlerRecovery(window.location.search) || readAttempt()?.phase === 'recovery')));
  const showHelp = Boolean(recovery || restriction);
  async function copySignInLink() {
    const link = externalAuthLink();
    try {await navigator.clipboard.writeText(link); setCopyStatus('Sign-in link copied.');}
    catch {setCopyFallback(link); setCopyStatus('Select and copy this link.');}
  }
  const displayedNotice = notice || flow.problem?.message;
  async function run(operation: () => Promise<void>) {
    setBusy(true); setNoticeError(false); setNotice(''); clearFirebaseAuthProblem();
    try {await operation(); onChange();}
    catch (error) {
      setNoticeError(true);
      setNotice(firebaseAuthProblem(error).message);
    } finally {setBusy(false);}
  }
  async function connect() {
    const user = firebaseAuth().currentUser;
    if (!user) throw Object.assign(new Error('Sign in again.'), {code: 'auth/user-token-expired'});
    await syncFirebaseSession(await user.getIdToken(true), user.uid);
  }
  if(authenticated&&emailVerified&&!allowAccountLinking&&!displayedNotice)return null;
  return <section className={authenticated ? "firebase-account" : "firebase-account guest-auth"} aria-label={t("RMT sign-in")}>
    {authenticated ? <>
      {!emailVerified && <><p>{t('Verify your email to save your library, submit projects, or make claims.')}</p><button disabled={controlsBusy} className="button button-outline" onClick={() => void run(async () => {const user = firebaseAuth().currentUser; if (user) {await sendEmailVerification(user); setNotice('Verification email sent. Check your inbox and spam folder.');}})}>{t('Send verification email')}</button><button disabled={controlsBusy} className="button button-outline" onClick={() => void run(async () => {const user = firebaseAuth().currentUser; if (user) {await reload(user); await connect(); setNotice(user.emailVerified ? 'Email verified.' : 'Email is not verified yet. Open the link in your email first.');}})}>{t('I verified my email')}</button></>}
      {emailVerified && allowAccountLinking && <details><summary>{t('Bring over an existing RMT account')}</summary><p>{t('If you used RMT before Firebase, verify your original account once, then link it. Your existing library, claims and reviewer access will stay with that account.')}</p><a className="text-link" href="/signin-with-chatgpt?return_to=%2F%23account" target="_top">{t('Verify original account')}</a><button disabled={controlsBusy} className="button button-outline" onClick={() => void run(async () => {const user = firebaseAuth().currentUser; if (!user) throw new Error('Sign in first'); const response = await fetch('/api/auth/link', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({idToken: await user.getIdToken(true)})}); const data = await response.json() as {error?: string}; if (!response.ok) {setNoticeError(true); setNotice(data.error || 'Linking failed.'); return;} setNotice('Your original RMT account is linked. Your saved records and access are preserved.');})}>{t('Link verified accounts')}</button></details>}
    </> : <>
      <header className="auth-intro"><h2>{t(mode === 'register' ? 'Create your free RMT account' : mode === 'reset' ? 'Recover your password' : 'Sign in to RMT')}</h2><p>{t(ownerAccess?'Use the existing RMT owner account. An NFT wallet does not sign you in here.':'Save your library across devices and manage your projects.')}</p></header>
      <div className="auth-controls">
      {mode !== 'reset' && !showHelp && <button className="button button-outline" disabled={controlsBusy || flow.checkingRedirect || !environment.origin} onClick={() => void run(() => startGoogleSignIn())}>{t(flow.checkingRedirect ? 'Finishing sign-in…' : 'Continue with Google')}</button>}
      {showHelp && <section className="inline-notice" aria-label={t("Sign-in recovery")}>
        <h3>{t('Continue in your browser')}</h3>
        <p>{t('Use this app’s menu to open RMT in your regular browser, or copy the sign-in link and paste it there.')}</p>
        <p>{t(restriction === 'cookies' ? 'RMT needs first-party cookies to keep you signed in.' : 'You can also sign in with email and password below.')}</p>
        <button type="button" className="button button-outline" onClick={() => void copySignInLink()}>{t('Copy sign-in link')}</button>
        {copyStatus && <p role="status">{t(copyStatus)}</p>}
        {copyFallback && <input aria-label={t("Sign-in link to copy")} readOnly value={copyFallback} onFocus={event=>event.target.select()}/>}
        {!restriction && recovery && <button type="button" className="button button-outline" disabled={busy} onClick={()=>void run(()=>startGoogleSignIn(false,true))}>{t('Try Google in a new window')}</button>}
      </section>}
      <form aria-busy={controlsBusy} onSubmit={event => {event.preventDefault(); void run(async () => {
        const auth = firebaseAuth();
        if (mode === 'reset') {await sendPasswordResetEmail(auth, email); setNotice('If an account uses this email, a recovery link will arrive shortly.'); return;}
        if (firebaseAuthEnvironment().cookiesEnabled === false) throw Object.assign(new Error(),{code:'rmt/cookies'});
        const result = mode === 'register' ? await createUserWithEmailAndPassword(auth, email, password) : await signInWithEmailAndPassword(auth, email, password);
        if (mode === 'register') {await sendEmailVerification(result.user); setNotice('Account created. Check your email to verify your address.');}
        setPassword(''); await connect();
      });}}>
        <label>{t('Email')}<input type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} maxLength={254} /></label>
        {mode !== 'reset' && <label>{t('Password')}<input type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} minLength={mode === 'register' ? 8 : undefined} required value={password} onChange={event => setPassword(event.target.value)} /></label>}
        <button className="button button-lime" disabled={controlsBusy}>{t(controlsBusy ? 'Please wait…' : mode === 'register' ? 'Create free account' : mode === 'reset' ? 'Send recovery link' : 'Sign in with email')}</button>
      </form>
      <div className="firebase-modes">{!ownerAccess&&<button disabled={controlsBusy} onClick={() => {setMode(mode === 'register' ? 'signin' : 'register'); setNotice(''); clearFirebaseAuthProblem();}}>{t(mode === 'register' ? 'Already have an account? Sign in' : 'Create an account')}</button>}<button disabled={controlsBusy} onClick={() => {setMode(mode === 'reset' ? 'signin' : 'reset'); setNotice(''); clearFirebaseAuthProblem();}}>{t(mode === 'reset' ? 'Back to sign in' : 'Forgot password?')}</button></div>
      </div>{!ownerAccess&&<p className="auth-guest-note">{t('Registration and listings are free. Browse as a guest anytime.')}</p>}
    </>}
    {displayedNotice && <p role={(notice ? noticeError : flow.problem) ? "alert" : "status"} className="auth-feedback">{t(displayedNotice)}</p>}
    {!showHelp && flow.problem?.retryOnSamePage && supportsSameOriginFirebaseAuth(environment.origin) && <button type="button" disabled={controlsBusy} className="button button-outline" onClick={() => void run(() => startGoogleSignIn(true))}>{t('Continue with Google in this tab')}</button>}
    {flow.problem?.reconnect && <button type="button" disabled={controlsBusy} className="button button-outline" onClick={() => void run(connect)}>{t('Reconnect account')}</button>}
  </section>;
}
