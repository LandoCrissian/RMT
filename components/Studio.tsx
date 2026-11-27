"use client";
import {usePublicLocale} from './PublicLocaleContext';
import CategoryFields from './CategoryFields';
import {defaultCategories,legacyCategory,legacyPrimary} from '@/lib/taxonomy';
import ProjectLinkInput from "./ProjectLinkInput";
import {applicationIssue,applicationFieldSteps,type ApplicationStep} from "@/lib/studio-application";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { signInHref, studioSectionFromSearch } from "@/lib/account-navigation";
import {forgetSubmissionDraft, restoreSubmissionDraft, saveSubmissionDraft, type SubmissionForm} from "@/lib/submission-draft";
import { ArrowLeft, ArrowRight, CheckCircle2, Clock3, Copy, ExternalLink, LoaderCircle, Plus, ShieldCheck, FolderKanban, KeyRound, ImageOff } from "lucide-react";
import "./studio.css";
import "./workspace-polish.css";
import "./studio-owner-polish.css";
import "./studio-v7.css";

import ManageProjects from "./ManageProjects";
import { MyClaims } from "./ClaimProject";
import { FormFieldError, formattedDate, readApiResponse, statusLabel, stageLabel, type StudioProps, type Submission } from "./studio-shared";
export { formattedDate, readApiResponse, statusLabel } from "./studio-shared";
export type { StudioProps, StudioSession, Submission } from "./studio-shared";

const applicationSteps = ["Project details", "Links and ownership", "Review and submit"] as const;
const emptyForm: SubmissionForm = { name: "", summary: "", category: "Games", stage: "building", website: "", launchUrl: "", xProfile: "", contactEmail: "", ownershipEvidence: "", companyFax: "" };

