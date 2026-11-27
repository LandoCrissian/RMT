"use client";
import WalletClaimProof, {type WalletContract} from "./WalletClaimProof";
import ProjectLinkInput from "./ProjectLinkInput";
import {usePublicLocale} from "./PublicLocaleContext";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, CheckCircle2, Clock3, Copy, Globe2, KeyRound, LoaderCircle, MessageCircle, RefreshCw, ShieldCheck } from "lucide-react";
import type { Project } from "@/lib/catalog";
import { signInHref } from "@/lib/account-navigation";
import {projectCopy,translatedProjectCopy} from "@/lib/spanish-project-copy";
import { claimStatusLabel, formattedDate, readApiResponse, safeHttpsLink, type ClaimMethod, type ClaimOption, type ProjectClaim, type StudioProps } from "./studio-shared";
import "./studio.css";
import "./wallet-claims.css";

export type ClaimProjectProps = StudioProps & {
  project: Project;
  onClose?: () => void;
  onComplete?: () => void;
};

type ClaimOptionsResponse = { projectId: string; projectName: string; claimed: boolean; walletContract?: WalletContract | null; eligibilityReason?: string; methods: ClaimOption[] };
const methodNames: Record<ClaimMethod, string> = { website: "Official website", x: "Project X account", opensea: "OpenSea collection" };
const methodDescriptions: Record<ClaimMethod, string> = {
  website: "Place your unique code on a public page you control.",
  x: "Post the code from the project’s official account.",
  opensea: "Add the code to the collection description you manage.",
};

function claimExpired(claim: ProjectClaim | null) {
  return !!claim && ["draft", "pending"].includes(claim.status) && claim.expiresAt <= Date.now();
}

