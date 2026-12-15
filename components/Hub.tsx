'use client';

import DiscoveryOpening from './DiscoveryOpening';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownToLine, ArrowRight, ArrowUpRight, Bookmark, Check, ChevronRight,
  ChartNoAxesCombined, Compass, Gamepad2, Grid2X2, LayoutGrid, Library, ListFilter, Menu,
  Music2, Plus, Search, ShieldCheck, Terminal, Wrench, X, Copy, Share2, Layers3,
  UserRound, Cloud, LoaderCircle, RefreshCw, AlertCircle, List, ChevronLeft, ChevronDown, Megaphone, Radar, Radio, Landmark,
} from 'lucide-react';
import {directoryMode,directoryModeKey,profileKind,formatOfferRatio,offerFloorRatio,type DirectoryMode} from '@/lib/premium-experience';
import ProjectMediaArchive from './ProjectMediaArchive';
import './premium-experience.css';
import ProjectIntelligence from './ProjectIntelligence';
import {useDirectoryFloors} from './use-directory-floors';
import CollectionOffer from './CollectionOffer';
import {directoryFloorMarkets} from '@/lib/directory-floor-markets';
import {MarketCurrencyControl,MarketCurrencyProvider} from './MarketCurrency';
import {CompactFloorQuote} from './CompactFloorQuote';
import './connected-experience.css';
import { type Project } from '@/lib/catalog';
import {PublicLocale, usePublicLocale} from './PublicLocaleContext';
import {localizedPath,type PublicLanguage} from '@/lib/public-locales';
import {projectCopy,translatedProjectCopy} from '@/lib/spanish-project-copy';
import PublicLanguageLink from './PublicLanguageLink';
import SponsoredPlacements from './SponsoredPlacements';
import {PUBLIC_SPONSORSHIPS_ENABLED} from '@/lib/rmt-commercial';
import {legacyPrimary, type TaxonomyCategory} from '@/lib/taxonomy';
import { normalizeProjectQuery, projectSearchMode, projectCategoryLabels, searchProjects } from '@/lib/project-search';
import { listenForCatalogChanges } from '@/lib/client/catalog-changes';
import { rankDiscoveryProjects, sortDiscoveryMatches, paginateDiscoveryProjects, homepageRecentProjects, type DirectorySort } from '@/lib/project-discovery';
import { followPublicLink } from "./public-link";
import { projectPath, projectShareUrl, projectSocialImagePath, projectXIntentUrl, reviewedProjectHandle } from '@/lib/project-sharing';
import {ProjectFollow,FollowingLibrary} from './Following';
import './following.css';
import DirectoryFilters from './DirectoryFilters';
import ProjectSearchBox from './ProjectSearchBox';
import EcosystemSpotlight from './EcosystemSpotlight';
import {marketCollectionName} from '@/lib/release003-projects';
import {orderedSpotlights} from '@/lib/spotlight';
import {responsiveProjectArt} from '@/lib/responsive-project-art';
import thumbnails from '@/lib/project-thumbnails.json';
import dynamic from 'next/dynamic';
import {enrichProject, isExperience} from '@/lib/project-enrichment';
import {ShowcaseHero, ShowcaseExperiences} from './EnrichedShowcase';
import {projectAccent,projectCardAccent} from '@/lib/showcase-artwork';
import { FirebaseSessionBridge } from './FirebaseAccount';
import {observeRmtSession} from '@/lib/firebase-client';
import {LibrarySyncStatus} from './LibrarySyncStatus';
import {signInHref} from '@/lib/account-navigation';
import './account.css';
import SavedApps from './SavedApps';
import type {LibraryVisit} from './LibraryDashboard';
import {useRecentProjects} from './use-recent-projects';
import { useProjectLibrary, type SessionStatus } from './use-project-library';
import { DestinationDialog, type DestinationLink, LinkOptions, ManualCopyDialog } from './LinkOptions';
import {DeferredProjectUpdates} from './ProjectUpdates';
import DiscoveryEntry from './DiscoveryEntry';
import {UpcomingProjectEvents,DiscoveryMomentum} from './DiscoveryPulse';
import type {View as ActivityView} from './ActivityFeed';
import PublicProfilePage from './PublicProfilePage';
import ProjectBuilders from './ProjectBuilders';
import {PROFILE_HANDLE_PATTERN, type PublicProfile} from '@/lib/profiles';
import {hubPageTitle, type HubSection as Section} from '@/lib/hub-title';
import { stageLabel, type StudioSession } from './studio-shared';
import {useSiteSettings} from './use-site-settings';
import {recordSiteMetric} from '@/lib/client/site-metrics';
import type {PublicSiteSettings} from '@/lib/control-settings';
import './site-status.css';
import './discovery.css';
import './navigation.css';
import './platform.css';
import './project-art-direction.css';
import './mobile-refinement.css';
import './product-experience.css';
import './premium-storefront.css';
import './premium-profile.css';
import './engagement.css';
import BuilderInvitation from './BuilderInvitation';
import {guestHintKey,shouldShowGuestHint} from '@/lib/guest-engagement';
import {useHomeScreen} from './use-home-screen';
import DiscoveryWidgets, {useDiscoveryWidgetOrder} from './DiscoveryWidgets';
import DiscoveryCarousel from './DiscoveryCarousel';
import {isRadarProjectId,radarReferenceFromLocation,storefrontReady} from '@/lib/storefront-readiness';
import {parseDensity,directoryPageSize,pageForItem,type DirectoryDensity} from '@/lib/mobile-discovery';

function WorkspaceLoading() {
  const {t}=usePublicLocale();
  return <div className="connected-loading" role="status"><span className="workspace-loading"><LoaderCircle size={18} className="rmt-spin" aria-hidden="true"/> {t("Opening workspace…")}</span><div className="connected-skeleton" aria-hidden="true"><i/><i/><i/></div></div>;
}

const DiscoveryHome = lazy(()=>import('./DiscoveryHome'));
const ControlCenter = dynamic(() => import('./ControlCenter'), {loading: WorkspaceLoading});
const LibraryDashboard = dynamic(() => import('./LibraryDashboard'), {loading: WorkspaceLoading});
const ActivityFeed = dynamic(() => import('./ActivityFeed'), {loading: WorkspaceLoading});
const Account = dynamic(() => import('./Account'), {loading: WorkspaceLoading});
const Studio = dynamic(() => import('./Studio'), {loading: WorkspaceLoading});
const ReviewQueue = dynamic(() => import('./ReviewQueue'), {loading: WorkspaceLoading});
const ClaimProject = dynamic(() => import('./ClaimProject'), {loading: WorkspaceLoading});
const ProfileEditor = dynamic(() => import('./ProfileEditor'), {loading: WorkspaceLoading});

type Session = StudioSession;
const emptySession: Session = { authenticated: false, userId: null, displayName: null, isAdmin: false };
const legacyCategories = Object.entries(legacyPrimary).map(([name,id],position) => ({id,name,position,archived:false}));
const categorySections: Partial<Record<Section,string>> = {games:legacyPrimary.Games, music:legacyPrimary.Music, tools:legacyPrimary.Tools};
type DirectoryReturn={query:string;categories:string[];sort:DirectorySort;paging:{key:string;page:number;anchor?:number};top:number};
const returnableSections=['discover','games','music','tools','library'];
const readDirectoryReturn=()=>history.state?.rmtDirectoryReturn as DirectoryReturn|undefined;
const trackedMarketIds=new Set(directoryFloorMarkets.map(market=>market.projectId));
const navItems = [
  { id: 'discover' as Section, label: 'Discover', icon: Compass },
  { id: 'activity' as Section, label: 'Activity', icon: Radio },
  { id: 'library' as Section, label: 'My library', icon: Library },
  { id: 'games' as Section, label: 'Games', icon: Gamepad2 },
  { id: 'music' as Section, label: 'Music', icon: Music2 },
  { id: 'tools' as Section, label: 'Tools', icon: Wrench },
];

function domain(url: string) { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } }

function Cover({ project, className = '', thumbnail = false, priority = false }: { project: Project; className?: string; thumbnail?: boolean; priority?: boolean }) {
  const [failed, setFailed] = useState(false);
  const logo = thumbnail ? project.artwork?.logo?.url || project.logo : undefined;
  const original = logo || project.cover;
  const source = priority || className === 'hero-art' ? original : (thumbnails as Record<string, string>)[original] || original;
  useEffect(() => { setFailed(false); }, [source]);
  // Uploaded artwork has its own composition; curated styling belongs only to the original asset.
  const approvedCover = source.startsWith('/media/project-artwork/') || source.startsWith('/media/control-project-artwork/');
  const coverBackground = approvedCover ? undefined : project.coverBackground;
  const panoramic = !logo && (project.coverAspectRatio ?? 0) > 2.2;
  const complete = !!logo || project.coverFit === 'contain' || panoramic;
  return <div className={'project-art art-' + (approvedCover ? 'owner-upload' : logo ? 'thumbnail' : project.slug) + (complete ? ' art-contained' : '') + (panoramic ? ' art-panoramic' : '') + (coverBackground ? ' art-branded' : '') + ' ' + className} style={{ '--accent': projectAccent(project), '--art-background': coverBackground } as React.CSSProperties}>
    {source.startsWith('/') && !failed
      ? <><span className="art-ambient" aria-hidden="true" /><img className="art-foreground" src={source} {...(!priority&&className==='directory-art'&&!logo?responsiveProjectArt(source,'(max-width: 760px) 46vw, 310px'):{})} alt="" onError={() => setFailed(true)} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : undefined} decoding="async" /></>
      : <span className="art-monogram">{project.initials}</span>}
  </div>;
}

function ExperienceSymbol({link}: {link: ReturnType<typeof enrichProject>['destinations'][number]}) {
  const Icon = /game/i.test(link.type || '') ? Gamepad2 : /music|audio/i.test(link.type || '') ? Music2 : Wrench;
  return <span className="destination-symbol">{link.image
    ? <img src={link.image} alt={link.alt || ''} loading="lazy" decoding="async" width={108} height={61} />
    : <Icon size={21} aria-hidden="true" />}</span>;
}

function ProjectLogo({project}: {project: Project}) {
  const [failed, setFailed] = useState(false);
  const source = project.artwork?.logo?.url || project.logo;
  useEffect(() => { setFailed(false); }, [source]);
  if (!source || failed) return null;
  return <img className="approved-project-logo" src={source} alt="" width="58" height="58" loading="lazy" decoding="async" onError={() => setFailed(true)} />;
}