export default function Studio({ session, onToast }: StudioProps) {
  const {t,path,language}=usePublicLocale();
  const [section, setSection] = useState<"add" | "projects" | "claims">("add");
  useEffect(() => {
    const sync=()=>{const search=window.location.search;setSection(!new URLSearchParams(search).has('studio')&&session.authenticated?'projects':studioSectionFromSearch(search));};
    sync();window.addEventListener('popstate',sync);
    return ()=>window.removeEventListener('popstate',sync);
  }, [session.authenticated]);
  function choose(next:"add"|"projects"|"claims"){
    setSection(next);
    window.history.replaceState(window.history.state,'',path('/?studio='+next+'#studio'));
  }
  const [choices,setChoices]=useState(defaultCategories);
  useEffect(()=>{const c=new AbortController();fetch('/api/catalog',{signal:c.signal}).then(r=>r.json() as Promise<{categories?:import('@/lib/taxonomy').TaxonomyCategory[]}>).then(data=>{if(Array.isArray(data.categories))setChoices(data.categories);}).catch(()=>{});return()=>c.abort();},[]);
  const historyRef=useRef<HTMLDetailsElement>(null);
  const [draftState,setDraftState]=useState<'tab'|'memory'|'restored'|null>(null);
  const [step,setStep]=useState<ApplicationStep>(0);
  const headingRef=useRef<HTMLHeadingElement>(null);
  const pendingFocus=useRef<string|null>(null);
  function moveTo(next:ApplicationStep,field='heading'){
    pendingFocus.current=field;
    if(next===step){requestAnimationFrame(focusStep);return;}
    setStep(next);
  }
  function focusStep(){
    const field=pendingFocus.current;
    pendingFocus.current=null;
    if(!field)return;
    const input=field==='heading'?headingRef.current:document.getElementById('st-application')?.querySelector<HTMLElement>('[name="'+CSS.escape(field)+'"]');
    (input??headingRef.current)?.focus();
  }
  useEffect(focusStep,[step]);
  const [form, setForm] = useState<SubmissionForm>(emptyForm);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fieldError, setFieldError] = useState<FormFieldError | null>(null);
  const [listError, setListError] = useState("");
  const [received, setReceived] = useState<Submission | null>(null);
  const [editing, setEditing] = useState<Pick<Submission,'id'|'revision'|'reviewNote'|'reviewerNote'> | null>(null);
  const [needsSignIn, setNeedsSignIn] = useState(false);
  useEffect(() => {
    if (!session.authenticated || !session.userId) return;
    const saved = restoreSubmissionDraft(session.userId);
    const savedStep=saved?.step??0;
    const safeStep=saved&&savedStep!==0?(applicationIssue(saved.form,savedStep===1?0:1)?.step??savedStep):0;
    setForm(saved?.form??emptyForm); setEditing(saved?.edit??null); setReceived(null); setStep(safeStep); setDraftState(saved?'restored':null); setFieldError(null); setError("");
  }, [session.authenticated,session.userId]);

  const loadSubmissions = useCallback(async () => {
    if (!session.authenticated || section!=='add') return;
    setLoading(true);
    setListError("");
    try {
      const data = await readApiResponse(await fetch("/api/submissions", { cache: "no-store" }));
      setSubmissions(Array.isArray(data.submissions) ? data.submissions as Submission[] : []);
    } catch (cause) { setListError(cause instanceof Error ? cause.message : "Your applications could not be loaded."); }
    finally { setLoading(false); }
  }, [session.authenticated,section]);

  useEffect(() => { void loadSubmissions(); }, [loadSubmissions]);

  function persist(next:SubmissionForm,edit:typeof editing,nextStep:ApplicationStep){
    if(session.authenticated&&session.userId)setDraftState(saveSubmissionDraft(session.userId,next,edit,nextStep));
  }
  function navigateStep(next:ApplicationStep,field='heading'){
    persist(form,editing,next);
    moveTo(next,field);
  }
  const change = (key: keyof SubmissionForm, value: string) => {
    if (fieldError?.field === key) setFieldError(null);
    const next = {...form,[key]:value};
    setForm(next);
    persist(next,editing,step);
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setFieldError(null);
    const issue=applicationIssue(form,step);
    if(issue){
      setFieldError(new FormFieldError(issue.field,issue.message));
      navigateStep(issue.step,issue.field);
      return;
    }
    if(step<2){navigateStep(step===0?1:2);return;}
    setBusy(true);
    try {
      const response = await fetch(editing ? `/api/submissions/${encodeURIComponent(editing.id)}` : "/api/submissions", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json", "X-RMT-Account":session.userId ?? '' },
        body: JSON.stringify(editing ? { ...form, expectedRevision: editing.revision } : form),
      });
      setNeedsSignIn(response.status === 401);
      const data = await readApiResponse(response);
      const submission = data.submission as Submission | undefined;
      if (!submission?.id) throw new Error("We couldn’t confirm your application. Please check your applications before trying again.");
      setReceived(submission);
      forgetSubmissionDraft();
      setDraftState(null);
      setForm(emptyForm);
      setEditing(null);
      setStep(0);
      onToast("Application received. Your project is in review.");
      await loadSubmissions();
    } catch (cause) {
      if (cause instanceof FormFieldError) {
        setFieldError(cause);
        navigateStep(applicationFieldSteps[cause.field]??2,cause.field);
      } else setError(cause instanceof Error ? cause.message : "Your application could not be submitted.");
    }
    finally { setBusy(false); }
  }

  function startEdit(submission: Submission) {
    setReceived(null);
    setError("");
    setEditing(submission);
    const next:SubmissionForm={ name: submission.name, summary: submission.summary, category: submission.category, categoryIds:submission.categoryIds?.length?submission.categoryIds:undefined, stage: submission.stage ?? "building", website: submission.website, launchUrl: submission.launchUrl, xProfile: submission.xProfile, contactEmail: submission.contactEmail ?? "", ownershipEvidence: submission.ownershipEvidence, companyFax: "" };
    setForm(next);persist(next,submission,0);
    setFieldError(null);
    moveTo(0);
  }

  async function copyCode(code: string) {
    try { await navigator.clipboard.writeText(code); onToast("Verification code copied."); }
    catch { onToast("Copy isn’t available here. You can select the code and copy it."); }
  }

  const fieldMessage=(name:string)=>fieldError?.field===name?<span id="submission-field-error" className="st-error" role="alert">{t(fieldError.message)}</span>:null;
  const fieldProps=(name:string)=>({'aria-invalid':fieldError?.field===name||undefined,'aria-describedby':fieldError?.field===name?'submission-field-error':undefined});
  const categories=(form.categoryIds?.length?form.categoryIds:[legacyPrimary[form.category]]).map(id=>t(choices.find(c=>c.id===id)?.name??id)).join(', ');
  const editingRecord=editing&&submissions.find(item=>item.id===editing.id&&item.revision===editing.revision);
  const needsChanges=submissions.filter(item=>item.status==='needs_changes'||item.status==='changes_requested');
  return (
    <section className="st-page st-compact-studio" aria-labelledby="studio-title">
      <header className="st-heading">
        <h1 id="studio-title" className="workspace-title">{t("Builder Studio")}</h1>
        <p className="st-workspace-intro">{t("Submit a listing, track a claim, or manage a project you represent.")}</p>
      </header>

      <nav className="workspace-tabs st-main-tabs" aria-label={t("Builder Studio sections")}>
        <button type="button" className={section === "add" ? "active" : ""} aria-pressed={section === "add"} onClick={() => choose("add")}><Plus size={15} /> {t("Add a project")}</button>
        <button type="button" className={section === "projects" ? "active" : ""} aria-pressed={section === "projects"} onClick={() => choose("projects")}><FolderKanban size={15} /> {t("My projects")}</button>
        <button type="button" className={section === "claims" ? "active" : ""} aria-pressed={section === "claims"} onClick={() => choose("claims")}><KeyRound size={15} /> {t("Ownership claims")}</button>
      </nav>
      {section === "projects" && <ManageProjects session={session} onToast={onToast} onAddProject={() => choose("add")} />}
      {section === "claims" && <MyClaims session={session} onToast={onToast} />}
      {section === "add" && <div className="st-layout st-application-layout">
        <div className="st-main">
          {session.authenticated&&needsChanges.length>0&&!editing&&!received&&<button type="button" className="st-review-followup" onClick={()=>{if(historyRef.current){historyRef.current.open=true;historyRef.current.querySelector('summary')?.focus();historyRef.current.scrollIntoView({block:'nearest'});}}}>
            <Clock3 size={16} aria-hidden="true"/><span>{t("Applications that need your attention")}</span><strong>{needsChanges.length}</strong><ArrowRight size={15} aria-hidden="true"/>
          </button>}
          {!session.authenticated ? (
            <section className="st-panel st-signin">
              <div className="st-symbol"><Plus size={25} /></div>
              <h2>{t("Give your project a home.")}</h2>
              <p>{t("Sign in to submit your project and follow its review. No wallet is required to browse or apply.")}</p>
              <a className="st-button st-primary" href={signInHref(path('/?studio=add#studio'))} target="_top">{t("Sign in to apply")} <ArrowRight size={17} /></a>
            </section>
          ) : received ? (
            <section className="st-panel st-received" aria-live="polite">
              <div className="st-symbol"><CheckCircle2 size={27} /></div>
              <span className="st-status st-status-pending"><Clock3 size={12} /> {t(statusLabel(received.status))}</span>
              <h2>{t("You’re in the queue.")}</h2>
              <p><strong>{received.name}</strong> {t("has been submitted. We’ll check the project, its official links, and who’s applying before it appears on RMT.")}</p>
              <div className="st-code-panel"><span>{t("Your project verification code")}</span><div><code>{received.verificationCode}</code><button type="button" className="st-icon-button" aria-label={t("Copy verification code")} onClick={() => void copyCode(received.verificationCode)}><Copy size={16} /></button></div><p>{t("Keep this handy. We may ask you to add it to your official website or post it from your project’s X account.")}</p></div>
              <button type="button" className="st-button st-secondary" onClick={() => setReceived(null)}>{t("Submit another project")} <Plus size={16} /></button>
            </section>
          ) : (
            <form className="st-panel st-form" id="st-application" aria-busy={busy} onSubmit={submit} noValidate>
              <ol className="st-wizard-progress" aria-label={t("Application progress")}>{applicationSteps.map((label,i)=><li key={label} aria-current={i===step?'step':undefined} data-complete={i<step}><span>{i+1}</span>{t(label)}</li>)}</ol>
              <div className="st-section-heading"><div><h2 ref={headingRef} tabIndex={-1}>{t(applicationSteps[step])}</h2></div>{draftState&&<span className="st-draft-state">{t(draftState==='restored'?'Draft restored':draftState==='tab'?'Draft saved in this tab':'Draft kept until this page reloads')}</span>}</div>
              {editing && <div className="st-information">{t("Your edits will go back into review.")} {editingRecord?.reviewNote || editingRecord?.reviewerNote || editing.reviewNote || editing.reviewerNote || t("Check the feedback on your application below.")}<button type="button" onClick={() => { forgetSubmissionDraft(); setDraftState(null); setEditing(null); setForm(emptyForm); setError(""); setFieldError(null); moveTo(0); }}>{t("Cancel editing")}</button></div>}
              {step===0&&<>
              <div className="st-fields-two">
                <label className="st-field">{t("Project name")}<input name="name" aria-invalid={fieldError?.field === "name" || undefined} aria-describedby={fieldError?.field === "name" ? "submission-field-error" : undefined} autoComplete="organization" placeholder={t("Your project’s name")} minLength={3} maxLength={70} required value={form.name} onChange={event => change("name", event.target.value)} />{fieldError?.field === "name" && <span id="submission-field-error" className="st-error" role="alert">{t(fieldError.message)}</span>}</label>
                <CategoryFields compact primaryName="categoryIds" invalid={fieldError?.field==="categoryIds"} choices={choices} ids={form.categoryIds?.length?form.categoryIds:[legacyPrimary[form.category]]} onChange={ids=>{const next={...form,category:legacyCategory(ids[0]),categoryIds:ids};setForm(next);if(fieldError?.field==='categoryIds')setFieldError(null);persist(next,editing,step);}}/>{fieldMessage('categoryIds')}
              </div>
              <label className="st-field">{t("Short description")}<textarea name="summary" aria-invalid={fieldError?.field === "summary" || undefined} aria-describedby={fieldError?.field === "summary" ? "submission-field-error" : undefined} placeholder={t("What are you creating, and who is it for? Early ideas are welcome.")} minLength={30} maxLength={280} rows={3} required value={form.summary} onChange={event => change("summary", event.target.value)} /><span className="st-field-hint"><span>{t("30–280 characters. Keep it clear and useful.")}</span><span>{form.summary.length}/280</span></span>{fieldError?.field === "summary" && <span id="submission-field-error" className="st-error" role="alert">{t(fieldError.message)}</span>}</label>
              <label className="st-field">{t("Where are you in the journey?")}<select name="stage" {...fieldProps("stage")} value={form.stage} onChange={event => change("stage", event.target.value)}><option value="starting">{t("Starting out — an idea taking shape")}</option><option value="building">{t("In development — work in progress")}</option><option value="beta">{t("Beta — ready for early feedback")}</option><option value="live">{t("Live — ready to explore")}</option></select><span className="st-hint">{t("You can join before launching an NFT, token, game, or app.")}</span>{fieldMessage("stage")}</label>
              </>}
              {step===1&&<>
              <div className="st-information">{t("Add your official website, your project’s X profile, or both. One public home is enough to get started.")}</div>
              <label className="st-field">{t("Official website")} <span className="st-optional">{t("Optional if you add an X profile")}</span><ProjectLinkInput {...fieldProps("website")} name="website" label={t("Official website")} missingHome={!form.website.trim() && !form.xProfile.trim()} placeholder="https://yourproject.com" maxLength={2048} value={form.website} onChange={event => change("website", event.target.value)} />{fieldMessage("website")}</label>
              <label className="st-field">{t("Game or app link")} <span className="st-optional">{t("Optional · add when it’s ready")}</span><ProjectLinkInput {...fieldProps("launchUrl")} name="launchUrl" label={t("Game or app link")} placeholder="https://yourproject.com/play" maxLength={2048} value={form.launchUrl} onChange={event => change("launchUrl", event.target.value)} />{fieldMessage("launchUrl")}<span className="st-hint">{t("Leave this blank while you’re building. We’ll use your official website or X profile as the starting point.")}</span></label>
              <label className="st-field">{t("Official X profile")} <span className="st-optional">{t("Optional if you add a website")}</span><ProjectLinkInput {...fieldProps("xProfile")} name="xProfile" label={t("X profile")} profile placeholder="https://x.com/yourproject" maxLength={2048} value={form.xProfile} onChange={event => change("xProfile", event.target.value)} />{fieldMessage("xProfile")}</label>
              <label className="st-field">{t("Contact email")} <span className="st-optional">{t("Optional · kept private")}</span><input name="contactEmail" aria-invalid={fieldError?.field === "contactEmail" || undefined} aria-describedby={fieldError?.field === "contactEmail" ? "submission-field-error" : undefined} type="email" autoComplete="email" placeholder="you@yourproject.com" maxLength={254} value={form.contactEmail} onChange={event => change("contactEmail", event.target.value)} />{fieldError?.field === "contactEmail" && <span id="submission-field-error" className="st-error" role="alert">{t(fieldError.message)}</span>}</label>
              <label className="st-field">{t("How can we confirm you represent this project?")}<textarea name="ownershipEvidence" aria-invalid={fieldError?.field === "ownershipEvidence" || undefined} aria-describedby={fieldError?.field === "ownershipEvidence" ? "submission-field-error" : undefined} placeholder={t("Share a team page, a post from the project’s account, or tell us how you can show you’re the person building it.")} minLength={20} maxLength={1000} rows={4} required value={form.ownershipEvidence} onChange={event => change("ownershipEvidence", event.target.value)} /><span className="st-hint">{t("Only you and the RMT review team can see this. Never include passwords or wallet recovery phrases.")}</span>{fieldError?.field === "ownershipEvidence" && <span id="submission-field-error" className="st-error" role="alert">{t(fieldError.message)}</span>}</label>
              </>}
              {step===2&&<div className="st-wizard-review">
                <div className="st-listing-preview">
                  <span className="st-listing-placeholder"><ImageOff size={22} aria-hidden="true"/></span>
                  <div><small>{t("Listing preview · not public")}</small><strong>{form.name.trim()}</strong><span>{categories}</span></div>
                </div>
                <p>{t("Artwork is not uploaded with this application. If approved, use My projects to submit artwork for review.")}</p>
                <dl>
                  <div><dt>{t("Project stage")}</dt><dd>{t(stageLabel(form.stage))}</dd></div>
                  <div><dt>{t("Short description")}</dt><dd>{form.summary}</dd></div>
                  {form.website.trim()&&<div><dt>{t("Official website")}</dt><dd>{form.website}</dd></div>}
                  {form.xProfile.trim()&&<div><dt>{t("Official X profile")}</dt><dd>{form.xProfile}</dd></div>}
                  {form.launchUrl.trim()&&<div><dt>{t("Game or app link")}</dt><dd>{form.launchUrl}</dd></div>}
                </dl>
                <details className="st-private-preview"><summary>{t("Private details for reviewers")}</summary><dl>
                  {form.contactEmail.trim()&&<div><dt>{t("Contact email")}</dt><dd>{form.contactEmail}</dd></div>}
                  <div><dt>{t("Ownership evidence")}</dt><dd>{form.ownershipEvidence}</dd></div>
                </dl></details>
              </div>}
              <div className="st-honeypot" aria-hidden="true"><label>Company fax<input name="companyFax" tabIndex={-1} autoComplete="off" value={form.companyFax} onChange={event => change("companyFax", event.target.value)} /></label></div>
              {fieldError&&(fieldError.field==='heading'||applicationFieldSteps[fieldError.field]===undefined)&&<p className="st-error" role="alert">{t(fieldError.message)}</p>}
              {error && <p className="st-error" role="alert">{t(error)}</p>}
              {needsSignIn && <div className="st-information"><p>{t("Keep this tab open to keep your entries. Sign in to the same account in a new tab, then return here and submit.")}</p><a className="st-button st-secondary" href={signInHref(path('/?studio=add#studio'))} target="_blank" rel="noopener noreferrer">{t("Sign in again to continue this application")}</a></div>}
              {step===2&&<p className="st-wizard-note"><ShieldCheck size={16}/>{t("Reviewers check your links and ownership evidence before publication.")}</p>}
              <div className="st-wizard-actions">
                {step>0&&<button type="button" className="st-button st-secondary" disabled={busy} onClick={()=>{setError("");setFieldError(null);navigateStep(step===2?1:0);}}><ArrowLeft size={16}/>{t("Back")}</button>}
                <button type="submit" className="st-button st-primary" disabled={busy}>{busy?<><LoaderCircle size={17} className="st-spin"/>{t("Sending…")}</>:<>{t(step<2?"Continue":editing?"Resubmit for review":"Submit for review")}<ArrowRight size={17}/></>}</button>
              </div>
            </form>
          )}

          {session.authenticated && <details ref={historyRef} className="st-panel st-applications st-application-history"><summary>{t("Application history")}</summary><section aria-labelledby="my-applications-title"><div className="st-section-heading"><div><h2 id="my-applications-title">{t("Your applications")}</h2>{submissions.length > 0 && <span className="st-count">{submissions.length}</span>}</div><button type="button" className="st-text-button" onClick={() => void loadSubmissions()} disabled={loading}>{loading ? t("Refreshing…") : t("Refresh")}</button></div>{listError ? <p className="st-error" role="alert">{t(listError)}</p> : loading && submissions.length === 0 ? <p className="st-muted">{t("Loading your applications…")}</p> : submissions.length === 0 ? <div className="st-empty-inline"><Clock3 size={19} /><p>{t("Your submissions and review updates will appear here.")}</p></div> : <div className="st-application-list">{submissions.map(submission => <article key={submission.id} className="st-application"><div className="st-application-top"><div><h3>{submission.name}</h3><p>{t(stageLabel(submission.stage))} · {t("Submitted")} {formattedDate(submission.createdAt,language)}</p></div><span className={`st-status st-status-${submission.status}`}>{t(statusLabel(submission.status))}</span></div>{(submission.reviewNote || submission.reviewerNote) && <p className="st-feedback">{submission.reviewNote || submission.reviewerNote}</p>}{["needs_changes", "changes_requested"].includes(submission.status) && <button type="button" className="st-text-button" onClick={() => startEdit(submission)}>{t("Update application")} <ArrowRight size={14} /></button>}<details className="st-application-details"><summary>{t("Application details")}</summary><dl><div><dt>{t("Reference")}</dt><dd>{submission.id}</dd></div><div><dt>{t("Verification code")}</dt><dd>{submission.verificationCode}</dd></div></dl>{(submission.website || submission.xProfile) && <a href={submission.website || submission.xProfile} target="_blank" rel="noopener noreferrer">{t("Official project link")} <ExternalLink size={13} /></a>}</details></article>)}</div>}</section></details>}
        </div>

      </div>}
    </section>
  );
}
