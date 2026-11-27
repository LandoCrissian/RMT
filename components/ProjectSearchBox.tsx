'use client';
import {useEffect,useId,useState,type RefObject} from 'react';
import {ArrowUpRight,Clock3,Search,X} from 'lucide-react';
import type {Project} from '@/lib/catalog';
import {projectCategoryLabels} from '@/lib/project-search';
import {normalizeSearchEntry,readSearchHistory,recentSearchKey,searchLimit} from '@/lib/recent-searches';
import {usePublicLocale} from './PublicLocaleContext';
import {followPublicLink} from './public-link';
import './project-search-box.css';

type Props={inputRef:RefObject<HTMLInputElement|null>;query:string;suggestions:Project[];onChange:(value:string)=>void;onFocus:()=>void;onResults:()=>void;href:(p:Project)=>string;onOpen:(p:Project)=>void;enabled:boolean};
export default function ProjectSearchBox({inputRef,query,suggestions,onChange,onFocus,onResults,href,onOpen,enabled}:Props){
 const {t}=usePublicLocale(), listId=useId();
 const [expanded,setExpanded]=useState(false),[index,setIndex]=useState(-1),[history,setHistory]=useState<string[]>([]);
 const typed=!!query.trim();
 const rows=typed?suggestions.map(project=>({project} as const)):history.map(term=>({term} as const));
 const open=enabled&&expanded&&rows.length>0;
 const active=open&&index>=0&&index<rows.length?index:-1;
 useEffect(()=>{if(active>=0)document.getElementById(listId+'-'+active)?.scrollIntoView({block:'nearest'});},[active,listId]);
 function load(){try{setHistory(readSearchHistory(localStorage.getItem(recentSearchKey)));}catch{setHistory([]);}}
 function remember(value:string){
  const term=normalizeSearchEntry(value);
  if(!term)return;
  try{const next=readSearchHistory(JSON.stringify([term,...readSearchHistory(localStorage.getItem(recentSearchKey))]));localStorage.setItem(recentSearchKey,JSON.stringify(next));setHistory(next);}catch{}
 }
 function dismiss(){setExpanded(false);setIndex(-1);}
 function chooseProject(p:Project){remember(query);dismiss();onOpen(p);}
 function apply(value:string){remember(value);dismiss();onChange(value);onResults();}
 return <div className="search-box search-v3" role="search" onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))dismiss();}}>
  <Search size={18} aria-hidden="true"/><label htmlFor="project-search" className="sr-only">{t('Search projects and experiences')}</label>
  <input id="project-search" type="search" role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={open?listId:undefined}
   aria-activedescendant={active>=0?listId+'-'+active:undefined} ref={inputRef} value={query} maxLength={searchLimit}
   autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="search" placeholder={t('Search projects…')}
   onFocus={()=>{load();setExpanded(true);onFocus();}} onClick={()=>setExpanded(true)}
   onChange={e=>{setIndex(-1);setExpanded(true);onChange(e.target.value);}}
   onKeyDown={e=>{
    if(e.nativeEvent.isComposing)return;
    if(e.key==='Escape'&&expanded){e.preventDefault();e.stopPropagation();dismiss();}
    if((e.key==='ArrowDown'||e.key==='ArrowUp')&&rows.length){e.preventDefault();setExpanded(true);const delta=e.key==='ArrowDown'?1:-1;setIndex(active<0?(delta===1?0:rows.length-1):(active+delta+rows.length)%rows.length);}
    if(e.key==='Enter'){e.preventDefault();const row=active>=0?rows[active]:null;if(row&&'project'in row)chooseProject(row.project);else if(row&&'term'in row)apply(row.term);else if(typed)apply(query);}
   }}/>
  {!typed&&<kbd>/</kbd>}
  {query&&<button type="button" className="search-clear" aria-label={t('Clear search')} onClick={()=>{onChange('');setIndex(-1);inputRef.current?.focus();setExpanded(true);}}><X size={15}/></button>}
  {open&&<div className="search-preview">
   <div className="search-preview-heading"><span>{t(typed?'Suggested projects':'Recent searches')}</span>
    {!typed&&<button type="button" onClick={()=>{try{localStorage.removeItem(recentSearchKey);setHistory([]);inputRef.current?.focus();}catch{}}}>{t('Clear recent searches')}</button>}</div>
   <div role="listbox" id={listId} aria-label={t(typed?'Suggested projects':'Recent searches')}>
   {rows.map((row,i)=>'project'in row?<a key={row.project.id} href={href(row.project)} role="option" tabIndex={-1} id={listId+'-'+i} aria-selected={active===i}
    onMouseDown={e=>e.preventDefault()} onClick={e=>followPublicLink(e,()=>chooseProject(row.project))}>
    <span><strong>{row.project.name}</strong><small>{t(projectCategoryLabels(row.project)[0]??row.project.category)}</small></span><ArrowUpRight size={15} aria-hidden="true"/>
   </a>:<button key={row.term} type="button" role="option" tabIndex={-1} id={listId+'-'+i} aria-selected={active===i}
    onMouseDown={e=>e.preventDefault()} onClick={()=>apply(row.term)}><Clock3 size={15} aria-hidden="true"/><span>{row.term}</span></button>)}
   </div>
  </div>}
 </div>;
}
