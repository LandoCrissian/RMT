"use client";

import {usePublicLocale} from "./PublicLocaleContext";
import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, Check, CheckCircle2, Clock3, Copy, Inbox, LoaderCircle, LockKeyhole, MessageSquare, Pause, RefreshCw, X, ClipboardList, KeyRound, FilePenLine, Bell, Megaphone } from "lucide-react";
import { formattedDate, readApiResponse, statusLabel, stageLabel, type StudioProps, type Submission } from "./studio-shared";
import { announceCatalogChange } from "@/lib/client/catalog-changes";
import {suggestCategories} from '@/lib/category-suggestions.mjs';
import CategoryFields from './CategoryFields';
import {defaultCategories,legacyPrimary} from '@/lib/taxonomy';
import { ClaimReview, EditReview } from "./ClaimReview";
import NotificationSettings from "./NotificationSettings";
import ProjectUpdatesReview from "./ProjectUpdatesReview";
import "./studio.css";
import "./studio-v7.css";

type ReviewAction = "approve" | "reject" | "request_changes" | "suspend";

function safeLink(value: string) {
  try { const url = new URL(value); return url.protocol === "https:" && !url.username && !url.password ? url.href : null; } catch { return null; }
}

export default function ReviewQueue({ session, onToast }: StudioProps) {
  const {t,path,language}=usePublicLocale();
  const [categoryNames,setCategoryNames]=useState<Record<string,string>>({});
  useEffect(()=>{const controller=new AbortController();fetch('/api/catalog',{signal:controller.signal}).then(r=>r.json() as Promise<{categories?:import('@/lib/taxonomy').TaxonomyCategory[]}>).then(data=>{if(Array.isArray(data.categories))setCategoryNames(Object.fromEntries(data.categories.map((c:{id:string;name:string})=>[c.id,c.name])));}).catch(()=>{});return()=>controller.abort();},[]);
  const [workspaceTab, setWorkspaceTab] = useState<"applications" | "claims" | "edits" | "updates" | "notifications">("applications");
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("pending");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [checkedLinks, setCheckedLinks] = useState(false);
  const [confirmedOwnership, setConfirmedOwnership] = useState(false);
  const [action, setAction] = useState<ReviewAction | null>(null);
  const [actionError, setActionError] = useState("");

  const loadQueue = useCallback(async () => {
    if (!session.isAdmin) return;
    setLoading(true);
    setError("");
    try {
      const data = await readApiResponse(await fetch("/api/admin/submissions", { cache: "no-store" }));
      setSubmissions(Array.isArray(data.submissions) ? data.submissions as Submission[] : []);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "The review queue could not be loaded."); }
    finally { setLoading(false); }
  }, [session.isAdmin]);

  useEffect(() => { void loadQueue(); }, [loadQueue]);

  const filtered = submissions.filter(item => filter === "all" || item.status === filter || (filter === "needs_changes" && item.status === "changes_requested"));
  const selected = filtered.find(item => item.id === selectedId) ?? filtered[0] ?? null;
  const [excerpt,setExcerpt]=useState('');
  const [reviewIds,setReviewIds]=useState<string[]|null>(null);
  const proposal=selected?.categoryIds?.length?selected.categoryIds:[legacyPrimary[selected?.category??'Community']];
  const choices=Object.keys(categoryNames).length?Object.entries(categoryNames).map(([id,name],position)=>({id,name,position,archived:false})):defaultCategories;
  const availableActions: ReviewAction[] = selected ? ({
    pending: ["approve", "request_changes", "reject"],
    needs_changes: ["reject"],
    approved: ["suspend"],
    suspended: ["approve"],
    rejected: [],
  } as Record<string, ReviewAction[]>)[selected.status] ?? [] : [];

  useEffect(() => { setReviewIds(null);setExcerpt('');setNote(""); setCheckedLinks(false); setConfirmedOwnership(false); setActionError(""); }, [selected?.id, selected?.revision]);

  const reviewKey=selected?selected.id+':'+selected.revision:'';
  const [activeReviewKey,setActiveReviewKey]=useState('');
  useEffect(()=>{setActiveReviewKey(reviewKey);},[reviewKey]);

  async function review(nextAction: ReviewAction) {
    if (!selected || action || activeReviewKey!==reviewKey) return;
    if (note.trim().length < 5) { setActionError("Add a short review note before recording a decision."); return; }
    if (nextAction === "approve" && (!checkedLinks || !confirmedOwnership)) { setActionError("Confirm the official links and the applicant’s ownership before publishing."); return; }
    setAction(nextAction);
    setActionError("");
    try {
      await readApiResponse(await fetch(`/api/admin/submissions/${encodeURIComponent(selected.id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-RMT-Account":session.userId||"" },
        body: JSON.stringify({ ...(nextAction==='approve'&&selected.status==='pending'?{categoryIds:reviewIds??proposal}:{}),action: nextAction, note: note.trim(), checkedLinks, confirmedOwnership, expectedRevision: selected.revision }),
      }));
      if(nextAction==="approve"||nextAction==="suspend")announceCatalogChange();
      onToast(t(({ approve: "Project approved and published.", reject: "Application marked not approved.", request_changes: "Changes requested. The applicant can update their submission.", suspend: "Project suspended and removed from the directory." })[nextAction]));
      setSelectedId(null);
      await loadQueue();
    } catch (cause) { setActionError(cause instanceof Error ? cause.message : "Your decision could not be saved."); }
    finally { setAction(null); }
  }

  async function copyAccountReference() {
    if (!session.authenticated || !session.userId) return;
    try {
      await navigator.clipboard.writeText(session.userId);
      onToast("Account reference copied.");
    } catch {
      onToast("You can select the account reference and copy it manually.");
    }
  }

  if (!session.isAdmin) return <section className="st-page st-locked"><div className="st-symbol"><LockKeyhole size={26} /></div><p className="st-eyebrow">{t("RMT REVIEW")}</p><h1>{t("For the review team.")}</h1><p>{t("Only the RMT owner and authorized reviewers can open applications or publish listings.")}</p>{session.authenticated && session.userId && <div className="st-code-panel st-account-reference"><span>{t("Your account reference")}</span><div><code>{session.userId}</code><button type="button" className="st-button st-secondary" onClick={() => void copyAccountReference()} aria-label={t("Copy your account reference")}><Copy size={14} /> {t("Copy")}</button></div><p>{t("An RMT owner can use this to grant reviewer access.")}</p></div>}{!session.authenticated && <a className="st-button st-primary" href={path("/#account")} target="_top">{t("Sign in")} <ArrowUpRight size={16} /></a>}</section>;

  return <section className="st-page st-review" aria-labelledby="review-title">
    <header className="st-heading st-review-heading"><div><p className="st-eyebrow"><span /> {t("OWNER WORKSPACE")}</p><h1 id="review-title">{t("Review queue")}</h1><p>{t("Check the people, the links, and the experience before it goes live.")}</p></div>{workspaceTab === "applications" && <button type="button" className="st-button st-secondary" disabled={loading} onClick={() => void loadQueue()}><RefreshCw size={15} className={loading ? "st-spin" : ""} /> {t("Refresh queue")}</button>}</header>
    <nav className="st-workspace-tabs" aria-label={t("Review workspace")}><button type="button" className={workspaceTab === "applications" ? "active" : ""} aria-pressed={workspaceTab === "applications"} disabled={!!action} onClick={() => setWorkspaceTab("applications")}><ClipboardList size={15} /> {t("Applications")}</button><button type="button" className={workspaceTab === "claims" ? "active" : ""} aria-pressed={workspaceTab === "claims"} disabled={!!action} onClick={() => setWorkspaceTab("claims")}><KeyRound size={15} /> {t("Ownership claims")}</button><button type="button" className={workspaceTab === "edits" ? "active" : ""} aria-pressed={workspaceTab === "edits"} disabled={!!action} onClick={() => setWorkspaceTab("edits")}><FilePenLine size={15} /> {t("Listing edits")}</button><button type="button" className={workspaceTab === "updates" ? "active" : ""} aria-pressed={workspaceTab === "updates"} disabled={!!action} onClick={() => setWorkspaceTab("updates")}><Megaphone size={15} /> {t("Project updates")}</button>{session.controlCapabilities?.includes('health')&&<button type="button" className={workspaceTab === "notifications" ? "active" : ""} aria-pressed={workspaceTab === "notifications"} disabled={!!action} onClick={() => setWorkspaceTab("notifications")}><Bell size={15} /> {t("Notifications")}</button>}</nav>
    {workspaceTab === "claims" && <ClaimReview session={session} onToast={onToast} />}
    {workspaceTab === "edits" && <EditReview session={session} onToast={onToast} />}
    {workspaceTab === "updates" && <ProjectUpdatesReview session={session} onToast={onToast} />}
    {workspaceTab === "notifications" && <NotificationSettings session={session} onToast={onToast} />}
    {workspaceTab === "applications" && <>
    <div className="st-review-metrics"><div><Clock3 size={18} /><strong>{submissions.filter(item => item.status === "pending").length}</strong><span>{t("Waiting for review")}</span></div><div><MessageSquare size={18} /><strong>{submissions.filter(item => ["needs_changes", "changes_requested"].includes(item.status)).length}</strong><span>{t("Changes requested")}</span></div><div><CheckCircle2 size={18} /><strong>{submissions.filter(item => item.status === "approved").length}</strong><span>{t("Published applications")}</span></div></div>
    <div className="st-review-filters" aria-label={t("Filter applications")}>{[{ value: "pending", label: "In review" }, { value: "needs_changes", label: "Changes requested" }, { value: "approved", label: "Published" }, { value: "all", label: "All applications" }].map(item => <button key={item.value} type="button" aria-pressed={filter === item.value} className={filter === item.value ? "active" : ""} disabled={!!action} onClick={() => { setFilter(item.value); setSelectedId(null); }}>{t(item.label)}</button>)}</div>
    {error ? <div className="st-panel"><p className="st-error" role="alert">{t(error)}</p><button type="button" className="st-button st-secondary" onClick={() => void loadQueue()}>{t("Try again")}</button></div> : loading && submissions.length === 0 ? <div className="st-panel st-review-empty" role="status"><LoaderCircle className="st-spin" size={25} /><p>{t("Loading applications…")}</p></div> : filtered.length === 0 ? <div className="st-panel st-review-empty"><div className="st-symbol"><Inbox size={27} /></div><h2>{t(filter === "pending" ? "The queue is clear." : "Nothing here yet.")}</h2><p>{t(filter === "pending" ? "New applications will land here. They stay private until you check and approve them." : "Applications with this status will appear here.")}</p></div> : <div className="st-review-layout">
      <aside className="st-panel st-review-list" aria-label={t("Applications")}>{filtered.map(item => <button type="button" key={item.id} aria-pressed={selected?.id===item.id} disabled={!!action} className={selected?.id === item.id ? "st-review-list-item selected" : "st-review-list-item"} onClick={() => setSelectedId(item.id)}><span className="st-project-initial">{item.name.slice(0, 1).toUpperCase()}</span><span><strong>{item.name}</strong><small>{t(categoryNames[item.categoryIds?.[0]??""]??item.category)} · {formattedDate(item.createdAt,language)}</small><span className={`st-status st-status-${item.status}`}>{t(statusLabel(item.status))}</span></span><ArrowUpRight size={15} /></button>)}</aside>
      {selected && <article className="st-panel st-review-detail"><div className="st-review-detail-title"><div><span className="st-kicker">{t(categoryNames[selected.categoryIds?.[0]??""]??selected.category)} · {t(stageLabel(selected.stage))}</span><h2>{selected.name}</h2></div><span className={`st-status st-status-${selected.status}`}>{t(statusLabel(selected.status))}</span></div><p>{t("Proposed categories (primary first)")} · {(selected.categoryIds?.length?selected.categoryIds:[selected.category]).map(id=>t(categoryNames[id]??id)).join(' · ')}</p> {selected.status==='pending'&&<><CategoryFields ids={reviewIds??proposal} onChange={setReviewIds} choices={choices}/>
 {safeLink(selected.website)&&<details open={checkedLinks||undefined}><summary>{t("Source-based suggestions")}</summary><a href={safeLink(selected.website)!} target="_blank" rel="noreferrer">{t("Open official website")}</a><label className="st-field">{t("Optional verified excerpt from the official website")}<textarea maxLength={1500} value={excerpt} onChange={e=>setExcerpt(e.target.value)}/></label>
 {(excerpt.trim()||checkedLinks)&&<p>{suggestCategories([{kind:'website',url:selected.website,shortDescription:excerpt||(checkedLinks?selected.summary:'')}]).map(s=>t(categoryNames[s.id]??s.id)).join(' · ')||t('No category suggested.')}</p>}</details>}</>}<p className="st-review-summary">{selected.summary}</p><dl className="st-review-links">{[{ label: "Official website", value: selected.website }, { label: "Launch destination", value: selected.launchUrl }, { label: "Project X profile", value: selected.xProfile }].map(link => <div key={link.label}><dt>{t(link.label)}</dt><dd>{safeLink(link.value) ? <a href={safeLink(link.value)!} target="_blank" rel="noopener noreferrer">{link.value}<ArrowUpRight size={14} /></a> : link.value || t("Not supplied")}</dd></div>)}{selected.contactEmail && <div><dt>{t("Private contact")}</dt><dd>{selected.contactEmail}</dd></div>}</dl><section className="st-evidence"><h3>{t("Applicant’s ownership evidence")}</h3><p>{selected.ownershipEvidence}</p><span>{t("Verification code")}</span><code>{selected.verificationCode}</code></section>{(selected.reviewNote || selected.reviewerNote) && <div className="st-information"><strong>{t("Previous review note")}</strong><p>{selected.reviewNote || selected.reviewerNote}</p></div>}
        {["needs_changes","changes_requested"].includes(selected.status) && <div className="st-information">{t("Waiting for the applicant to update and resubmit. Their application will return to the review queue when it’s ready.")}</div>}
        {availableActions.length > 0 && <div className="st-review-decision">
          <h3>{t("Record your review")}</h3>
          {availableActions.includes("approve") && <fieldset className="st-review-checklist"><legend>{t("Checks before publication")}</legend>
            <label className="st-check"><input type="checkbox" checked={activeReviewKey===reviewKey&&checkedLinks} onChange={event => setCheckedLinks(event.target.checked)} disabled={!!action} /><span>{t("I checked the project’s official links.")}</span></label>
            <label className="st-check"><input type="checkbox" checked={activeReviewKey===reviewKey&&confirmedOwnership} onChange={event => setConfirmedOwnership(event.target.checked)} disabled={!!action} /><span>{t("I confirmed the applicant represents this project.")}</span></label>
          </fieldset>}
          <label className="st-field">{t("Review note")}<textarea value={activeReviewKey===reviewKey?note:""} onChange={event => setNote(event.target.value)} placeholder={t("Explain your decision or the changes the applicant needs to make.")} minLength={5} maxLength={1000} rows={3} disabled={!!action} /><span className="st-hint">{t("The applicant can see this note.")}</span></label>
          {actionError && <p className="st-error" role="alert">{t(actionError)}</p>}
          <div className="st-review-actions">{availableActions.map(nextAction => {
            const label = { approve: selected.status === "suspended" ? "Restore listing" : "Approve & publish", request_changes: "Request changes", reject: "Decline", suspend: "Suspend listing" }[nextAction];
            const Icon = { approve: Check, request_changes: MessageSquare, reject: X, suspend: Pause }[nextAction];
            return <button key={nextAction} type="button" className={`st-button ${nextAction === "approve" ? "st-primary" : nextAction === "request_changes" ? "st-secondary" : "st-danger"}`} disabled={!!action || activeReviewKey!==reviewKey || note.trim().length < 5 || (nextAction === "approve" && (!checkedLinks || !confirmedOwnership))} onClick={() => void review(nextAction)}>{action === nextAction ? <LoaderCircle size={16} className="st-spin" /> : <Icon size={16} />}{t(label)}</button>;
          })}</div>
          <p className="st-review-footnote">{t(availableActions.includes("approve") ? "Approval publishes this listing to the directory. Every decision is recorded." : "Every decision is recorded.")}</p>
        </div>}

      </article>}
    </div>}
    </>}
  </section>;
}
