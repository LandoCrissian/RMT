"use client";
import StudioProjectDesk,{type StudioWorkflow} from './StudioProjectDesk';
import {usePublicLocale} from './PublicLocaleContext';
import {studioProjectFromSearch} from '@/lib/account-navigation';
import BuilderEvents from "./BuilderEvents";
import BuilderAnalytics from "./BuilderAnalytics";
import ProjectLinkInput from "./ProjectLinkInput";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, ChevronDown, FolderKanban, LoaderCircle, Plus, RefreshCw, Trash2 } from "lucide-react";
import type { Project } from "@/lib/catalog";
import { signInHref } from "@/lib/account-navigation";
import { formattedDate, readApiResponse, stageLabel, statusLabel, type ProjectStage, type StudioProps } from "./studio-shared";
import "./studio.css";
import ProjectArtworkFields, { type ArtworkSelection } from "./ProjectArtworkFields";
import ProjectUpdatesManager from "./ProjectUpdatesManager";
import "./project-updates-studio.css";
import "./workspace-polish.css";
import "./studio-owner-polish.css";

export type ProjectEdit = {
  id: string;
  projectId: string;
  projectName: string;
  summary: string;
  category: Project["category"];
  stage: ProjectStage;
  website: string;
  launchUrl: string;
  xProfile: string;
  links: Project["links"];
  logoAssetId?: string | null;
  bannerAssetId?: string | null;
  baseRevision: number;
  status: "pending" | "approved" | "rejected";
  revision: number;
  reviewNote: string;
  createdAt: number;
  updatedAt: number;
  userId?: string;
};

type OwnedProject = { project: Project; revision: number; editableLinks: Project["links"]; artworkOverride?:boolean;logoAssetId?:string|null;bannerAssetId?:string|null };
type EditForm = ArtworkSelection & { summary: string; category: Project["category"]; stage: ProjectStage; website: string; launchUrl: string; xProfile: string; links: Project["links"] };
const editSections=[{id:"details",label:"Details"},{id:"artwork",label:"Artwork"},{id:"links",label:"Links"}] as const;
type EditSection=typeof editSections[number]["id"];
type ManageProjectsProps = StudioProps & { onAddProject?: () => void };

function editableProject({ project, editableLinks,logoAssetId,bannerAssetId }: OwnedProject): EditForm {
  return { summary: project.description, category: project.category, stage: project.stage ?? "building", website: project.website ?? "", launchUrl: project.launchUrl ?? "", xProfile: project.officialXProfile ?? "", links: editableLinks.map(link => ({ ...link })), logoAssetId:logoAssetId===undefined?project.artwork?.logo?.id??null:logoAssetId, bannerAssetId:bannerAssetId===undefined?project.artwork?.banner?.id??null:bannerAssetId };
}

export default function ManageProjects(props: ManageProjectsProps) {
  return <ManagedProjectsWorkspace key={props.session.userId ?? "guest"} {...props} />;
}