type HubProps = { publishedEvents?:{id:string;title:string;projectName:string;startsAt:number}[];marketEnabled?:boolean;initialNow?:number;initialProjectId?: string; initialProjects?: Project[]; initialCategories?: TaxonomyCategory[]; initialProfileHandle?: string; initialPublicProfile?: PublicProfile; initialSiteSettings?:PublicSiteSettings; initialCatalogError?:boolean; catalogSeeded?:boolean; initialStudioEntry?:boolean; language?: PublicLanguage };
export default function Hub(props: HubProps = {}) {
  return <PublicLocale.Provider value={props.language ?? 'en'}><MarketCurrencyProvider><HubContent {...props} /></MarketCurrencyProvider></PublicLocale.Provider>;
}
function HubContent({ initialNow,publishedEvents,marketEnabled,initialProjectId, initialProjects = [], initialCategories, initialProfileHandle, initialPublicProfile, initialSiteSettings, initialCatalogError=false,catalogSeeded=false,initialStudioEntry=false }: HubProps = {}) {
  const {language,t,path} = usePublicLocale();
  const projectUrl = (project: Pick<Project,'slug'>) => path(projectPath(project));
  const [section, setSection] = useState<Section>(initialProfileHandle ? 'member' : initialStudioEntry ? 'studio' : 'discover');
  const [memberHandle, setMemberHandle] = useState(initialProfileHandle ?? '');
  const [profileSeed, setProfileSeed] = useState(initialPublicProfile);
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [catalogCategories, setCatalogCategories] = useState<TaxonomyCategory[]>(initialCategories ?? legacyCategories);
  const [query, setQuery] = useState('');
  const [cardMode,setCardMode]=useState<DirectoryMode>('gallery');
  const directoryView=cardMode==='compact'?'list':'grid';
  const [density,setDensity]=useState<DirectoryDensity|null>(null);
  const [wide,setWide]=useState(false);
  const [directorySort, setDirectorySort] = useState<DirectorySort>('relevance');
  const [directoryPaging, setDirectoryPaging] = useState<DirectoryReturn['paging']>({ key: '', page: 1 });
  const [projects, setProjects] = useState<Project[]>(initialProjects);
  const [selected, setSelected] = useState<Project | null>(() => initialProjects.find(project => project.id === initialProjectId) ?? null);
  const [showcaseChoice, setShowcaseChoice] = useState<{projectId: string; tab: 'overview' | 'updates'}>({projectId: '', tab: 'overview'});
  const showcaseTab = showcaseChoice.projectId === selected?.id ? showcaseChoice.tab : 'overview';
  const [claimProject, setClaimProject] = useState<Project | null>(null);
  const [session, setSession] = useState<Session>(emptySession);
  const [activityView,setActivityView]=useState<ActivityView|null>(null);
  const [sessionStatus, setSessionStatus] = useState<SessionStatus>('loading');
  const [toast, setToast] = useState('');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [destination, setDestination] = useState<(DestinationLink & {projectId?:string}) | null>(null);
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const navigation = useRef<HTMLElement>(null);
  const [installOpen, setInstallOpen] = useState(false);
  const [catalogError, setCatalogError] = useState(initialCatalogError);
  const site=useSiteSettings(initialSiteSettings);
  const maintenance=site.settings.maintenance.enabled&&!session.isAdmin;
  const [controlOpened,setControlOpened]=useState(false);
  const catalogRequest=useRef<AbortController|null>(null);
  const catalogFetchedAt=useRef(0);
  const [catalogStamp,stampCatalog]=useState(0);
  const [catalogLoaded, setCatalogLoaded] = useState(false);
  const [copyFallback, setCopyFallback] = useState<string | null>(null);
  const [framedOrigin, setFramedOrigin] = useState('');
  const homeScreen=useHomeScreen();
  const installOpener=useRef<HTMLButtonElement|null>(null);
  const [guestHintDismissed,setGuestHintDismissed]=useState<boolean|null>(null);
  const guestHintFallback=useRef<HTMLHeadingElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const directoryRef = useRef<HTMLElement>(null);
  const returnFromShowcase=useRef<{href:string;left:number;top:number;focus:HTMLElement|null}|null>(null);
  const showcaseClosing=useRef(false);
  const sectionSnapshots=useRef(new Map<string,DirectoryReturn>());
  const dialogRef = useRef<HTMLDialogElement>(null);
  const installRef = useRef<HTMLDialogElement>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sessionRequest = useRef<AbortController | null>(null);
  const copyRequest = useRef(0);
  const library = useProjectLibrary(session, sessionStatus, () => { notify('Your account changed. Reconnecting your library.'); void refreshSession(); });
  const saved = library.saved;
  const isGuest=sessionStatus==='ready'&&!session.authenticated;

  useEffect(()=>{
    try{setGuestHintDismissed(localStorage.getItem(guestHintKey)==='dismissed');}
    catch{setGuestHintDismissed(false);}
  },[]);

  function dismissGuestHint(){
    setGuestHintDismissed(true);
    try{localStorage.setItem(guestHintKey,'dismissed');}catch{/* Dismissed for this visit. */}
    guestHintFallback.current?.focus({preventScroll:true});
  }

  // Use the request-fresh SSR profile once. Returning through browser history
  // must fetch again instead of resurrecting a profile its owner has hidden.
  useEffect(() => {setProfileSeed(undefined);}, []);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem('rmt-directory-view');
      setCardMode(directoryMode(window.localStorage.getItem(directoryModeKey),stored));
      setDensity(parseDensity(window.localStorage.getItem('rmt-directory-density-v1')));
    } catch { /* Browsing still works when storage is unavailable. */ }
  }, []);

  useEffect(()=>{
    const media=window.matchMedia('(min-width: 1001px)');
    const update=()=>setWide(media.matches);
    update();media.addEventListener('change',update);
    return ()=>media.removeEventListener('change',update);
  },[]);
  function changeDirectoryView(mode:DirectoryMode,columns:DirectoryDensity|null=density) {
    const view=mode==='compact'?'list':'grid';
    const first=page.start;
    setDensity(columns);
    setDirectoryPaging({key:directoryKey,anchor:first,page:pageForItem(first,directoryPageSize(columns??(wide?4:2),view))});
    setCardMode(mode);
    try { window.localStorage.setItem('rmt-directory-view', view); window.localStorage.setItem(directoryModeKey,mode); if(columns)window.localStorage.setItem('rmt-directory-density-v1',String(columns)); else window.localStorage.removeItem('rmt-directory-density-v1'); } catch { /* This visit only. */ }
  }

  const [directoryOpen,setDirectoryOpen]=useState(false);
  function focusDirectory() {
    if(section==='discover'&&!hasSearch&&!activeCategories.length&&location.hash!=='#directory'){
      window.history.pushState(null,'',path('/#directory'));
    }
    setDirectoryOpen(true);
    requestAnimationFrame(() => {
      const heading = directoryRef.current?.querySelector<HTMLElement>('#directory-heading');
      heading?.focus({ preventScroll: true });
      directoryRef.current?.scrollIntoView({ behavior: 'instant', block: 'start' });
    });
  }

  function browseNewest() {
    void refreshCatalog();
    setQuery(''); setCategoryIds([]); setDirectorySort('recent');
    focusDirectory();
  }

  function notify(message: string) {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 4200);
  }

  useEffect(() => {
    if (!mobileMenu) return;
    const trigger = menuTrigger.current;
    navigation.current?.querySelector<HTMLButtonElement>('.nav-active, .brand')?.focus();
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileMenu(false);
    };
    const onResize = () => {
      if (!trigger?.getClientRects().length) setMobileMenu(false);
    };
    document.addEventListener('keydown', onEscape);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('keydown', onEscape);
      window.removeEventListener('resize', onResize);
      trigger?.focus({preventScroll: true});
    };
  }, [mobileMenu]);

  // Attach the directory snapshot to this history entry, not to unrelated visits.
  useEffect(()=>{
    if(selected||!returnableSections.includes(section))return;
    const save=()=>{
      try{
        const snapshot:DirectoryReturn={query,categories:categoryIds,sort:directorySort,paging:directoryPaging,top:window.scrollY};
        history.replaceState({...history.state,rmtDirectoryReturn:snapshot},'');
      }catch{/* Native browser restoration still works. */}
    };
    window.addEventListener('pagehide',save);
    return ()=>window.removeEventListener('pagehide',save);
  },[selected,section,query,categoryIds,directorySort,directoryPaging]);
  useEffect(()=>{
    if((performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming|undefined)?.type!=='back_forward')return;
    const previous=readDirectoryReturn();
    if(!previous)return;
    setQuery(previous.query);setCategoryIds(previous.categories);setDirectorySort(previous.sort);setDirectoryPaging(previous.paging);
    let frame=0;
    const restore=requestAnimationFrame(()=>{frame=requestAnimationFrame(()=>window.scrollTo({top:previous.top,behavior:'instant'}));});
    return ()=>{cancelAnimationFrame(restore);cancelAnimationFrame(frame);};
  },[]);

  function go(next: Section) {
    const locationKey=location.pathname+location.search+location.hash;
    if(!selected&&['discover','games','music','tools','library'].includes(section)){
      const snapshots=sectionSnapshots.current;
      snapshots.set(locationKey,{query,categories:categoryIds,sort:directorySort,paging:directoryPaging,top:window.scrollY});
      if(snapshots.size>16)snapshots.delete(snapshots.keys().next().value!);
    }
    if (['discover','games','music','tools','library'].includes(next)) void refreshCatalog();
    setSection(next); setMemberHandle(''); setQuery(''); setCategoryIds([]); setDirectoryPaging({ key: '', page: 1 }); setMobileMenu(false); setSelected(null); setClaimProject(null);
    const url=path('/#'+next);
    if(location.pathname+location.search+location.hash!==url)window.history.pushState(null,'',url);
    if(next==='discover'){setDirectoryOpen(false);window.dispatchEvent(new Event('rmt-home'));}
    window.scrollTo({ top: 0, behavior: 'instant' });
    requestAnimationFrame(()=>document.getElementById('main-content')?.focus({preventScroll:true}));
  }

  function searchAllProjects() {
    const currentQuery = query;
    go('discover');
    setQuery(currentQuery);
    requestAnimationFrame(()=>searchRef.current?.focus());
  }

  async function refreshSession() {
    sessionRequest.current?.abort();
    const controller = new AbortController();
    sessionRequest.current = controller;
    setSessionStatus('loading');
    try {
      const response = await fetch('/api/session', { cache: 'no-store', credentials: 'same-origin', signal: controller.signal });
      if (!response.ok) throw new Error('Account unavailable');
      const value = await response.json() as Session;
      if ((value.email!==undefined&&value.email!==null&&(typeof value.email!=='string'||value.email.length>254)) || (value.signInMethod!==undefined&&value.signInMethod!==null&&!['google','email','chatgpt','firebase'].includes(value.signInMethod))) throw new Error('Invalid account identity');
      if ((value.controlRole!==undefined && value.controlRole!==null && !['owner','admin','moderator','member'].includes(value.controlRole)) || (value.controlCapabilities!==undefined && (!Array.isArray(value.controlCapabilities)||value.controlCapabilities.some(item=>typeof item!=='string'))) || typeof value.authenticated !== 'boolean' || typeof value.isAdmin !== 'boolean' || (value.authenticated && (typeof value.userId !== 'string' || !value.userId.trim())) || (value.displayName !== null && typeof value.displayName !== 'string')) throw new Error('Invalid account response');
      if (controller.signal.aborted) return;
      observeRmtSession(value.authenticated,value.provider);
      setSession(value); setSessionStatus('ready');
    } catch {
      if (!controller.signal.aborted) { setSession(emptySession); setSessionStatus('error'); }
    } finally {
      if(sessionRequest.current===controller)sessionRequest.current=null;
    }
  }

  async function refreshCatalog(replacePending=false){
    if(!replacePending&&(catalogRequest.current||Date.now()-catalogFetchedAt.current<30_000))return;
    if(replacePending&&!projects.length)setCatalogLoaded(false);
    catalogRequest.current?.abort();const controller=new AbortController();catalogRequest.current=controller;
    try{const reference=radarReferenceFromLocation(location.pathname,location.hash,location.search);
    const response=await fetch(reference?'/api/catalog?reference='+encodeURIComponent(reference):'/api/catalog',{cache:'no-store',credentials:'same-origin',signal:controller.signal});if(!response.ok)throw new Error();const data=await response.json() as {projects?:Project[];categories?:TaxonomyCategory[]};if(!Array.isArray(data.projects))throw new Error();if(!controller.signal.aborted){setProjects(data.projects);setCatalogCategories(data.categories ?? legacyCategories);setCatalogError(false);catalogFetchedAt.current=Date.now();stampCatalog(catalogFetchedAt.current);}}catch{if(!controller.signal.aborted){setCatalogError(true);}}finally{if(catalogRequest.current===controller){catalogRequest.current=null;if(!controller.signal.aborted)setCatalogLoaded(true);}}
  }

  useEffect(() => {
    if (window.self !== window.top && !document.referrer.startsWith(window.location.origin+'/')) setFramedOrigin(window.location.origin);
    void refreshSession();
    // Hydrate the uncached route snapshot. Deep links, failures, invalidation
    // and the existing visible-directory polling schedule still revalidate.
    if(catalogSeeded&&!radarReferenceFromLocation(location.pathname,location.hash,location.search)){catalogFetchedAt.current=Date.now();stampCatalog(initialNow??catalogFetchedAt.current);setCatalogLoaded(true);}
    else void refreshCatalog();
    const changed=()=>{void refreshCatalog(true);void refreshSession();};
    const stopCatalogListener=listenForCatalogChanges(()=>{if(document.visibilityState==='visible')void refreshCatalog(true);});
    window.addEventListener('rmt-control-changed',changed);
    const onShortcut = (event: KeyboardEvent) => {
      if (event.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes((event.target as HTMLElement).tagName)) {
        event.preventDefault();
        if(searchRef.current?.getClientRects().length) searchRef.current.focus();
        else {go('discover');requestAnimationFrame(()=>searchRef.current?.focus());}
      }
    };
    const recheckAccount = () => { if (document.visibilityState === 'visible') {if(!sessionRequest.current)void refreshSession();void refreshCatalog();} };
    const restoreAccount = (event: PageTransitionEvent) => { if (event.persisted) {void refreshSession();void refreshCatalog(true);} };
    const hideAccount = () => { sessionRequest.current?.abort(); setSessionStatus('loading'); };
    window.addEventListener('keydown', onShortcut);
    window.addEventListener('focus', recheckAccount);
    window.addEventListener('pageshow', restoreAccount);
    window.addEventListener('pagehide', hideAccount);
    document.addEventListener('visibilitychange', recheckAccount);
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
    return () => {
      window.removeEventListener('keydown', onShortcut);
      window.removeEventListener('focus', recheckAccount);
      window.removeEventListener('pageshow', restoreAccount);
      window.removeEventListener('pagehide', hideAccount);
      document.removeEventListener('visibilitychange', recheckAccount);
      if (toastTimer.current) clearTimeout(toastTimer.current);
      sessionRequest.current?.abort();
      catalogRequest.current?.abort();
      catalogRequest.current=null;
      stopCatalogListener();
      window.removeEventListener('rmt-control-changed',changed);
      copyRequest.current += 1;
    };
  }, []);

  useEffect(() => {
    const route = () => {
      const unavailable = () => {
        setSelected(null); setClaimProject(null); setSection('discover');
        window.history.replaceState(null, '', path('/#discover'));
        notify('This project is unavailable right now. Explore the directory or try its link again.');
      };
      const hash = window.location.hash.slice(1);
      if(hash==='directory'||hash.startsWith('explore/')){
        setDirectoryOpen(hash==='directory');
        setSection('discover');setSelected(null);setClaimProject(null);return;
      }
      if(!hash||hash==='discover')setDirectoryOpen(false);
      const pathMatch = window.location.pathname.match(/^\/(?:es\/)?projects\/([^/]+)\/?$/);
      const profilePath = window.location.pathname.match(/^\/u\/([^/]+)\/?$/);
      if (profilePath) {
        let handle: string;
        try {handle = decodeURIComponent(profilePath[1]).toLowerCase();} catch {handle = '';}
        if (PROFILE_HANDLE_PATTERN.test(handle)) {
          setMemberHandle(handle); setSection('member'); setSelected(null); setClaimProject(null);
          return;
        }
      }
      const match = hash.match(/^(project|claim)\/(.+)$/);
      const legacyClaim = new URLSearchParams(window.location.search).get('claim');
      if (pathMatch || match || (hash === 'claim' && legacyClaim)) {
        let id: string;
        try { id = decodeURIComponent(pathMatch?.[1] ?? match?.[2] ?? legacyClaim ?? ''); } catch { unavailable(); return; }
        const project = projects.find(item => item.id === id || item.slug === id);
        if (project) {
          if (pathMatch || match?.[1] === 'project') {
            if(!window.history.state?.rmtShowcase || !returnFromShowcase.current)setSection('discover'); setSelected(project); setClaimProject(null);
            setShowcaseChoice({projectId: project.id, tab: pathMatch && hash === 'updates' ? 'updates' : 'overview'});
            if (!pathMatch) window.history.replaceState(null, '', projectUrl(project));
          }
          else { setSection('claim'); setClaimProject(project); setSelected(null); }
        } else {
          // Never retain a project that is absent from the refreshed public catalog.
          setSelected(null); setClaimProject(null);
          // A legacy link can point to an approved community listing not in the
          // seed catalog. Resolve it after the first catalog request completes.
          if (catalogLoaded && !catalogError) unavailable();
        }
        return;
      }
      if (['discover', 'activity', 'library', 'games', 'music', 'tools', 'studio', 'review', 'account', 'profile', 'control'].includes(hash)) {
        setSection(hash as Section); setSelected(null); setClaimProject(null);
      } else if (!hash) {
        const studio=new URLSearchParams(window.location.search).get('studio');
        setSection(studio==='add'||studio==='projects'||studio==='claims'?'studio':'discover'); setSelected(null); setClaimProject(null);
      }
    };
    let frame=0;
    const onHistory=()=>{
      route();
      if(window.history.state?.rmtShowcase)return;
      const here=location.pathname+location.search+location.hash;
      if(returnFromShowcase.current?.href===here && dialogRef.current?.open)return;
      const previous=sectionSnapshots.current.get(here);
      if(previous){
        setQuery(previous.query);setCategoryIds(previous.categories);setDirectorySort(previous.sort);setDirectoryPaging(previous.paging);
        cancelAnimationFrame(frame);
        frame=requestAnimationFrame(()=>window.scrollTo({top:previous.top,behavior:'instant'}));
      }
    };
    route(); window.addEventListener('hashchange', route); window.addEventListener('popstate', onHistory);
    return () => { cancelAnimationFrame(frame);window.removeEventListener('hashchange', route); window.removeEventListener('popstate',onHistory); };
  }, [projects, catalogLoaded, catalogError]);

  useEffect(() => {
    // The server emits canonical metadata for direct requests. Keep the browser
    // tab title in step with in-app history navigation as well.
    document.title = hubPageTitle(language,section,selected?.name,claimProject?.name,Boolean(normalizeProjectQuery(query)));
  }, [language, selected, claimProject, section, query]);

  function navigateShowcase(project:Project,updates=false){
    const wasOpen=!!selected;
    if(!wasOpen){
      const active=document.activeElement;
      returnFromShowcase.current={href:location.pathname+location.search+location.hash,left:window.scrollX,top:window.scrollY,focus:active instanceof HTMLElement?active:null};
    }
    setSelected(project);setClaimProject(null);
    setShowcaseChoice({projectId:project.id,tab:updates?'updates':'overview'});
    const href=projectUrl(project)+(updates?'#updates':'');
    if(wasOpen)window.history.replaceState(window.history.state,'',href);
    else window.history.pushState({rmtShowcase:true},'',href);
  }

  function openProject(project: Project) {navigateShowcase(project);}

  function openActivityProject(projectId: string, updates: boolean) {
    const project = projects.find(item => item.id === projectId);
    if (!project) return false;
    navigateShowcase(project,updates);
    return true;
  }

  function chooseShowcaseTab(tab: 'overview' | 'updates') {
    if (!selected) return;
    setShowcaseChoice({projectId: selected.id, tab});
    window.history.replaceState(window.history.state, '', projectUrl(selected) + (tab === 'updates' ? '#updates' : ''));
  }

  function findBuilderProject() {
    window.scrollTo({top:0,behavior:'instant'});
    searchRef.current?.focus({preventScroll:true});
  }
  function openStudioApplication() {
    go('studio');
    window.history.replaceState(null, '', path('/?studio=add#studio'));
  }
  function openProjectManagement(projectId?:string) {
    go('studio');
    window.history.replaceState(null, '', path('/?studio=projects'+(projectId?'&project='+encodeURIComponent(projectId):'')+'#studio'));
  }

  function closeProject() {
    if(window.history.state?.rmtShowcase&&returnFromShowcase.current){
      if(!showcaseClosing.current){showcaseClosing.current=true;window.history.back();}
      return;
    }
    setSelected(null);
    window.history.replaceState(null, '', section === 'member' && memberHandle ? '/u/' + encodeURIComponent(memberHandle) : path('/#' + (section === 'claim' ? 'discover' : section)));
  }

  function startClaim(project: Project) {
    setSelected(null); setClaimProject(project); setSection('claim'); setMobileMenu(false);
    window.history.pushState(null, '', path('/#claim/' + encodeURIComponent(project.id)));
    window.scrollTo({top: 0, behavior: 'instant'});
    requestAnimationFrame(()=>document.getElementById('main-content')?.focus({preventScroll:true}));
  }

  async function copyLink(value: string, message: string) {
    const request = ++copyRequest.current;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      const clipboardWrite = navigator.clipboard.writeText(value);
      // Some embedded browsers leave clipboard permission requests pending.
      await Promise.race([
        clipboardWrite,
        new Promise<never>((_, reject) => { timeout = setTimeout(() => reject(new Error('Clipboard unavailable')), 1500); }),
      ]);
      if (request === copyRequest.current) { setCopyFallback(null); notify(message); }
    } catch {
      if (request === copyRequest.current) setCopyFallback(value);
    } finally {
      if (timeout !== undefined) clearTimeout(timeout);
    }
  }

  function measureShare(project:Project,method:'copy'|'native'|'x'){
    if(sessionStatus==='ready'&&!session.isAdmin&&!maintenance)recordSiteMetric('share',project.id,method);
  }

  async function shareProject(project: Project) {
    const url = projectShareUrl(project, language, showcaseTab);
    if (typeof navigator.share === 'function') {
      try {
        measureShare(project,'native');
        await navigator.share({ title: t('{project} on RMT').replace('{project}',project.name), text: projectCopy(project,'tagline',language), url });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return;
      }
    }
    measureShare(project,'copy');
    await copyLink(url, 'Project link copied. Ready to share.');
  }

  function destinationCount(project: Project) {
    return new Set([...project.links.map(link => link.url), ...(project.collections ?? []).map(item => item.url)]).size;
  }

  const openProjectId = selected?.id;
  const standaloneShowcase = !!initialProjectId && !!openProjectId && !maintenance;
  useEffect(() => {
    if (standaloneShowcase) {
      window.scrollTo({top: 0, behavior: "instant"});
    } else if (openProjectId && !maintenance) {
      if (!dialogRef.current?.open) dialogRef.current?.showModal();
      dialogRef.current?.scrollTo({ top: 0 });
      dialogRef.current?.querySelector<HTMLElement>('#project-title')?.focus({ preventScroll: true });
      document.body.classList.add('project-is-open');
    } else {
      dialogRef.current?.close();
      document.body.classList.remove('project-is-open');
      const from=returnFromShowcase.current;
      showcaseClosing.current=false;
      if(from&&from.href===location.pathname+location.search+location.hash){
        const frame=requestAnimationFrame(()=>{
          if(from.focus?.isConnected)from.focus.focus({preventScroll:true});
          window.scrollTo({left:from.left,top:from.top,behavior:'instant'});
        });
        return ()=>cancelAnimationFrame(frame);
      }
    }
    return () => document.body.classList.remove('project-is-open');
  }, [openProjectId, maintenance, standaloneShowcase]);
  useEffect(() => {
    const dialog=installRef.current;
    if(installOpen&&!dialog?.open)dialog?.showModal();
    if(!installOpen&&dialog?.open)dialog.close();
  }, [installOpen]);

  async function toggleSave(project: Project) {
    try {
      const result = await library.toggle(project.id);
      if (!result) return;
      if (result.storage === 'visit') notify(result.removed ? 'Removed for this visit. Browser storage is unavailable.' : 'Saved for this visit. Browser storage is unavailable.');
      else if(!result.removed&&result.storage==='device'&&saved.length===0) notify('First project saved on this device. Find it in My library.');
      else notify(t(result.removed ? '{project} removed from your library.' : result.storage === 'cloud' ? '{project} saved to your RMT account.' : '{project} saved on this device.').replace('{project}',project.name));
    } catch (error) { notify(error instanceof Error ? error.message : 'Your library could not be updated. Please try again.'); }
  }

  async function importDeviceLibrary() {
    try {
      const result = await library.importDevice();
      if (!result) return;
      notify((result.importedCount || 0) + ' device favorites added to your account.' + (result.skippedCount ? ' ' + result.skippedCount + ' unavailable or over the 200-project limit.' : ''));
    } catch (error) { notify(error instanceof Error ? error.message : 'Your favorites could not be imported. Please try again.'); }
  }

  async function removeUnavailable(projectId: string) {
    try {
      const result = await library.toggle(projectId);
      if (result) notify(result.storage === 'visit' ? 'Removed for this visit. Browser storage is unavailable.' : 'Unavailable project removed from your library.');
    } catch (error) { notify(error instanceof Error ? error.message : 'That saved project could not be removed.'); }
  }

  async function install(opener:HTMLButtonElement) {
    installOpener.current=opener;
    const result=await homeScreen.request();
    if(result==='help')setInstallOpen(true);
    else if(result==='accepted')notify('RMT is being added to your home screen.');
    else if(result==='unavailable')notify('Home-screen installation isn’t available right now.');
  }

  function restoreInstallFocus(){
    setInstallOpen(false);
    const opener=installOpener.current;
    installOpener.current=null;
    if(opener?.getClientRects().length&&opener.closest('.sidebar')===null){
      opener.focus({preventScroll:true});
    }else if(menuTrigger.current?.getClientRects().length){
      menuTrigger.current.focus({preventScroll:true});
    }else if(opener?.getClientRects().length){
      opener.focus({preventScroll:true});
    }else{
      document.getElementById('main-content')?.focus({preventScroll:true});
    }
  }

  const categoryOptions = catalogCategories.filter(item => !item.archived);
  const sectionCategory = categorySections[section];
  const activeCategories = sectionCategory ? [sectionCategory] : categoryOptions.filter(item => categoryIds.includes(item.id)).map(item => item.id);
  const scopeNames = activeCategories.map(id => t(catalogCategories.find(item => item.id === id)?.name ?? id)).join(language==='es'?' o ':' or ');
  const hasSearch = Boolean(query.trim());
  const searchMode=projectSearchMode(query);
  const DirectoryHeading = hasSearch ? 'h1' : 'h2';
  const directoryKey = [section, activeCategories.join(','), query.trim().toLowerCase(), directorySort].join('|');
  const pageSize=directoryPageSize(density??(wide?4:2),directoryView);
  const storefront = useMemo(()=>projects.filter(storefrontReady),[projects]);
  const scopeSaved=section==='library'?saved:undefined;
  const relevance=useMemo(()=>rankDiscoveryProjects(storefront,{query,language,categories:activeCategories,savedIds:scopeSaved,sort:'relevance'}),[storefront,query,language,activeCategories.join(','),scopeSaved]);
  const ranked=useMemo(()=>directorySort==='relevance'?relevance:sortDiscoveryMatches(relevance,directorySort),[relevance,directorySort]);
  const page=paginateDiscoveryProjects(ranked,{page:directoryPaging.key===directoryKey?(directoryPaging.anchor?pageForItem(directoryPaging.anchor,pageSize):directoryPaging.page):1,pageSize});

  const [arrivalClock,setArrivalClock] = useState(initialNow??0);
  useEffect(()=>{
    const clock=()=>setArrivalClock(Date.now());
    clock();const interval=window.setInterval(clock,30_000);
    window.addEventListener('focus',clock);
    return()=>{clearInterval(interval);window.removeEventListener('focus',clock);};
  },[]);
  const latest = useMemo(()=>homepageRecentProjects(storefront,arrivalClock),[storefront,arrivalClock]);
  const isSearchScoped = section === 'library' || activeCategories.length > 0;
  const searchScope = scopeNames || t(section === 'library' ? 'your library' : 'all projects');
  const suggestions=hasSearch&&!maintenance?relevance.slice(0,5):[];
  const matchesOutsideScope = hasSearch && isSearchScoped ? searchProjects(storefront, { query, language }).length - page.total : 0;
  const isDirectory = !['studio', 'review', 'claim', 'account', 'activity', 'profile', 'member', 'control'].includes(section);
  useEffect(()=>{
    if(!isDirectory)return;
    const timer=window.setInterval(()=>{if(document.visibilityState==='visible')void refreshCatalog();},60_000);
    return()=>window.clearInterval(timer);
  },[isDirectory]);
  const featuredProjects = useMemo(()=>orderedSpotlights(storefront),[storefront]);
  const ecosystemBuilder=storefront.find(p=>p.id==='fomo4nft');
  const discoveryLanding=section==='discover'&&!hasSearch&&!activeCategories.length;
  const discoveryWidgets=useDiscoveryWidgetOrder();
  const publicPaused=maintenance&&!['account','control'].includes(section);
  useEffect(()=>{if(section==='control')setControlOpened(true);},[section]);
  const showDiscovery=discoveryLanding&&!selected&&!maintenance&&(catalogLoaded||catalogError)&&!directoryOpen;
  const opening=discoveryLanding&&!selected&&!maintenance&&!directoryOpen&&!catalogLoaded&&!catalogError&&catalogSeeded;
  const [viewed,setViewed]=useState<string>();
  const viewedId=openProjectId??(showDiscovery?viewed:undefined);
  const floors=useDirectoryFloors(section!=='library'&&(isDirectory||!!openProjectId)&&!maintenance);
  const {floorFor,offerFor}=floors;
  const visibleCardIds=page.items.map(project=>project.id).join('|');
  useEffect(()=>{
    if(section!=='discover'||selected||sessionStatus!=='ready'||session.isAdmin||maintenance||!('IntersectionObserver' in window))return;
    const observer=new IntersectionObserver(entries=>{
      for(const entry of entries){
        if(entry.intersectionRatio<0.5||document.visibilityState!=='visible')continue;
        const projectId=(entry.target as HTMLElement).dataset.metricProject;
        if(projectId){recordSiteMetric('impression',projectId);observer.unobserve(entry.target);}
      }
    },{threshold:0.5});
    const observe=()=>document.querySelectorAll('[data-metric-project]').forEach(el=>{observer.unobserve(el);observer.observe(el);});
    observe();document.addEventListener('visibilitychange',observe);
    return ()=>{observer.disconnect();document.removeEventListener('visibilitychange',observe);};
  },[section,selected,visibleCardIds,sessionStatus,session.isAdmin,maintenance]);
  useEffect(()=>{if(sessionStatus==='ready'&&!session.isAdmin&&!maintenance)recordSiteMetric('visit');},[sessionStatus,session.isAdmin,maintenance]);
  useEffect(()=>{if(viewedId&&sessionStatus==='ready'&&!session.isAdmin&&!maintenance)recordSiteMetric('project_view',viewedId);},[viewedId,sessionStatus,session.isAdmin,maintenance]);
  useEffect(()=>{if(maintenance){setSelected(null);setClaimProject(null);}},[maintenance,selected,claimProject]);
  const followAccount=sessionStatus==='ready'&&session.authenticated&&session.emailVerified!==false&&!session.suspended?session.userId:null;
  const recentScope=!maintenance&&sessionStatus==='ready'?(session.authenticated?(followAccount?'account:'+followAccount:null):'guest'):null;
  const recent=useRecentProjects(recentScope,viewedId,section==='library'||showDiscovery,storefront);
  const libraryVisits=useRef(new Map<string,LibraryVisit>());
  useEffect(()=>{if(section!=='library')libraryVisits.current.clear();},[section]);
  function libraryVisit(){
    const key=followAccount?'account:'+followAccount:'device';
    const existing=libraryVisits.current.get(key);
    if(existing)return existing;
    const visit:LibraryVisit={marked:false};
    libraryVisits.current.set(key,visit);
    return visit;
  }
  const savedProjects = saved.map(id => projects.find(project => project.id === id)).filter(Boolean) as Project[];
  const unavailableSaved = catalogLoaded && !catalogError ? saved.filter(id => !projects.some(project => project.id === id)) : [];
  const returnTo = selected ? projectUrl(selected) + (showcaseTab === 'updates' ? '#updates' : '') : section === 'member' && memberHandle ? '/u/' + encodeURIComponent(memberHandle) : path('/#' + (claimProject ? 'claim/' + encodeURIComponent(claimProject.id) : section));
  const enrichment = useMemo(() => selected ? enrichProject(selected) : null, [selected]);
  const enhancedLayout = Boolean(selected && enrichment && (selected.presentation || enrichment.hasVerifiedEvidence || selected.source === 'community' || selected.contentOrigin));
  const aboutCopy = enhancedLayout ? enrichment?.shortDescription : selected?.description;
  const uniqueLinks = enrichment?.destinations ?? [];
  const selectedExperiences = uniqueLinks.filter(isExperience);
  const selectedCommunity = uniqueLinks.filter(link => !selectedExperiences.includes(link)
    && !selected?.collections?.some(collection => collection.url === link.url)
    && !(link.url === selected?.launchUrl && uniqueLinks.length === 1 && !link.image));
  const personalCategories=new Set(savedProjects.flatMap(p=>storefrontReady(p)&&p.classification?[p.classification.primary,...p.classification.secondary]:[]));
  const categoryOverlap=(p:Project)=>p.classification?[p.classification.primary,...p.classification.secondary].filter(c=>personalCategories.has(c)).length:0;
  const personalProjects=personalCategories.size?storefront.filter(p=>!saved.includes(p.id)&&categoryOverlap(p)>0).sort((a,b)=>categoryOverlap(b)-categoryOverlap(a)||a.name.localeCompare(b.name)).slice(0,3):[];
  const recommendations=personalProjects.flatMap(project=>{
    const category=project.classification;
    const match=category&&[category.primary,...category.secondary].find(id=>personalCategories.has(id));
    return category&&match?[{project,category:category.labels[match]??match}]:[];
  });
  const selectedCategories=new Set(selected?.classification?[selected.classification.primary,...selected.classification.secondary]:[]);
  const overlap=(p:Project)=>p.classification&&selected?.classification
    ?[p.classification.primary,...p.classification.secondary].filter(id=>selectedCategories.has(id)):[];
  const sharedCategories=(p:Project)=>p.classification&&selected?.classification?overlap(p).length:Number(p.category===selected?.category);
  const relatedProjects = selected ? storefront.filter(project => project.id !== selected.id&&sharedCategories(project)>0).sort((a, b) => sharedCategories(b)-sharedCategories(a) || a.name.localeCompare(b.name)).slice(0, 3) : [];
  const reviewedDestinations=new Set(selected?.links.map(l=>l.url.replace(/\/$/,''))??[]);
  const connections=selected?storefront.filter(p=>p.id!==selected.id&&[p.website,p.launchUrl,...(p.collections??[]).map(c=>c.url)]
    .some(url=>url&&reviewedDestinations.has(url.replace(/\/$/,'')))).slice(0,3):[];
  const titles: Record<string, { eyebrow: string; title: string; description: string }> = {
    discover: { eyebrow: 'LESS SEARCHING. MORE EXPLORING.', title: 'Your ecosystem. All together.', description: 'Explore Robinhood Chain projects, games, and apps. Save your favorites to your library.' },
    library: { eyebrow: 'MAKE YOURSELF AT HOME', title: 'Your library', description: 'Your projects, games, and tools. Ready when you are.' },
    games: { eyebrow: 'FIND YOUR NEXT SESSION', title: 'Press play. Meet a new world.', description: 'Games from independent communities, launched from one place.' },
    music: { eyebrow: 'A SPACE FOR CREATORS', title: 'Something worth listening to.', description: 'A home for music experiences from independent creators.' },
    tools: { eyebrow: 'BUILT FOR THE CURIOUS', title: 'Find your next favorite tool.', description: 'Creative software and useful apps from ecosystem builders.' },
  };
  const heading = sectionCategory && catalogCategories !== legacyCategories
    ? {eyebrow:'PROJECT DIRECTORY', title:scopeNames, description:'Explore projects in this category.'}
    : titles[section] || titles.discover;
  const visibleNavItems = navItems.flatMap(item => {
    const id = categorySections[item.id];
    if (!id) return [item];
    const category = categoryOptions.find(option => option.id === id);
    return category ? [{...item,label:category.name}] : [];
  });
  const toastNode = toast ? (<div className="toast" role="status"><span className="toast-check"><Check size={16} /></span>{t(toast)}<button onClick={() => setToast('')} aria-label={t("Dismiss notification")}><X size={15} /></button></div>) : null;
  const pageNumbers = Array.from({length: page.pageCount}, (_, index) => index + 1).filter(number => number === 1 || number === page.pageCount || Math.abs(number - page.page) <= 1);
  function changePage(next: number) {
    setDirectoryPaging({ key: directoryKey, page: next, anchor:(next-1)*pageSize+1 });
    focusDirectory();
  }

  const attribution=selected&&storefrontReady(selected)?reviewedProjectHandle(selected):'';
  const profileJumps=[
    {id:'project-about',label:'About'},
    ...(selectedExperiences.length?[{id:'experience-heading',label:'Experiences'}]:[]),
    ...(selectedCommunity.length?[{id:'destination-heading',label:'Project links'}]:[]),
    ...(selected?.collections?.length?[{id:'collection-heading',label:'Collections'}]:[]),
  ];

  const ecosystemProfile=!!selected&&(selected.id==='lammbs'||Boolean(selected.collections?.length&&selectedExperiences.length));
  const showcase = selected && enrichment && !maintenance && <div data-profile-kind={profileKind(selected,selectedExperiences.length)} className={'detail-inner premium-profile' + (enhancedLayout ? ' enriched-project' : '')} onClickCapture={event=>{const anchor=(event.target as Element).closest<HTMLAnchorElement>('a[href]');if(anchor&&selected&&!session.isAdmin&&!maintenance){try{const target=new URL(anchor.href);if(target.origin!==window.location.origin && target.protocol==='https:' && !anchor.closest('.showcase-share-actions'))recordSiteMetric('outbound',selected.id,target.hostname);}catch{}}}} style={{ '--project-accent': projectCardAccent(selected,false) } as React.CSSProperties}>
        <ShowcaseHero project={selected} enrichment={enrichment} experiences={selectedExperiences} logo={<ProjectLogo project={selected}/>} onBack={closeProject} standalone={standaloneShowcase}/>
        <div className="detail-body showcase-body">
          {!storefrontReady(selected)&&<aside className="showcase-radar-note"><Radio size={18} aria-hidden="true"/><span>{t("Mint Radar discovery. Artwork and project details are still being reviewed.")}</span><a href={path('/mint-radar')}>{t("Open Mint Radar")} <ArrowUpRight size={14} aria-hidden="true"/></a></aside>}
          {selected.classification && selected.classification.secondary.length > 0 && <ul className="showcase-secondary-categories" aria-label={t("Additional project categories")}>{projectCategoryLabels(selected).slice(1).map(label => <li key={label}>{t(label)}</li>)}</ul>}
          <div className="showcase-actionbar">
            <a className="button button-lime showcase-launch" href={selected.launchUrl} target="_top" rel="noopener noreferrer">{t(selected.presentation?.labels?.[selected.launchUrl] || (selected.launchUrl === selected.officialXProfile ? 'Visit on X' : selected.launchLabel))} <ArrowUpRight size={18} /></a>
            <LinkOptions href={selected.launchUrl} label={t('Link to {project}').replace('{project}',selected.name)} onOpen={setDestination} />
            <button className={'button button-outline detail-save ' + (saved.includes(selected.id) ? 'is-saved' : '')} disabled={!library.canSave} onClick={() => void toggleSave(selected)} aria-pressed={saved.includes(selected.id)}>{saved.includes(selected.id) ? <Check size={16} /> : <Bookmark size={16} />}{saved.includes(selected.id) ? t("In your library") : t("Save project")}</button>
            <button className="button button-outline showcase-share" onClick={() => void shareProject(selected)}><Share2 size={16} /><span>{t("Share")}</span></button>
          </div>

          <p className="showcase-launch-context"><ArrowUpRight size={13} aria-hidden="true"/>{t('Opens on')} <span>{domain(selected.launchUrl)}</span></p>
          {isGuest&&saved.includes(selected.id)&&<button type="button" className="text-link profile-library-link" onClick={()=>go('library')}>{t('Open my library')} <ArrowRight size={15} aria-hidden="true"/></button>}
          <ProjectFollow key={JSON.stringify([selected.id,followAccount])} id={selected.id} account={followAccount} canSignIn={sessionStatus==='ready'&&!session.authenticated} signIn={signInHref(projectUrl(selected))}/>
          <div className="showcase-columns">
            <div className="showcase-main">
              <div className="showcase-tabs" role="tablist" aria-label={t("Project sections")} onKeyDown={event => {
                if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
                event.preventDefault();
                const next = event.key === 'Home' ? 'overview' : event.key === 'End' ? 'updates' : showcaseTab === 'overview' ? 'updates' : 'overview';
                chooseShowcaseTab(next);
                event.currentTarget.querySelector<HTMLButtonElement>('#project-tab-' + next)?.focus();
              }}><button type="button" role="tab" id="project-tab-overview" aria-selected={showcaseTab === 'overview'} aria-controls="project-panel-overview" tabIndex={showcaseTab === 'overview' ? 0 : -1} onClick={() => chooseShowcaseTab('overview')}><Compass size={15} /> {t("Overview")}</button><button type="button" role="tab" id="project-tab-updates" aria-selected={showcaseTab === 'updates'} aria-controls="project-panel-updates" tabIndex={showcaseTab === 'updates' ? 0 : -1} onClick={() => chooseShowcaseTab('updates')}><Megaphone size={15} /> {t("Updates")}</button></div>
              <div className="showcase-panel" id="project-panel-overview" role="tabpanel" aria-labelledby="project-tab-overview" hidden={showcaseTab !== 'overview'}>
              {profileJumps.length>1&&<nav className={'profile-jumps'+(ecosystemProfile?' premium-ecosystem-jumps':'')} aria-label={t(ecosystemProfile?'Creator ecosystem':'On this profile')}>
                {ecosystemProfile&&<span>{t('Creator ecosystem')}</span>}
                {profileJumps.map(item=><button type="button" key={item.id} onClick={event=>{
                  const destination=event.currentTarget.closest('.showcase-panel')?.querySelector<HTMLElement>('#'+item.id);
                  destination?.focus({preventScroll:true});destination?.scrollIntoView({block:'start',behavior:'instant'});
                }}>{t(item.label)}</button>)}
              </nav>}
              <section className="showcase-about" aria-labelledby="project-about"><div className="showcase-section-heading"><h3 id="project-about" tabIndex={-1}>{t("About {project}").replace("{project}",selected.name)}</h3><span className="showcase-listing">{selected.claimed ? <><Check size={12} /> {t("Builder claimed")}</> : t(!storefrontReady(selected)?'Mint Radar discovery':selected.source === 'curated' ? 'Curated by RMT' : 'Community listing')}</span></div>{aboutCopy && <p className="detail-description" lang={language==='es'&&!translatedProjectCopy(selected,'description')?'en':undefined}>{language==='es'?translatedProjectCopy(selected,'description')??aboutCopy:aboutCopy}</p>}
                {!aboutCopy&&<p className="detail-description">{t('No project description has been published.')}</p>}
                {attribution&&<a className="profile-attribution" href={'https://x.com/'+attribution} target="_top" rel="noopener noreferrer">
                 <span>{t('Reviewed X attribution')}</span><strong>@{attribution}</strong><ArrowUpRight size={14} aria-hidden="true"/>
                </a>}
              </section>
              {enhancedLayout ? <ShowcaseExperiences items={selectedExperiences} intro={enrichment.experienceIntro} onOptions={setDestination}/> : selectedExperiences.length > 0 && <section className="showcase-destinations" aria-labelledby="experience-heading"><div className="showcase-section-heading"><h3 id="experience-heading" tabIndex={-1}>{t("Things to try")}</h3><span>{selectedExperiences.length} {selectedExperiences.length === 1 ? t("experience") : t("experiences")}</span></div><div className="destination-list">{selectedExperiences.map(link => <div className="destination-entry experience-entry" key={link.url}><a href={link.url} target="_top" rel="noopener noreferrer" className="destination"><ExperienceSymbol link={link} /><span><strong>{link.label}</strong><small>{link.type || domain(link.url)}</small></span><ArrowUpRight size={18} /></a><LinkOptions href={link.url} label={link.label} onOpen={setDestination} /></div>)}</div></section>}
              {selectedCommunity.length > 0 && <section className="showcase-destinations" aria-labelledby="destination-heading"><div className="showcase-section-heading"><h3 id="destination-heading" tabIndex={-1}>{t("Project links")}</h3><span>{selectedCommunity.length} {selectedCommunity.length === 1 ? t("destination") : t("destinations")}</span></div>{enhancedLayout && language==='en' && enrichment.communityIntro && <p className="enriched-intro">{enrichment.communityIntro}</p>}<div className="destination-list">{selectedCommunity.map(link => <div className="destination-entry" key={link.url}><a href={link.url} target="_top" rel="noopener noreferrer" className="destination"><span className="destination-symbol">{link.image ? <img src={link.image} alt={link.alt || ''} loading="lazy" decoding="async"/> : /social/i.test(link.type || '') ? <span className="destination-x">𝕏</span> : /collection|explore/i.test(link.type || '') ? <Layers3 size={19} /> : <Compass size={19} />}</span><span><strong>{link.label}</strong><small>{domain(link.url)}{link.type && <span> · {t(link.type)}</span>}</small>{enhancedLayout&&link.copy&&<small lang={language==='es'?'en':undefined}>{link.copy}</small>}</span><ArrowUpRight size={18} /></a><LinkOptions href={link.url} label={link.label} onOpen={setDestination} /></div>)}</div></section>}
              {!!selected.collections?.length && <section className="collections-section" aria-labelledby="collection-heading"><div className="showcase-section-heading"><h3 id="collection-heading" tabIndex={-1}>{t("The collections")}</h3><span><Layers3 size={13} /> {selected.collections.length}</span></div><div className="collection-list">{selected.collections.map((collection, index) => <div className="collection-entry" key={collection.url}><a className="collection-link" href={collection.url} target="_top" rel="noopener noreferrer">{selected.presentation?.supporting?.[collection.url] ? <img className="enriched-collection-art" src={selected.presentation.supporting[collection.url]} alt="" loading="lazy" decoding="async"/> : <span className="collection-index">{String(index + 1).padStart(2, '0')}</span>}<span><strong>{selected.presentation?.labels?.[collection.url] || collection.name}</strong><small>{domain(collection.url)} · {collection.chain || t("Collection")} · {t(collection.relationship || (index === 0 ? 'Primary collection' : 'Related collection'))}</small></span><ArrowUpRight size={16} /></a><LinkOptions href={collection.url} label={selected.presentation?.labels?.[collection.url] || collection.name} onOpen={setDestination} /></div>)}</div><p className="collection-footnote">{t("Grouped using links published by the project or its creator.")}</p></section>}
              <ProjectMediaArchive key={selected.id} project={selected} destinations={uniqueLinks}/>
              {showcaseTab === 'overview' && <ProjectIntelligence key={selected.id} project={selected} floor={floorFor(selected.id)} offer={trackedMarketIds.has(selected.id)?offerFor(selected.id):undefined}
                connections={connections.map(p=>({name:p.name,href:projectUrl(p)}))}
                onUpdates={()=>{chooseShowcaseTab('updates');requestAnimationFrame(()=>document.getElementById('project-tab-updates')?.focus());}}/>}
              </div>
              <div className="showcase-panel" id="project-panel-updates" role="tabpanel" aria-labelledby="project-tab-updates" hidden={showcaseTab !== 'updates'}>
                <DeferredProjectUpdates active={showcaseTab==='updates'} key={selected.id} project={selected} onBuilder={() => selected.claimed ? openProjectManagement(selected.id) : startClaim(selected)}/>
              </div>
            </div>
            <aside className="showcase-sidebar" aria-label={t("Share this project")}>
              <ProjectBuilders key={selected.id} projectId={selected.id} />
              <section className="showcase-share-card">
                <h3>{t("Share")} {selected.name}</h3>
                <div className="project-share-preview"><img src={projectSocialImagePath(selected)} alt={t('Share card for {project}').replace('{project}',selected.name)} loading="lazy" />{!enhancedLayout && <div><small>RMTLAUNCH.FUN</small><strong>{selected.name} {t("on RMT")}</strong></div>}</div>
                <div className="showcase-share-actions"><button className="button button-outline" onClick={() => {measureShare(selected,'copy');void copyLink(projectShareUrl(selected, language, showcaseTab), 'Project link copied. Ready to share.');}}><Copy size={14} /> {t("Copy link")}</button><a className="button button-outline" onClick={()=>measureShare(selected,'x')} href={projectXIntentUrl(selected, language, showcaseTab)} target="_blank" rel="noopener noreferrer" aria-label={t('Share {project} on X').replace('{project}',selected.name)}><span className="share-x">𝕏</span> {t("Post")}</a></div>
              </section>
            </aside>
          </div>
          <div className="detail-note"><ArrowUpRight size={15} /><p>{t("Experiences open on their creators’ sites. Access requirements vary.")} {selected.claimed ? t("Project ownership has been reviewed by RMT.") : t("This listing uses public project pages and is waiting for its builder to claim it.")}</p></div>
          <div className="detail-claim-row"><div className="showcase-builder-icon"><Terminal size={21} /></div><div><strong>{selected.claimed ? t("Project management") : t('Do you build {project}?').replace('{project}',selected.name)}</strong><p>{selected.claimed ? t("Manage your listing and share project updates in Builder Studio.") : t("Claim this listing for free. RMT reviews ownership before granting edit access.")}</p></div><button className="button button-outline" onClick={() => selected.claimed ? openProjectManagement(selected.id) : startClaim(selected)}>{selected.claimed ? t("Builder Studio") : t("Claim this project")} <ArrowUpRight size={15} /></button></div>
          {relatedProjects.length > 0 && <section className="showcase-related" aria-labelledby="related-heading"><div className="showcase-section-heading"><h3 id="related-heading">{t("Keep exploring")}</h3><Compass size={15} /></div><div className="related-projects">{relatedProjects.map(project => <a className="related-project" key={project.id} href={projectUrl(project)} onClick={event => followPublicLink(event, () => openProject(project))}><span className="related-project-art"><Cover project={project} /></span><span><strong>{project.name}</strong><small>{t(project.classification?.labels[overlap(project)[0]]??project.category)}</small></span><ArrowUpRight size={15} /></a>)}</div></section>}
        </div>
        {toastNode}
      </div>;

  return <div className="hub">
    <a className="skip-link" inert={mobileMenu} href="#main-content">{t("Skip to content")}</a>
    <aside id="main-navigation" ref={navigation} className={'sidebar ' + (mobileMenu ? 'sidebar-open' : '')} aria-label={t("Main navigation")}>
      {mobileMenu && <button className="drawer-close" onClick={() => setMobileMenu(false)} aria-label={t("Close navigation")}><X size={19} /></button>}
      <button className="brand" onClick={() => go('discover')} aria-label={t("RMT home")}>
        <img className="brand-icon" src="/icons/rmt-mark-v5.png" alt="" width="37" height="37" />
        <span className="brand-word">RMT<span className="brand-dot">.</span></span>

      </button>
      <div className="nav-caption">{t("YOUR SPACE")}</div>
      <nav>
        {visibleNavItems.map(({ id, label, icon: Icon }) => <button key={id} className={'nav-item ' + (section === id ? 'nav-active' : '')} onClick={() => go(id)} aria-current={section === id ? 'page' : undefined}>
          <Icon size={19} strokeWidth={1.8} /><span>{t(label)}</span>
          {id === 'library' && savedProjects.length > 0 && <span className="nav-count">{savedProjects.length}</span>}
        </button>)}
        {!maintenance&&<a className="nav-item" href={path('/apps')}><LayoutGrid size={19} aria-hidden="true"/><span>{language==='es'?'Centro de apps':'App Center'}</span></a>}
        <a className="nav-item" href={path('/vaults')}><Landmark size={19} aria-hidden="true"/><span>{language==='es'?'Bóvedas':'Vaults'}</span></a>
        <a className="nav-item" href={path('/calendar')}><Compass size={19} strokeWidth={1.8}/><span>{t("Ecosystem calendar")}</span></a>
        <button className={'nav-item ' + (section === 'account' || section === 'profile' ? 'nav-active' : '')} onClick={() => go('account')} aria-current={section === 'account' || section === 'profile' ? 'page' : undefined}><UserRound size={19} strokeWidth={1.8} /><span>{t("My account")}</span></button>
      </nav>
      <div className="nav-divider" />
      <div className="nav-caption">{t("FOR BUILDERS")}</div>
      <button className={'nav-item ' + (section === 'studio' ? 'nav-active' : '')} onClick={() => go('studio')}><Terminal size={19} /><span>{t("Builder Studio")}</span><ArrowUpRight size={14} /></button>
      {sessionStatus === 'ready' && session.isAdmin && <button className={'nav-item ' + (section === 'review' ? 'nav-active' : '')} onClick={() => go('review')}><ShieldCheck size={19} /><span>{t("Review queue")}</span></button>}
      {sessionStatus==='ready'&&session.isAdmin&&<button className={'nav-item '+(section==='control'?'nav-active':'')} onClick={()=>go('control')}><LayoutGrid size={19}/><span>{t("Control Center")}</span></button>}
      <div className="sidebar-bottom">
        <div className="ecosystem-card"><span className="ecosystem-orbit">r</span><div><span>{t("EXPLORING")}</span><strong>{t("Robinhood ecosystem")}</strong></div><span className="status-dot" /></div>
        {!maintenance&&homeScreen.canInstall&&<button type="button" className="install-nav" onClick={event=>{setMobileMenu(false);void install(event.currentTarget);}}><ArrowDownToLine size={17} aria-hidden="true"/> {t("Add to home screen")}</button>}
        <div className="sidebar-foot"><span>{t("Independent. Community built.")}</span></div>
      </div>
    </aside>
    {mobileMenu && <button className="sidebar-scrim" aria-label={t("Close menu")} tabIndex={-1} onClick={() => setMobileMenu(false)} />}
    <div className="workspace" inert={mobileMenu}>
      <header className={'topbar'+(!standaloneShowcase&&['account','profile','studio','review','control','claim'].includes(section)?' topbar-task':'')}>
        <div className="mobile-brand"><button ref={menuTrigger} aria-expanded={mobileMenu} aria-controls="main-navigation" className="icon-button" onClick={() => setMobileMenu(!mobileMenu)} aria-label={t("Open navigation")}><Menu size={21} /></button><button className="mobile-rmt-home" onClick={() => go('discover')} aria-label={t("RMT home")}><img src="/icons/rmt-mark-v5.png" alt="" width="29" height="29" /><span className="mobile-rmt-word">RMT<span>.</span></span></button></div>
        <ProjectSearchBox inputRef={searchRef} query={query} suggestions={suggestions} enabled={!maintenance}
          onFocus={()=>void refreshCatalog()} onChange={value=>{if(!isDirectory||selected)go('discover');setQuery(value);}}
          onResults={section==='library'?()=>{}:focusDirectory} href={projectUrl} onOpen={openProject}/>
        <div className="topbar-actions"><PublicLanguageLink to={language==='es'?'en':'es'} currentPath={selected?projectUrl(selected):path('/')} /><button className="button button-small button-outline submit-project-topbar" onClick={openStudioApplication} aria-label={t("Submit a project")}><Plus size={16} /><span className="submit-label">{t("Submit a project")}</span></button>{sessionStatus === 'loading' ? <span className="topbar-account-loading" role="status" aria-label={t("Checking your account")}><LoaderCircle className="rmt-spin" size={17} /></span> : session.authenticated || sessionStatus === 'error' ? <button className="topbar-account" onClick={() => go('account')} aria-label={t("Open your RMT account")} title={session.displayName || t("My account")}><span className="topbar-account-avatar"><UserRound size={14} /></span><span>{session.displayName?.split(' ')[0] || t("Account")}</span></button> : <a className="topbar-signin" href={signInHref(returnTo)} target="_top"><UserRound size={15} /> {t("Sign in")}</a>}</div>
      </header>
      <FirebaseSessionBridge onChange={() => void refreshSession()} /><main id="main-content" tabIndex={-1} className={'main-content' + (isDirectory ? ' discovery-main' : '') + (hasSearch ? ' search-mode' : '') + (discoveryLanding&&!standaloneShowcase?' discovery-landing':'')}>
        {framedOrigin && <aside className={'embedded-view-notice' + (hasSearch ? ' embedded-view-compact' : '')} aria-label="Embedded preview navigation">
          <span className="embedded-view-icon" aria-hidden="true"><ArrowUpRight size={18} /></span>
          <div><strong>{t(hasSearch ? 'Preview' : 'A little more room to explore.')}</strong>{!hasSearch && <><p>{t("Some previews block links. Open RMT directly, or copy a destination into your browser.")}</p><small>{domain(framedOrigin)}</small></>}</div>
          <div className="embedded-view-actions"><a href={framedOrigin + returnTo} target="_top" className="button button-outline">{t("Open RMT")} <ArrowUpRight size={14} /></a><button type="button" onClick={() => void copyLink(framedOrigin + returnTo, 'RMT link copied.')} aria-label={t("Copy direct RMT link")}><Copy size={13} /> {hasSearch ? 'Copy' : t("Copy link")}</button></div>
        </aside>}
        {site.settings.notice.enabled&&<aside className='site-announcement' aria-label='RMT announcement'><Megaphone size={20}/><p>{site.settings.notice.text}</p>{site.settings.notice.linkUrl&&<a href={site.settings.notice.linkUrl} target='_top' rel='noopener noreferrer'>{site.settings.notice.linkLabel}<ArrowUpRight size={15}/></a>}</aside>}
        {session.suspended&&<div className='site-intake-notice' role='alert'><strong>Your account access is paused.</strong> You can browse the public directory. Contact RMT if you believe this is a mistake.</div>}
        {section==='studio'&&!site.settings.submissionsOpen&&<p className='site-intake-notice'>{t('New project applications are temporarily paused. Your existing projects and saved work are still available.')}</p>}
        {section==='claim'&&!site.settings.claimsOpen&&<p className='site-intake-notice'>{t('New ownership claims are temporarily paused. Your existing claim remains saved.')}</p>}
        {standaloneShowcase ? <article className="standalone-showcase" aria-labelledby="project-title">{showcase}</article> : publicPaused?<section className='site-pause'><Wrench size={34}/><h1>A little work behind the scenes.</h1><p>{site.settings.maintenance.message}</p><div className='site-pause-actions'><button className='button button-lime' onClick={()=>{void site.refresh();void refreshCatalog(true);}}>{t("Check again")} <RefreshCw size={16}/></button><button className='button button-outline' onClick={()=>go('account')}>{t("My account")} <UserRound size={16}/></button></div></section>:isDirectory ? <>
          {opening?<DiscoveryOpening projects={storefront} es={language==='es'}/>:showDiscovery?<Suspense fallback={<DiscoveryOpening projects={storefront} es={language==='es'}/>}><DiscoveryHome events={publishedEvents} recent={recent.projects} onViewed={setViewed} catalogStamp={catalogStamp} projects={storefront} floors={floors} es={language==='es'} saved={saved} toggle={p=>void toggleSave(p)} canSave={library.canSave} admin={sessionStatus==='ready'&&session.authenticated&&session.isAdmin&&!session.suspended} browse={focusDirectory} failed={catalogError} retry={()=>void refreshCatalog(true)}/></Suspense>:<>
          {section!=='library'&&!hasSearch && (
            <div className={'page-heading'+(discoveryLanding?' discovery-intro':'')}>
              <div><div className="eyebrow">{t(heading.eyebrow)}</div><h1 ref={guestHintFallback} tabIndex={-1}>{t(heading.title)}</h1><p>{t(heading.description)}</p></div>
              <div className="discovery-intro-actions">
                <button className="directory-jump" onClick={focusDirectory}>{t("Browse projects")} <span aria-hidden="true">{page.total}</span><ArrowRight size={15} aria-hidden="true"/></button>
                {discoveryLanding&&<a className="fresh-radar-link" href={path('/mint-radar')}><Radar size={16} aria-hidden="true"/><span><strong>{t("Mint Radar")}</strong><small>{t("Early discoveries and mint schedules")}</small></span></a>}
              </div>
            </div>
          )}
          {discoveryLanding&&<a className="rmt-app-entry" href={path('/ecosystem')}><ChartNoAxesCombined aria-hidden="true" size={21}/><strong>{language==='es'?'Datos del ecosistema':'Ecosystem Intelligence'}</strong><span>{language==='es'?'Mercados y red':'Markets & chain'}</span><ChevronRight aria-hidden="true" size={18}/></a>}
          {discoveryLanding&&<a className="rmt-app-entry" href={path('/apps')}><LayoutGrid aria-hidden="true" size={21}/><strong>{language==='es'?'Centro de apps':'App Center'}</strong><span>{language==='es'?'Guías sin cartera':'Wallet-free guides'}</span><ChevronRight aria-hidden="true" size={18}/></a>}
          {discoveryLanding&&<div className="mobile-refine-spotlight"><EcosystemSpotlight builder={ecosystemBuilder} href={ecosystemBuilder?projectUrl(ecosystemBuilder):undefined} onOpen={event=>{if(ecosystemBuilder)followPublicLink(event,()=>openProject(ecosystemBuilder));}}/></div>}
          {discoveryLanding&&<div className="fresh-discovery connected-fresh" aria-label={t('What’s new on RMT')}>
            {discoveryWidgets.primary.map(item=>item==='arrivals'
              ?(latest.length?<DiscoveryCarousel key={item} kind="arrivals" title={t("New to RMT")}
                action={<button className="fresh-see-all" type="button" onClick={browseNewest}>{t("See all")}<ArrowRight size={13}/></button>}
                empty={<p className="discovery-shelf-note">{t("No recent additions yet.")}</p>}
                slides={latest.map(project=>({id:project.id,content:<a className="fresh-card fresh-project" href={projectUrl(project)} aria-label={t("Explore")+' '+project.name} onClick={event=>followPublicLink(event,()=>openProject(project))}>
                  <div className="fresh-art" aria-hidden="true"><Cover project={project} thumbnail/></div>
                  <span className="fresh-card-copy"><strong>{project.name}</strong><small>{t(projectCategoryLabels(project)[0])}</small></span><ArrowUpRight size={14} aria-hidden="true"/>
                </a>}))}/>:null)
              :<UpcomingProjectEvents key={item} projects={storefront} widget initialNow={initialNow} published={publishedEvents}/>)}
          </div>}
          {discoveryLanding&&!selected&&page.total>0&&shouldShowGuestHint({dismissed:guestHintDismissed,guest:isGuest,savedCount:saved.length,canSave:library.canSave})&&
            <aside className="guest-save-hint" aria-label={t('Getting started')}>
              <Bookmark size={17} aria-hidden="true"/>
              <p><strong>{t('No account needed to save.')}</strong> {t('Use the bookmark on a project to keep it in My library.')}</p>
              <button type="button" onClick={dismissGuestHint} aria-label={t('Dismiss getting started tip')}><X size={17} aria-hidden="true"/></button>
            </aside>}
          {section === 'library' && <>
            {library.status==='ready'&&<section className="library-dashboard-shell"><LibraryDashboard visit={libraryVisit()} key={followAccount??'device'} projects={savedProjects} account={followAccount} ready query={query} recentProjects={recent.projects} recommendations={recommendations} onClearRecent={recent.clear}
              onOpen={(p,updates)=>navigateShowcase(p,updates)} onBrowse={()=>query?searchAllProjects():go('discover')}
              guest={isGuest} hasSavedReferences={saved.length>0}
              installShortcut={isGuest&&savedProjects.length>0&&homeScreen.canInstall?<button type="button" className="text-link library-engagement-link" onClick={event=>void install(event.currentTarget)}><ArrowDownToLine size={15} aria-hidden="true"/> {t('Add to home screen')}</button>:null}
              onPulse={()=>{setActivityView('saved');go('activity');}} onRemove={p=>void toggleSave(p)} canRemove={library.canSave}
              onLaunch={p=>{if(!session.isAdmin&&!maintenance)recordSiteMetric('outbound',p.id,new URL(p.launchUrl).hostname);}}
              following={!hasSearch&&followAccount?<FollowingLibrary key={followAccount} account={followAccount} projects={projects} onOpen={openProject}/>:undefined}
              status={<><LibrarySyncStatus library={library}/>{!session.authenticated&&sessionStatus==='ready'&&<a className="text-link" href={signInHref(path('/#library'))} target="_top">{t('Sign in to sync your library')}</a>}</>}/></section>}
            <SavedApps lang={language} query={query}/>
            {!hasSearch && library.pendingImportCount > 0 && <section className="library-import" aria-label="Bring device favorites into your account"><div><h3>{library.pendingImportCount} {library.pendingImportCount === 1 ? 'favorite is' : 'favorites are'} waiting on this device.</h3><p>Choose to add these browser favorites to this account. Your existing account library stays in place.</p></div><div className="library-import-actions"><button className="button button-lime" disabled={library.busy} onClick={() => void importDeviceLibrary()}>{library.busy ? <LoaderCircle size={14} className="rmt-spin" /> : <Cloud size={14} />} Add to my account</button><button disabled={library.busy} onClick={library.dismissImport}>Later</button></div></section>}
            {library.status === 'loading' && <div className="library-load-state" role="status"><LoaderCircle className="rmt-spin" size={18} /><div><strong>{t("Opening your library…")}</strong><p>{t("Checking where your favorites are saved.")}</p></div></div>}
            {library.status === 'error' && <div className="library-load-state library-load-error" role="alert"><AlertCircle size={18} /><div><strong>{t("Your library needs a reconnect.")}</strong><p>{library.error}</p></div><button className="button button-outline" onClick={() => void refreshSession()}><RefreshCw size={14} /> {t("Try again")}</button></div>}
            {!hasSearch && unavailableSaved.length > 0 && <details className="library-unavailable"><summary>{unavailableSaved.length} saved {unavailableSaved.length === 1 ? 'project is' : 'projects are'} currently unavailable</summary><p>These projects are not in the current directory. Keep them for their return, or remove a saved reference below.</p><ul>{unavailableSaved.map(id => <li key={id}><span>{t("Unavailable project")} <small>{id}</small></span><button disabled={!library.canSave} onClick={() => void removeUnavailable(id)} aria-label={'Remove unavailable saved project ' + id}>{t("Remove")} <X size={12} /></button></li>)}</ul></details>}
          </>}
          {section !== 'library' && <section ref={directoryRef} className="directory-section discovery-directory" aria-labelledby="directory-heading">
            <div className="section-heading"><div><DirectoryHeading id="directory-heading" className="directory-heading" tabIndex={-1}>{t(hasSearch ? 'Search results' : section === 'discover' ? 'Project directory' : scopeNames)}<span className="count-pill">{page.total}</span></DirectoryHeading>{!hasSearch && <p>{t("Find your people. Open something new.")}</p>}</div><MarketCurrencyControl/></div>
            <div className="browse-toolbar">
              {section === 'discover' && <DirectoryFilters categories={categoryOptions} selected={activeCategories} onApply={setCategoryIds} projects={storefront} query={query}/>}
              <div className="browse-controls"><div className="premium-modes" role="group" aria-label={t('Card presentation')}>
              {(['gallery','compact','market'] as const).map(mode=><button type="button" key={mode} aria-pressed={cardMode===mode} onClick={()=>changeDirectoryView(mode)}>{t(mode==='gallery'?'Gallery':mode==='compact'?'Compact':'Market')}</button>)}
              </div><span className="browse-result-range" aria-live="polite" aria-atomic="true">{page.total ? language==='es'?`${page.start}–${page.end} de ${page.total} proyectos`:`${page.start}–${page.end} of ${page.total} projects` : t("No projects in this view")}</span><div className="browse-options"><label className="browse-sort"><ListFilter size={14} /><span className="sr-only">{t("Sort projects")}</span><select aria-label={t("Sort projects")} value={!hasSearch&&directorySort==='relevance'?'name':directorySort} onChange={event => setDirectorySort(event.target.value as DirectorySort)}>{hasSearch&&<option value="relevance">{t('Best match')}</option>}<option value="name">{t("Name A–Z")}</option><option value="recent">{t("Newest on RMT")}</option></select><ChevronDown size={13} /></label><div className="view-switch density-switch" role="group" aria-label={t("Project layout")}>
                {([2,3,4] as const).map(columns=><button type="button" key={columns} className={directoryView==='grid'&&(density??(wide?4:2))===columns?'view-active':''} aria-label={t(columns+' columns')} aria-pressed={directoryView==='grid'&&(density??(wide?4:2))===columns} onClick={()=>changeDirectoryView(cardMode==='market'?'market':'gallery',columns)}>{columns}</button>)}
                <button type="button" className={directoryView==='list'?'view-active':''} aria-label={t("List view")} aria-pressed={directoryView==='list'} onClick={()=>changeDirectoryView('compact')}><List size={18}/></button></div></div></div>
            </div>
            {hasSearch && <div className="search-feedback"><div role="status" aria-live="polite" aria-atomic="true"><p><strong>{page.total} {t(page.total === 1 ? 'result' : 'results')}</strong> {t('for')} <q>{query.trim()}</q> {t('in')} <strong>{searchScope}</strong>.</p>{matchesOutsideScope > 0 && <span>{t(matchesOutsideScope===1?'{count} match outside this view.':'{count} matches outside this view.').replace('{count}',String(matchesOutsideScope))}</span>}</div>{isSearchScoped && page.total > 0 && <button type="button" onClick={searchAllProjects}>{t("Search all projects")} <ArrowRight size={14} /></button>}</div>}
            {catalogError && <p className="inline-notice" role="status">{t(projects.length?'Could not refresh the directory. Showing the last loaded projects.':'The directory could not be loaded. Your saved projects are unchanged.')} <button className='text-link' onClick={()=>void refreshCatalog()}>{t("Try again")}</button></p>}
            {catalogError&&!projects.length ? null : page.total ? <><div className={'project-grid browse-grid' + (directoryView === 'list' ? ' browse-list' : '')} data-view={directoryView} data-card-mode={cardMode} data-density={density??'auto'}>{page.items.map(project => {const floor=floorFor(project.id),offer=trackedMarketIds.has(project.id)?offerFor(project.id):null;
              const ratio=cardMode==='market'?offerFloorRatio(floor,offer?.observation,Date.now()):undefined;
              const primary=project.classification?.primary,marketName=marketCollectionName(project.id);
              const kind=isRadarProjectId(project.id)?'detected':primary==='nft'||(project.category==='Community'&&trackedMarketIds.has(project.id))?'collection':primary==='gaming'||project.category==='Games'?'game':primary==='apps'||project.category==='Tools'?'app':'project';
              const CardIcon=kind==='detected'?Radar:kind==='collection'?Layers3:kind==='game'?Gamepad2:kind==='app'?Wrench:Compass;
              return <article className="project-card browse-card" data-project-kind={kind} style={{'--card-accent':projectCardAccent(project,directoryView==='list'||density===4)} as React.CSSProperties} data-metric-project={section==='discover'?project.id:undefined} key={project.id}>
              <div className="project-image-button"><Cover project={project} className="directory-art" thumbnail={directoryView === 'list'||density===4} /></div>
              <div className="project-card-body"><div className="browse-card-kicker"><span><CardIcon size={13} aria-hidden="true"/>{t(kind==='detected'?'Detected collection':projectCategoryLabels(project)[0])}</span>{project.stage && project.stage !== 'live' && <span>{t(stageLabel(project.stage))}</span>}</div><div className="project-card-heading"><div className="project-name-button"><h3><a className="project-card-trigger" href={projectUrl(project)} onClick={event => followPublicLink(event, () => {if(section==='discover'&&sessionStatus==='ready'&&!session.isAdmin&&!maintenance)recordSiteMetric('discovery_click',project.id);openProject(project);})} aria-label={t('Explore') + ' ' + project.name}>{project.name}</a></h3>{(floor||offer||cardMode==='market')&&<div className="directory-market-quotes" aria-label={marketName}><span className="directory-collection-label">{marketName}</span><div className="directory-market-values">{floor?<CompactFloorQuote floor={floor} showTime={cardMode==='market'}/>:cardMode==='market'&&offer&&<span className="market-quote premium-quote-empty"><span>{t('Floor')}</span> <strong>{t('Unavailable')}</strong></span>}{offer&&<CollectionOffer offer={offer} compact showTime={cardMode==='market'}/>}</div>{ratio!==undefined&&<small className="premium-card-ratio">{t('{ratio} of floor').replace('{ratio}',formatOfferRatio(ratio,language))}</small>}{cardMode==='market'&&!offer&&!floor&&<small className="premium-quote-empty">{t('No tracked collection market')}</small>}</div>}</div></div><p lang={language==='es'&&!translatedProjectCopy(project,'tagline')?'en':undefined}>{projectCopy(project,'tagline',language)}</p><div className="project-card-footer"><span className="project-card-explore" aria-hidden="true">{t("Explore")} <ArrowUpRight size={13} /></span><span className="browse-destinations">{destinationCount(project)} {t("links")}</span><button type="button" className={'save-button ' + (saved.includes(project.id) ? 'saved' : '')} aria-label={(saved.includes(project.id)?t('Remove {project} from library'):t('Save {project} to library')).replace('{project}',project.name)} aria-pressed={saved.includes(project.id)} disabled={!library.canSave} onClick={() => void toggleSave(project)}><Bookmark size={17} fill={saved.includes(project.id) ? 'currentColor' : 'none'} /></button></div></div>
            </article>})}</div><div className="browse-pagination"><p>{t(page.pageCount > 1 ? 'A little at a time. There’s more to discover.' : 'You’re all caught up in this view.')}</p>{page.pageCount > 1 && <nav className="pagination-controls" aria-label={t("Project pages")}><button className="pagination-direction" disabled={page.page === 1} onClick={() => changePage(page.page - 1)} aria-label={t("Previous project page")}><ChevronLeft size={17} /><span>{t("Previous")}</span></button><label className="mobile-page-summary"><select aria-label={language==='es'?'Ir a la página':'Jump to page'} value={page.page} onChange={e=>changePage(Number(e.target.value))}>{Array.from({length:page.pageCount},(_,i)=><option key={i+1} value={i+1}>{i+1} / {page.pageCount}</option>)}</select><ChevronRight size={15} aria-hidden="true"/></label><div className="page-numbers">{pageNumbers.map((number, index) => <span className="page-slot" key={number}>{index > 0 && number - pageNumbers[index - 1] > 1 && <span className="page-ellipsis" aria-hidden="true">…</span>}<button className={number === page.page ? 'page-active' : ''} aria-current={number === page.page ? 'page' : undefined} aria-label={t('Project page {page}').replace('{page}',String(number))} onClick={() => changePage(number)}>{number}</button></span>)}</div><button className="pagination-direction" disabled={page.page === page.pageCount} onClick={() => changePage(page.page + 1)} aria-label={t("Next project page")}><span>{t("Next")}</span><ChevronRight size={17} /></button></nav>}</div></> : <div className="empty-state"><div className="empty-state-icon">{section === 'music' ? <Music2 size={29} /> : <Search size={29} />}</div><h3>{t(hasSearch ? (matchesOutsideScope > 0 ? 'There’s more beyond this view.' : 'No projects found.') : 'The first spot could be yours.')}</h3><p>{t(hasSearch ? (matchesOutsideScope > 0 ? 'Your search matches projects elsewhere in the directory. Open all projects to see them without changing your search.' : isSearchScoped ? 'Try a shorter name, or search all projects to look beyond your current filters.' : searchMode==='contract'?'Use the full Robinhood Chain contract address. Only reviewed contract matches appear here.':searchMode==='handle'?'Try the project’s reviewed X handle or search by name.':'Try a shorter name, a category, or a reviewed @handle.') : 'We’re opening this part of the directory to builders. Have an experience people should discover?')}</p><div className="search-empty-actions"><button className="button button-lime" onClick={() => hasSearch ? (isSearchScoped ? searchAllProjects() : (setQuery(''), searchRef.current?.focus())) : go('studio')}>{t(hasSearch ? (isSearchScoped ? 'Search all projects' : 'Clear search') : 'Submit your project')}<ArrowRight size={16} /></button>{hasSearch&&!isSearchScoped&&<a className="button button-outline" href={path('/mint-radar')}>{t('Explore early discoveries in Mint Radar')}</a>}</div></div>}
          </section>}
          {discoveryLanding && <>
            <DiscoveryWidgets layout={discoveryWidgets} widgets={{
              library: <section className="saved-shelf" aria-labelledby="saved-shelf-title">
                <div className="discovery-shelf-heading"><h3 id="saved-shelf-title">{t("Your shortcuts")}</h3><button type="button" onClick={()=>go('library')}>{t("My library")} <ArrowRight size={14}/></button></div>
                {savedProjects.length?<ul className="saved-icon-rail">{savedProjects.slice(0,4).map(project=><li key={project.id}><a href={projectUrl(project)} aria-label={t('Explore')+' '+project.name} onClick={event=>followPublicLink(event,()=>openProject(project))}><div className="saved-project-icon" aria-hidden="true"><Cover project={project} thumbnail/></div><span>{project.name}</span></a></li>)}</ul>:<p className="discovery-shelf-note">{t("Save a project to keep it one tap away.")}</p>}
              </section>,
              explore: <DiscoveryEntry key={followAccount??'visitor'} account={followAccount} onActivity={()=>go('activity')}/>,
            }}/>
            <div className="storefront-discovery-signals">
              {!!recommendations.length&&<section className="discovery-pulse pulse-momentum storefront-recs" aria-label={t('Based on your saves')}>
                <div className="pulse-heading"><h2>{t('Based on your saves')}</h2></div>
                <ul>{recommendations.map(({project:p,category})=>{
                  return <li key={p.id}><a href={projectUrl(p)} onClick={event=>followPublicLink(event,()=>openProject(p))}>
                    <div className="fresh-art" aria-hidden="true"><Cover project={p} thumbnail/></div>
                    <div className="storefront-rec-label"><strong>{p.name}</strong><small>{t(category)}</small></div>
                    <ArrowUpRight size={14} aria-hidden="true"/>
                  </a></li>;
                })}</ul>
              </section>}
              <DiscoveryMomentum projects={storefront} marketEnabled={marketEnabled}/>
            </div>
            {PUBLIC_SPONSORSHIPS_ENABLED && <SponsoredPlacements/>}
          </>}
          {discoveryLanding&&<BuilderInvitation submissionsOpen={site.settings.submissionsOpen} claimsOpen={site.settings.claimsOpen}
            onSubmit={openStudioApplication} onFind={findBuilderProject}/>}
          <footer className="content-footer"><span>{t("RMT is an independent directory. Listings don’t imply a partnership.")}</span><button onClick={() => go('studio')}>{t("Built something? Let’s see it.")} <ArrowUpRight size={12} /></button></footer>
          </>}
        </> : section === 'activity' ? <ActivityFeed deviceIds={followAccount?[]:saved} requestedView={activityView} onView={setActivityView} key={followAccount ?? 'visitor'} account={followAccount} signIn={signInHref(path('/#activity'))} onProject={openActivityProject} onBuilder={()=>openProjectManagement()} onProfile={() => go('profile')} />
        : section === 'member' && memberHandle ? <PublicProfilePage key={memberHandle} handle={memberHandle} initialProfile={profileSeed} onHome={() => go('discover')} onCopy={copyLink} />
        : section === 'account' ? <Account session={sessionStatus === 'ready' ? session : emptySession} sessionStatus={sessionStatus} library={library} onRetrySession={() => void refreshSession()} onToast={notify} onReview={() => go('review')} onProfile={() => go('profile')} onControl={()=>go('control')} /> : section==='control'?null:<>
          {sessionStatus !== 'ready' && <div className={'library-load-state ' + (sessionStatus === 'error' ? 'library-load-error' : '')} role="status">{sessionStatus === 'loading' ? <LoaderCircle className="rmt-spin" size={18} /> : <AlertCircle size={18} />}<div><strong>{t(sessionStatus === 'loading' ? "Checking your account…" : "Your account needs a reconnect.")}</strong><p>{t("Your private workspace opens after your account is checked.")}</p></div>{sessionStatus === 'error' && <button className="button button-outline" onClick={() => void refreshSession()}><RefreshCw size={14} /> {t("Try again")}</button>}</div>}
          <div className="private-workspace" key={session.userId || 'guest'} hidden={sessionStatus !== 'ready'} inert={sessionStatus !== 'ready'}>{section === 'profile' ? <ProfileEditor session={session} onToast={notify} onRetrySession={() => void refreshSession()} /> : section === 'studio' ? <Studio catalogCategories={catalogCategories===legacyCategories?undefined:catalogCategories} session={session} onToast={notify} /> : section === 'claim' && claimProject ? <ClaimProject key={claimProject.id} project={claimProject} session={session} onToast={notify} onClose={() => { go('discover'); openProject(claimProject); }} /> : <ReviewQueue session={session} onToast={notify} />}</div>
        </>}

        {(controlOpened||section==='control')&&<div className='admin-workspace' key={'control-'+(session.userId||'guest')} hidden={section!=='control'||sessionStatus!=='ready'} inert={section!=='control'||sessionStatus!=='ready'}><ControlCenter spotlights={featuredProjects} session={session} onToast={notify} onRetrySession={()=>void refreshSession()} onReview={()=>go('review')} onProject={(id:string)=>{const project=projects.find(p=>p.id===id);if(project)openProject(project);else notify('This project is hidden from the public directory. Manage it in Projects.');}}/></div>}
        {section==='control'&&sessionStatus!=='ready'&&<p className='inline-notice' role='status'>{sessionStatus==='loading'?'Checking your administrator access…':'Your account connection needs a refresh.'}<button className='button button-outline' onClick={()=>void refreshSession()}>{t("Check again")}</button></p>}
      </main>
    </div>
    <nav inert={mobileMenu} className="mobile-bottom" aria-label={t("Mobile navigation")}>
      {[navItems[0],{id:'vaults' as const,label:language==='es'?'Bóvedas':'Vaults',icon:Landmark},{...navItems[2],label:'Library'},navItems[1],{id:'studio' as Section,label:'Build',icon:Terminal}].map(({id,label,icon:Icon}) =>
        id==='vaults'?<a key={id} href={path('/vaults')}><Icon size={20} aria-hidden="true"/><span>{t(label)}</span></a>:
          <button key={id} aria-current={section===id?'page':undefined} className={section===id?'active':''} onClick={()=>go(id)}><Icon size={20} aria-hidden="true"/><span>{t(label)}</span></button>
      )}
    </nav>
    <dialog ref={dialogRef} className="project-dialog showcase-dialog" aria-labelledby="project-title" onCancel={event=>{event.preventDefault();closeProject();}} onClick={event => { if (event.target === event.currentTarget) closeProject(); }}>
      {!standaloneShowcase && showcase}
    </dialog>
    <dialog ref={installRef} className="install-dialog" aria-labelledby="install-title" onClose={restoreInstallFocus}
      onClick={event=>{if(event.target===event.currentTarget){const r=event.currentTarget.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)setInstallOpen(false);}}}>
      <button type="button" className="dialog-close" onClick={()=>setInstallOpen(false)} aria-label={t('Close install instructions')}><X size={20} aria-hidden="true"/></button>
      <h2 id="install-title">{t('Add RMT to your home screen')}</h2>
      <p>{t('Add RMT to your phone’s home screen for quick access to your library.')}</p>
      <p>{t(homeScreen.help==='ios'?'Open RMT in Safari. Tap Share, then “Add to Home Screen.”':'Open RMT in Chrome. Open the browser menu and choose “Install app” or “Add to Home screen.”')}</p>
      {isGuest&&<p className="small-note">{t('Guest saves stay in this browser. Signing in is optional.')}</p>}
      <button type="button" className="button button-lime" onClick={()=>setInstallOpen(false)}>{t('Got it')} <Check size={16} aria-hidden="true"/></button>
    </dialog>
    <DestinationDialog link={destination} onNavigate={link=>{const id=destination?.projectId??selected?.id;if(id&&!session.isAdmin&&!maintenance)recordSiteMetric('outbound',id,new URL(link.href).hostname);}} onClose={() => setDestination(null)} onCopy={copyLink} />
    <ManualCopyDialog value={copyFallback} onClose={() => setCopyFallback(null)} />
    {!selected && toastNode}
  </div>;
}