export function ClaimProject({ project, session, onToast, onClose, onComplete }: ClaimProjectProps) {
  const {t,language,path:localized}=usePublicLocale();
  const loadSequence = useRef(0);
  const [path,setPath]=useState<"wallet"|"manual"|null>(null);
  const [options, setOptions] = useState<ClaimOptionsResponse | null>(null);
  const [claim, setClaim] = useState<ProjectClaim | null>(null);
  const [method, setMethod] = useState<ClaimMethod | "">("");
  const [proofUrl, setProofUrl] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");

  const load = useCallback(async () => {
    if (!session.authenticated) return;
    const requestId = ++loadSequence.current;
    setLoading(true);
    setLoadError("");
    try {
      const [optionData, claimData] = await Promise.all([
        fetch(`/api/claim-options?projectId=${encodeURIComponent(project.id)}`, { cache: "no-store" }).then(readApiResponse),
        fetch("/api/claims", { cache: "no-store" }).then(readApiResponse),
      ]);
      if (requestId !== loadSequence.current) return;
      const nextOptions = optionData as unknown as ClaimOptionsResponse;
      const existing = (Array.isArray(claimData.claims) ? claimData.claims as ProjectClaim[] : []).filter(item => item.projectId === project.id).sort((a, b) => b.createdAt - a.createdAt)[0] ?? null;
      setOptions(nextOptions);
      setClaim(existing);
      setMethod(existing?.method ?? nextOptions.methods[0]?.method ?? "");
      setProofUrl(existing?.proofUrl ?? "");
      setNote(existing?.note ?? "");
    } catch (cause) { if (requestId === loadSequence.current) setLoadError(cause instanceof Error ? cause.message : "This project’s claim options could not be loaded."); }
    finally { if (requestId === loadSequence.current) setLoading(false); }
  }, [session.authenticated, session.userId, project.id]);

  useEffect(() => { setClaim(null); setOptions(null); setPath(null); setError(""); void load(); return () => { loadSequence.current += 1; }; }, [load]);

  async function createClaim() {
    if (!method || busy) return;
    setBusy(true);
    setError("");
    try {
      const data = await readApiResponse(await fetch("/api/claims", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectId: project.id, method }) }));
      const next = data.claim as ProjectClaim | undefined;
      if (!next?.id || !next.verificationCode) throw new Error("We couldn’t confirm your proof code. Refresh this page before trying again.");
      setClaim(next);
      setProofUrl(next.proofUrl ?? "");
      setNote(next.note ?? "");
      onToast(t("Your proof code is ready."));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "A proof code could not be created."); }
    finally { setBusy(false); }
  }

  async function submitProof(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!claim || busy) return;
    setBusy(true);
    setError("");
    try {
      const data = await readApiResponse(await fetch(`/api/claims/${encodeURIComponent(claim.id)}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ proofUrl, note, expectedRevision: claim.revision }) }));
      const next = data.claim as ProjectClaim | undefined;
      if (!next?.id) throw new Error("We couldn’t confirm your proof submission. Refresh to check its status.");
      setClaim(next);
      onToast(t("Ownership proof submitted for review."));
      onComplete?.();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Your proof could not be submitted."); }
    finally { setBusy(false); }
  }

  async function copyProof() {
    if (!claim) return;
    try { await navigator.clipboard.writeText(`RMT ownership verification for ${project.name}: ${claim.verificationCode}`); onToast("Verification text copied."); }
    catch { onToast("You can select the verification text and copy it manually."); }
  }

  const expired = claimExpired(claim);
  const currentStatus = expired ? "expired" : claim?.status;
  const editable = claim?.status === "draft" && !expired;
  const mayStart = !claim || ["expired", "rejected", "revoked"].includes(currentStatus ?? "");
  const selectedOption = options?.methods.find(item => item.method === (editable ? claim?.method : method));
  const alreadyManaged = options?.claimed && claim?.status !== "approved";

  return <section className="st-page st-claim-page" aria-labelledby="claim-title">
    {onClose && <button type="button" className="st-text-button st-back-link" onClick={onClose}><ArrowLeft size={14} />{t('Back to project')}</button>}
    <header className="st-heading"><p className="st-eyebrow"><span /> {t('PROJECT OWNERSHIP')}</p><h1 id="claim-title">{t('Claim your project')}</h1><p>{t('Show that you represent {project}. RMT reviews ownership before granting access to manage its page.').replace('{project}',project.name)}</p></header>
    <div className="st-claim-layout">
      <div className="st-main">
        <div className="st-panel st-claim-project"><span className="st-project-initial">{project.initials}</span><div><span className="st-kicker">{t('CLAIMING')}</span><h2>{project.name}</h2><p lang={language==='es'&&!translatedProjectCopy(project,'tagline')?'en':undefined}>{projectCopy(project,'tagline',language)}</p></div><KeyRound size={20} /></div>
        {!session.authenticated ? <div className="st-panel st-signin"><div className="st-symbol"><KeyRound size={24} /></div><h2>{t('Sign in to start your claim')}</h2><p>{t('Use Google or email. You’ll return to this project to choose an official channel or, if eligible, sign a message with your management wallet.')}</p><a className="st-button st-primary" href={signInHref(localized("/#claim/" + encodeURIComponent(project.id)))} target="_top">{t('Sign in to claim')} <ArrowRight size={16} /></a></div> : loading ? <div className="st-panel st-review-empty" role="status"><LoaderCircle size={24} className="st-spin" aria-hidden="true"/><p>{t("Checking official channels and your claim…")}</p></div> : loadError ? <div className="st-panel st-form"><p className="st-error" role="alert">{t(loadError)}</p><button className="st-button st-secondary" type="button" onClick={() => void load()}><RefreshCw size={15} /> {t("Try again")}</button></div> : currentStatus === "approved" ? <div className="st-panel st-received"><div className="st-symbol"><CheckCircle2 size={27} /></div><span className="st-status st-status-approved">{t("Ownership confirmed")}</span><h2>{t("You’re the confirmed manager.")}</h2><p>{t('You can propose changes to {project} from My projects in Builder Studio. Changes go through review before replacing its public details.').replace('{project}',project.name)}</p>{claim?.reviewNote && <div className="st-information">{claim.reviewNote}</div>}<a className="st-button st-primary" href={localized('/?studio=projects#studio')}>{t('Open Builder Studio')} <ArrowRight size={16} /></a></div> : currentStatus === "pending" ? <div className="st-panel st-received" aria-live="polite"><div className="st-symbol"><Clock3 size={27} /></div><span className="st-status st-status-pending">{t("Ownership review")}</span><h2>{t("Your proof is in review.")}</h2><p>{t(claim?.proofMethod==="wallet"?"Your signed evidence is with the RMT team. An administrator will check current contract authority before deciding.":"Keep the code visible on the official channel while the RMT team checks it.")}</p>{safeHttpsLink(claim?.proofUrl) && <a className="st-proof-link" href={claim!.proofUrl} target="_blank" rel="noopener noreferrer">{t("View your submitted proof")} <ArrowUpRight size={14} /></a>}<p className="st-hint">{t('Claim expires {date}.').replace('{date}',formattedDate(claim!.expiresAt,language))}</p><button type="button" className="st-button st-secondary" onClick={() => void load()}><RefreshCw size={15} /> {t("Check status")}</button></div> : alreadyManaged ? <div className="st-panel st-received"><div className="st-symbol"><ShieldCheck size={26} /></div><h2>{t("This project has a manager.")}</h2><p>{t("RMT has already confirmed a manager for this listing. If that is your account, you’ll find the project in Developer Studio.")}</p><a className="st-button st-secondary" href={localized('/?studio=projects#studio')}>{t('Open Builder Studio')} <ArrowRight size={16} /></a></div> : <>
          {claim && mayStart && <div className="st-information"><strong>{t(claimStatusLabel(currentStatus ?? claim.status))}</strong><p>{t(currentStatus === "expired" ? "This proof code has expired. Create a fresh code below when you’re ready." : claim.reviewNote || "You can start a fresh claim using an official channel you control.")}</p></div>}
          {(mayStart||editable)&&<section className="st-panel st-form"><h2>{t("How would you like to verify?")}</h2>
            <div className="st-method-grid wc-methods"><button type="button" disabled={busy||!options?.walletContract} aria-pressed={path==="wallet"} className="st-method-option" onClick={()=>setPath("wallet")}><KeyRound size={19}/><span><strong>{t("Verify with wallet")}</strong><small>{t(options?.walletContract?"Sign a free message to demonstrate contract authority.":options?.eligibilityReason || "A supported management contract has not been verified for this listing.")}</small></span></button>
            <button type="button" disabled={busy} aria-pressed={path==="manual"||(editable&&!path)} className="st-method-option" onClick={()=>{setPath("manual");if(path==="wallet")void load();}}><Globe2 size={19}/><span><strong>{t("Submit manual ownership evidence")}</strong><small>{t("Publish a proof code through an official project channel.")}</small></span></button></div></section>}
          {path==="wallet"&&options?.walletContract&&session.userId&&(mayStart||editable)&&<WalletClaimProof key={project.id+session.userId} account={session.userId} projectId={project.id} contract={options.walletContract} onManual={()=>{setPath("manual");void load();}} onSubmitted={()=>{onToast(t("Wallet evidence submitted for administrator review."));void load();onComplete?.();}}/>}
          {mayStart && path==="manual" && <section className="st-panel st-form"><div className="st-section-heading"><div><span className="st-step">01</span><h2>{t("Choose an official channel")}</h2></div></div><p className="st-panel-intro">{t("These links are already associated with the project. Choose one you can update.")}</p>{options?.methods.length ? <><div className="st-method-grid">{options.methods.map(option => { const Icon = option.method === "website" ? Globe2 : option.method === "x" ? MessageCircle : ShieldCheck; return <label key={option.method} className={`st-method-option ${method === option.method ? "selected" : ""}`}><input type="radio" name="claim-method" value={option.method} checked={method === option.method} onChange={() => setMethod(option.method)} /><Icon size={19} /><span><strong>{t(methodNames[option.method])}</strong><small>{t(methodDescriptions[option.method])}</small><span>{option.channelUrl}</span></span><Check size={15} className="st-method-check" /></label>; })}</div>{selectedOption && <p className="st-hint">{t(selectedOption.instructions)}</p>}{error && <p className="st-error" role="alert">{t(error)}</p>}<button type="button" className="st-button st-primary" disabled={busy || !method} onClick={() => void createClaim()}>{busy ? <LoaderCircle size={16} className="st-spin" /> : <KeyRound size={16} />} {t("Create my proof code")}</button></> : <div className="st-empty-inline"><Globe2 size={19} /><p>{t("No claimable official channel is recorded for this listing yet. Its official links need to be reviewed before an ownership claim can begin.")}</p></div>}</section>}
          {editable && claim && path!=="wallet" && <form className="st-panel st-form" onSubmit={submitProof}><div className="st-section-heading"><div><span className="st-step">02</span><h2>{t("Publish your unique code")}</h2></div><span>{t('Expires {date}').replace('{date}',formattedDate(claim.expiresAt,language))}</span></div><p className="st-panel-intro">{t(selectedOption?.instructions || methodDescriptions[claim.method])}</p><a className="st-proof-link" href={claim.officialChannelUrl} target="_blank" rel="noopener noreferrer">{t(methodNames[claim.method])} <ArrowUpRight size={14} /></a><div className="st-code-panel"><span>{t("Copy this complete verification text")}</span><div><code lang="en">RMT ownership verification for {project.name}: {claim.verificationCode}</code><button type="button" className="st-icon-button" aria-label={t('Copy ownership verification text')} onClick={() => void copyProof()}><Copy size={16} /></button></div><p>{t("Publish it from the official channel above and keep it visible until the review is complete.")}</p></div><div className="st-section-heading st-section-divider"><div><span className="st-step">03</span><h2>{t("Show us where to check")}</h2></div></div><label className="st-field">{t("Public link to your proof")}<ProjectLinkInput label={t("Proof link")} value={proofUrl} onChange={event => setProofUrl(event.target.value)} placeholder={claim.method === "x" ? "https://x.com/yourproject/status/…" : claim.method === "opensea" ? claim.officialChannelUrl : "https://yourproject.com/rmt"} maxLength={2048} required /><span className="st-hint">{t(claim.method === "x" ? "Use the direct link to the post containing your code." : claim.method === "opensea" ? "Use the official collection page after adding the code to its description." : "Use a public page on the official website above. We must be able to see the code without signing in.")}</span></label>{error && <p className="st-error" role="alert">{t(error)}</p>}<label className="st-field">{t("Anything else we should know?")} <span className="st-optional">{t("Optional · visible to the review team")}</span><textarea value={note} onChange={event => setNote(event.target.value)} maxLength={1000} rows={3} placeholder={t('Where to find the code, or a short note about your role.')} /></label><div className="st-submit-row"><p><ShieldCheck size={17} /><span>{t("A reviewer checks the official channel.")}<br /><strong>{t("Nothing changes until it’s approved.")}</strong></span></p><button type="submit" className="st-button st-primary" disabled={busy}>{busy ? <LoaderCircle size={16} className="st-spin" /> : <ArrowRight size={16} />} {t("Submit ownership proof")}</button></div></form>}
        </>}
      </div>
      <aside className="st-aside"><section className="st-panel st-guide"><span className="st-kicker">{t('PROJECT OWNERSHIP')}</span><h2>{t('What happens next')}</h2><ol><li><span>1</span><div><h3>{t("Choose your evidence")}</h3><p>{t("Use a supported contract or an official project channel.")}</p></div></li><li><span>2</span><div><h3>{t("Submit your proof")}</h3><p>{t("Sign a message with your management wallet or publish a code for the review team.")}</p></div></li><li><span>3</span><div><h3>{t("Get your workspace")}</h3><p>{t("After approval, propose updates to your description, apps and official links.")}</p></div></li></ol><div className="st-guide-note"><ShieldCheck size={17} /><p>{t("Holding an NFT doesn’t prove you run its project. RMT checks the project’s management authority or an official channel.")}</p></div></section></aside>
    </div>
  </section>;
}

export function MyClaims({ session, onToast }: StudioProps) {
  const {t,path,language}=usePublicLocale();
  const [claims, setClaims] = useState<ProjectClaim[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    if (!session.authenticated) return;
    setLoading(true); setError("");
    try {
      const data = await readApiResponse(await fetch("/api/claims", { cache: "no-store" }));
      setClaims(Array.isArray(data.claims) ? data.claims as ProjectClaim[] : []);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Your ownership claims could not be loaded."); }
    finally { setLoading(false); }
  }, [session.authenticated]);
  useEffect(() => { void load(); }, [load]);
  if (!session.authenticated) return <div className="st-panel st-signin"><div className="st-symbol"><KeyRound size={25} aria-hidden="true"/></div><h2>{t("Your projects, in your hands.")}</h2><p>{t("Sign in to claim an existing project and keep track of your ownership review.")}</p><a className="st-button st-primary" href={signInHref(path("/?studio=claims#studio"))} target="_top">{t("Sign in")} <ArrowRight size={16} /></a></div>;
  return <section className="st-panel st-form" aria-labelledby="my-claims-title">
    <div className="st-section-heading"><h2 id="my-claims-title">{t("Your ownership claims")}</h2><button type="button" className="st-text-button" disabled={loading} onClick={() => void load()}>{t(loading?"Refreshing…":"Refresh")}</button></div>
    {error ? <p className="st-error" role="alert">{t(error)}</p> : loading && !claims.length ? <p className="st-muted" role="status">{t("Loading your claims…")}</p> : !claims.length ?
    <div className="st-review-empty"><div className="st-symbol"><KeyRound size={25} aria-hidden="true"/></div><h3>{t("Already on RMT?")}</h3><p>{t("Find your project in Discover, open its page, and choose “Claim project.” You can submit official-channel evidence or use a wallet for supported contracts.")}</p><a className="st-button st-secondary" href={path("/#discover")}>{t("Find my project")} <ArrowRight size={16} /></a></div> :
    <div className="st-claim-list">{claims.map(item => { const status = claimExpired(item) ? "expired" : item.status; return <article className="st-claim-row" key={item.id}>
      <div><span className="st-kicker">{t(item.proofMethod==="wallet"?"Wallet verification":methodNames[item.method])}</span><h3>{item.projectName}</h3><p>{t("Started")} {formattedDate(item.createdAt,language)}</p>{item.reviewNote && <p className="st-feedback">{item.reviewNote}</p>}</div>
      <div className="st-claim-row-actions"><span className={`st-status st-status-${status}`}>{t(claimStatusLabel(status))}</span><a className="st-text-button" href={path('/#claim/'+encodeURIComponent(item.projectId))}>{t(status === "draft" ? "Continue proof" : "View claim")} <ArrowRight size={14} /></a></div>
    </article>; })}</div>}
    </section>;
}

export default ClaimProject;