function ManagedProjectsWorkspace({ session, onToast, onAddProject }: ManageProjectsProps) {
  const {t,path}=usePublicLocale();
  const [deskId,setDeskId]=useState('');
  const [loaded,setLoaded]=useState(false);
  const [deskRefresh,setDeskRefresh]=useState(0);
  const [owned, setOwned] = useState<OwnedProject[]>([]);
  const [edits, setEdits] = useState<ProjectEdit[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [artworkBusy, setArtworkBusy] = useState(false);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [selected, setSelected] = useState<OwnedProject | null>(null);
  const [form, setForm] = useState<EditForm | null>(null);
  const [editSection,setEditSection]=useState<EditSection>('details');
  const [artOpened,setArtOpened]=useState(false);
  const [expandedLinks,setExpandedLinks]=useState<number[]>([]);
  const activeHeading=useRef<HTMLHeadingElement|null>(null);
  const [eventsProject,setEventsProject]=useState<Project|null>(null);
  const [analyticsProject, setAnalyticsProject] = useState<Project | null>(null);
  const [updatesProject, setUpdatesProject] = useState<Project | null>(null);
  const request = useRef<AbortController | null>(null);
  const sequence = useRef(0);
  const active = useRef(true);
  const hasOfficialCollection = Boolean(selected?.project.collections?.length);

  const load = useCallback(async () => {
    if (!session.authenticated || !session.userId) return;
    const requestSequence = ++sequence.current;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true); setError("");
    try {
      const data = await readApiResponse(await fetch("/api/projects/owned", { cache: "no-store", signal: controller.signal, headers: { "X-RMT-Account": session.userId } }));
      if (!Array.isArray(data.projects) || !Array.isArray(data.edits)) throw new Error("Your projects response was incomplete. Refresh to try again.");
      if (!active.current || controller.signal.aborted || sequence.current !== requestSequence) return;
      setOwned(data.projects as OwnedProject[]);
      setLoaded(true);
      setDeskRefresh(v=>v+1);
      setEdits(data.edits as ProjectEdit[]);
    } catch (cause) {
      if (active.current && !controller.signal.aborted && sequence.current === requestSequence) setError(cause instanceof Error ? cause.message : "Your projects could not be loaded.");
    } finally {
      if (active.current && sequence.current === requestSequence) setLoading(false);
    }
  }, [session.authenticated, session.userId]);
  useEffect(() => {
    active.current = true;
    setDeskId(studioProjectFromSearch(window.location.search)??'');
    void load();
    return () => { active.current = false; request.current?.abort(); sequence.current++; };
  }, [load]);

  function edit(item: OwnedProject, initial:EditSection='details') {
    setSelected(item);setForm(editableProject(item));setEditSection(initial);setArtOpened(initial==='artwork');setExpandedLinks([]);setFormError("");
  }
  function showEditorSection(section:EditSection){
    setEditSection(section);
    if(section==='artwork')setArtOpened(true);
  }
  const editingProject=selected?.project.id;
  useEffect(()=>{
    if(editingProject){window.scrollTo({top:0,behavior:'instant'});activeHeading.current?.focus({preventScroll:true});}
  },[editingProject]);
  function change<K extends keyof EditForm>(key: K, value: EditForm[K]) { setForm(previous => previous ? { ...previous, [key]: value } : previous); }
  function changeLink(index: number, key: keyof Project["links"][number], value: string) {
    setForm(previous => previous ? { ...previous, links: previous.links.map((link, position) => position === index ? { ...link, [key]: value } : link) } : previous);
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !form || busy || artworkBusy) return;
    setFormError("");
    if (form.summary.trim().length < 30 || form.summary.trim().length > 280) {
      showEditorSection('details');setFormError("Keep the updated description between 30 and 280 characters.");return;
    }
    if (!form.website.trim() && !form.xProfile.trim() && !hasOfficialCollection) {
      showEditorSection('links');setFormError("Keep at least one official home: a website or the project’s X profile.");return;
    }
    const invalid=Array.from(event.currentTarget.elements,element=>element as unknown as HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement).find(element=>
      (element instanceof HTMLInputElement||element instanceof HTMLTextAreaElement||element instanceof HTMLSelectElement)&&element.willValidate&&!element.validity.valid);
    if(invalid){
      const section=invalid.closest<HTMLElement>('[data-editor-section]')?.dataset.editorSection as EditSection|undefined;
      const link=invalid.closest<HTMLElement>('[data-link-index]')?.dataset.linkIndex;
      if(section)showEditorSection(section);
      if(link!==undefined)setExpandedLinks(open=>[...new Set([...open,Number(link)])]);
      setFormError(invalid.validationMessage);
      requestAnimationFrame(()=>{invalid.focus();invalid.reportValidity();});
      return;
    }
    setBusy(true);
    try {
      const data = await readApiResponse(await fetch("/api/project-edits", { method: "POST", headers: { "Content-Type": "application/json", "X-RMT-Account": session.userId ?? "" }, body: JSON.stringify({ projectId: selected.project.id, baseRevision: selected.revision, ...form, links: form.links.map(link => ({ label: link.label, url: link.url, ...(link.type?.trim() ? { type: link.type.trim() } : {}) })) }) }));
      if (!active.current) return;
      if (!(data.edit as ProjectEdit | undefined)?.id) throw new Error("We couldn’t confirm your changes were received. Refresh your projects before trying again.");
      onToast("Changes submitted for review. Your current page stays online.");
      setSelected(null); setForm(null);
      await load();
    } catch (cause) { if (active.current) setFormError(cause instanceof Error ? cause.message : "Your changes could not be submitted."); }
    finally { if (active.current) setBusy(false); }
  }

  if (!session.authenticated) return <section className="st-panel st-signin"><div className="st-symbol"><FolderKanban size={25} /></div><h2>{t("A home for your projects.")}</h2><p>{t("Sign in to manage projects you’ve submitted or claimed.")}</p><a className="st-button st-primary" href={signInHref(path("/?studio=projects#studio"))} target="_top">{t("Sign in")} <ArrowRight size={16} /></a></section>;

  if(eventsProject&&session.userId)return <div className="st-focused-workspace"><BuilderEvents key={eventsProject.id} project={eventsProject} account={session.userId} onBack={()=>setEventsProject(null)}/></div>;
  if (analyticsProject && session.userId) return <div className="st-focused-workspace"><BuilderAnalytics project={analyticsProject} account={session.userId} onBack={()=>setAnalyticsProject(null)}/></div>;
  if (updatesProject) return <div className="st-focused-workspace"><ProjectUpdatesManager session={session} onToast={onToast} project={updatesProject} onBack={()=>setUpdatesProject(null)}/></div>;

  if (selected && form) return <section className="st-owner-editor st-focused-workspace">
    <button type="button" className="st-text-button st-back-link" disabled={busy||artworkBusy} onClick={() => { setSelected(null); setForm(null); }}><ArrowLeft size={15}/> {t('My projects')}</button>
    <h2 className="workspace-title" ref={activeHeading} tabIndex={-1}>{t('Edit {project}').replace('{project}',selected.project.name)}</h2>
    <nav className="workspace-tabs st-owner-tabs" aria-label={t('Profile sections')}>
      {editSections.map(({id,label})=><button type="button" key={id} aria-pressed={editSection===id} aria-controls={'st-editor-'+id} onClick={()=>showEditorSection(id)}>{t(label)}</button>)}
    </nav>
    <form className="st-form st-owner-form" onSubmit={submit} noValidate aria-busy={busy||artworkBusy}>
      <section id="st-editor-details" className="st-owner-fields" data-editor-section="details" hidden={editSection!=='details'}>
        <p className="st-owner-categories">{t('Published categories')} <strong>{Object.values(selected.project.classification?.labels??{}).map(t).join(' · ')||t(form.category)}</strong></p>
        <label className="st-field">{t('Project stage')}<select value={form.stage} onChange={event=>change('stage',event.target.value as ProjectStage)}>{(['starting','building','beta','live'] as const).map(stage=><option key={stage} value={stage}>{t(stageLabel(stage))}</option>)}</select></label>
        <label className="st-field">{t('Short description')}<textarea value={form.summary} onChange={event=>change('summary',event.target.value)} minLength={30} maxLength={280} required rows={6}/><span className="st-field-hint"><span>{t('30–280 characters')}</span><span>{form.summary.length}/280</span></span></label>
      </section>
      <section id="st-editor-artwork" className="st-owner-fields" data-editor-section="artwork" hidden={editSection!=='artwork'}>
        {artOpened&&(selected.artworkOverride ? <p className="st-information">{t('RMT manages the artwork displayed for this project. Your saved builder artwork is unchanged.')}</p> :
          <ProjectArtworkFields compact key={selected.project.id} projectId={selected.project.id} currentArtwork={selected.project.artwork} value={{logoAssetId:form.logoAssetId,bannerAssetId:form.bannerAssetId}} onChange={artwork=>setForm(previous=>previous?{...previous,...artwork}:previous)} onBusyChange={setArtworkBusy} disabled={busy}/>)}
      </section>
      <section id="st-editor-links" className="st-owner-fields" data-editor-section="links" hidden={editSection!=='links'}>
        <div className="st-fields-two">
          <label className="st-field">{t('Official website')}<ProjectLinkInput label={t('Official website')} missingHome={!form.website.trim()&&!form.xProfile.trim()&&!hasOfficialCollection} value={form.website} onChange={event=>change('website',event.target.value)} maxLength={2048} placeholder="https://yourproject.com"/></label>
          <label className="st-field">{t('Official X profile')}<ProjectLinkInput label={t('X profile')} profile value={form.xProfile} onChange={event=>change('xProfile',event.target.value)} maxLength={2048} placeholder="https://x.com/yourproject"/></label>
        </div>
        <p className="st-hint st-lift-hint">{t(hasOfficialCollection?'Website and X are optional when a collection is linked.':'Keep at least one official home: your website or X profile.')}</p>
        <label className="st-field">{t('Main game or app link')} <span className="st-optional">{t('Optional')}</span><ProjectLinkInput label={t('Launch link')} value={form.launchUrl} onChange={event=>change('launchUrl',event.target.value)} maxLength={2048} placeholder="https://yourproject.com/play"/></label>
        <div className="st-owner-link-heading"><h3>{t('Apps and official links')} <small>{form.links.length}/12</small></h3><button type="button" className="st-text-button" disabled={form.links.length>=12} onClick={()=>{setExpandedLinks(open=>[...open,form.links.length]);change('links',[...form.links,{label:'',url:'',type:''}]);}}><Plus size={15}/> {t('Add a link')}</button></div>
        <div className="st-owner-links">{form.links.map((link,index)=><div className="st-owner-link" data-link-index={index} key={index}>
          <button type="button" className="st-owner-link-summary" aria-expanded={expandedLinks.includes(index)} aria-controls={'st-owner-link-'+index} onClick={()=>setExpandedLinks(open=>open.includes(index)?open.filter(n=>n!==index):[...open,index])}>{link.label||t('Link {number}').replace('{number}',String(index+1))}<ChevronDown size={15}/></button>
          <div id={'st-owner-link-'+index} hidden={!expandedLinks.includes(index)}>
            <div className="st-fields-two"><label className="st-field">{t('Name')}<input value={link.label} maxLength={50} required onChange={event=>changeLink(index,'label',event.target.value)}/></label><label className="st-field">{t('Type')} <span className="st-optional">{t('Optional')}</span><input value={link.type??''} maxLength={40} onChange={event=>changeLink(index,'type',event.target.value)}/></label></div>
            <label className="st-field">{t('Official destination')}<ProjectLinkInput label={t('Destination link')} value={link.url} maxLength={2048} required placeholder="https://" onChange={event=>changeLink(index,'url',event.target.value)}/></label>
            <button type="button" className="st-text-button" aria-label={t('Remove link {number}').replace('{number}',String(index+1))} onClick={()=>{setExpandedLinks(open=>open.filter(n=>n!==index).map(n=>n>index?n-1:n));change('links',form.links.filter((_,n)=>n!==index));}}><Trash2 size={14}/> {t('Remove link')}</button>
          </div>
        </div>)}</div>
      </section>
      <div className="st-owner-submit">
        {formError&&<p className="st-error" role="alert">{t(formError)}</p>}
        <div><small>{t('Reviewed before going live.')}</small><button type="submit" className="st-button st-primary" disabled={busy||artworkBusy}>{(busy||artworkBusy)&&<LoaderCircle size={16} className="st-spin"/>}{t(artworkBusy?'Finishing upload…':busy?'Sending…':'Submit changes')}</button></div>
      </div>
    </form>
  </section>;

  const desk=owned.find(item=>item.project.id===deskId)??owned[0];
  const pending=!!desk&&edits.some(e=>e.projectId===desk.project.id&&e.status==='pending');
  function action(value:StudioWorkflow){
    if(!desk)return;
    if(value==='profile'&&!pending)edit(desk);
    if(value==='artwork'&&!pending)edit(desk,'artwork');
    if(value==='updates')setUpdatesProject(desk.project);
    if(value==='events')setEventsProject(desk.project);
    if(value==='analytics')setAnalyticsProject(desk.project);
  }
  return <section className="st-owned-workspace">
   {(!desk||error)&&<div className="st-section-heading"><h2>{t('My projects')}</h2><button type="button" className="st-text-button" disabled={loading} onClick={()=>void load()}><RefreshCw size={14} className={loading?'st-spin':''}/> {t('Refresh')}</button></div>}
   {error?<p className="st-error" role="alert">{t(error)}</p>:!loaded?<div className="st-panel st-review-empty" role="status"><LoaderCircle size={25} className="st-spin"/><p>{t('Loading your projects…')}</p></div>:!desk?
    <div className="st-panel st-review-empty"><div className="st-symbol"><FolderKanban size={26}/></div><h2>{t('No projects yet')}</h2><p>{t('Add a project or claim an existing listing from its project page.')}</p><div className="st-empty-actions">{onAddProject&&<button type="button" className="st-button st-primary" onClick={onAddProject}><Plus size={15}/> {t('Add a project')}</button>}<a href={path('/#discover')} className="st-button st-secondary">{t('Find my listing')} <ArrowRight size={15}/></a></div></div>:
    <StudioProjectDesk key={desk.project.id} onToast={onToast} project={desk.project} account={session.userId!} projects={owned.map(item=>item.project)} pending={pending} onProject={setDeskId} onAction={action} refreshKey={deskRefresh} onRefresh={()=>void load()} refreshing={loading}/>}
   {!error&&desk&&edits.some(edit=>edit.projectId===desk.project.id)&&<section className="st-panel st-form st-edit-history"><div className="st-section-heading"><h2>{t('Project profile decisions')}</h2></div>{edits.filter(edit=>edit.projectId===desk.project.id).slice(0,8).map(edit=><article className="st-history-row" key={edit.id}><div><h3>{edit.projectName}</h3><p>{t('Submitted')} {formattedDate(edit.createdAt)}</p>{edit.reviewNote&&<p className="st-feedback">{edit.reviewNote}</p>}</div><span className={`st-status st-status-${edit.status}`}>{t(edit.status==='approved'?'Changes published':statusLabel(edit.status))}</span></article>)}</section>}
  </section>;
}
