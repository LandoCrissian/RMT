import type {Metadata} from 'next';
import {ArrowLeft,ArrowRight,ArrowUpRight,ChevronRight,Compass,Layers,ShieldCheck,Store} from 'lucide-react';
import {notFound} from 'next/navigation';
import {appCategories,appCenterPath,findApp,listApps,parseAppCategory,reviewedExternalHref} from '@/lib/app-center';
import {appPageAlternates,localizedPath,type PublicLanguage} from '@/lib/public-locales';
import './app-center.css';

const labels={
 en:{title:'App Center',tag:'RMT / INDEPENDENT APPS',headline:'Explore ecosystem apps.',lead:'Find tools built by independent teams. See what an app does before you open it.',all:'All applications',filter:'Browse by category',featured:'Editorial spotlight',explore:'Explore app',external:'Opens externally',empty:'No apps in this category yet.',back:'All apps',discover:'Discover',library:'My Library',studio:'Builder Studio',overview:'What you can do',about:'About this app',handoff:'External launch',open:'Open MultiSea',ref:'Open with referral',attribution:'The optional link sends ref=bude to MultiSea. Any referral benefit is unverified.',boundary:'Both links open MultiSea in a new tab. RMT does not share your account or connect to your wallet.',independent:'Independent application · No partnership implied',brand:'RMT editorial illustration',source:'Official site',builderTitle:'Building an app?',builderCopy:'Start with a free RMT project listing or manage a project you already own.',culture:'Independent by design.',emptyFoot:'Browse all apps to see what is available now.'},
 es:{title:'Centro de apps',tag:'RMT / APPS INDEPENDIENTES',headline:'Explora apps del ecosistema.',lead:'Encuentra herramientas de equipos independientes. Descubre qué ofrece cada app antes de abrirla.',all:'Todas las apps',filter:'Explorar por categoría',featured:'Selección editorial',explore:'Explorar app',external:'Se abre fuera de RMT',empty:'Aún no hay apps en esta categoría.',back:'Todas las apps',discover:'Descubrir',library:'Mi biblioteca',studio:'Estudio de creadores',overview:'Qué puedes hacer',about:'Sobre esta app',handoff:'Abrir sitio externo',open:'Abrir MultiSea',ref:'Abrir con referido',attribution:'El enlace opcional envía ref=bude a MultiSea. No se verificó ningún beneficio.',boundary:'Ambos enlaces abren MultiSea en otra pestaña. RMT no comparte tu cuenta ni conecta tu cartera.',independent:'App independiente · No implica una asociación',brand:'Ilustración editorial de RMT',source:'Sitio oficial',builderTitle:'¿Creas una app?',builderCopy:'Publica un proyecto gratis en RMT o gestiona un proyecto del que ya eres titular.',culture:'Independencia por diseño.',emptyFoot:'Explora todas las apps disponibles.'},
} as const;

export function appCenterMetadata(lang:PublicLanguage,slug?:string):Metadata{
 const app=slug?findApp(slug):undefined;
 if(slug&&!app)return {robots:{index:false,follow:false}};
 const t=labels[lang];
 return {title:(app?app.name+' · ':'')+t.title+' | RMT',description:app?.subtitle[lang]??t.lead,alternates:appPageAlternates(lang,slug)};
}

function AppNav({lang,slug,category}:{lang:PublicLanguage;slug?:string;category?:string}){
 const t=labels[lang], opposite=lang==='es'?'en':'es';
 const swap=appCenterPath(opposite,slug)+(category?'?category='+category:'');
 return <header className="ac-nav"><div className="ac-wrap ac-nav-row">
  <a href={localizedPath('/',lang)} className="ac-home" aria-label={lang==='es'?'Inicio de RMT':'RMT home'}><img src="/icons/rmt-mark-v5.png" width="29" height="29" alt=""/>RMT<span>.</span></a>
  <nav aria-label={t.title}>
   <a href={localizedPath('/',lang)}>{t.discover}</a>
   <a href={appCenterPath(lang)} aria-current={slug?undefined:'page'}>{t.title}</a>
   <a href={localizedPath('/',lang)+'#library'}>{t.library}</a>
  </nav>
  <a href={swap} lang={opposite} hrefLang={opposite} className="ac-language">{opposite==='es'?'Español':'English'}</a>
 </div></header>;
}

function Waves({label}:{label:string}){
 return <div className="ac-art" aria-hidden="true">
  <svg viewBox="0 0 580 300" preserveAspectRatio="xMidYMid slice" fill="none">
   <g stroke="#cce8a5" strokeOpacity=".58" strokeWidth="1.25">
    {Array.from({length:15},(_,i)=><path key={i} opacity={(i+8)/24} d={`M-30 ${152+i*11}C100 ${130+i*8} 100 ${25+i*10} 221 ${78+i*8}S367 ${265+i*7} 485 ${172+i*9}S551 ${116+i*9} 618 ${112+i*10}`}/>)}
   </g><circle cx="437" cy="102" r="68" stroke="#e3f7b3" strokeOpacity=".25"/><circle cx="437" cy="102" r="52" stroke="#e3f7b3" strokeOpacity=".28" strokeDasharray="1 5"/>
   <path d="M417 102h40m-20-20v40" stroke="#e3f7b3" strokeOpacity=".65"/><circle cx="437" cy="102" r="3" fill="#e3f7b3"/>
  </svg><span>{label}</span>
 </div>;
}

export function AppCenter({lang,slug,query}:{lang:PublicLanguage;slug?:string;query?:unknown}){
 const t=labels[lang], category=parseAppCategory(query), home=appCenterPath(lang), app=slug?findApp(slug):undefined;
 if(slug&&!app)notFound();
 const apps=listApps(category), all=listApps(), visibleCategories=(Object.keys(appCategories) as (keyof typeof appCategories)[]).filter(c=>listApps(c).length||c===category);
 const launch=app&&reviewedExternalHref(app.launchUrl,app.origin),ref=app?.referral&&reviewedExternalHref(app.referral.url,app.origin,app.referral.code);
 return <div className="ac-shell" lang={lang}>
  <a href="#ac-main" className="ac-skip">{lang==='es'?'Ir al contenido':'Skip to content'}</a><AppNav lang={lang} slug={slug} category={category}/>
  <main id="ac-main" className="ac-wrap ac-main" tabIndex={-1}>
   {app?<><a className="ac-back" href={home}><ArrowLeft size={15} aria-hidden="true"/>{t.back}</a>
    <div className="ac-hero ac-detail"><div className="ac-hero-copy">
     <p className="ac-eyebrow"><Store size={14} aria-hidden="true"/>{appCategories[app.category][lang]}</p><h1>{app.name}</h1>
     <p className="ac-lead">{app.subtitle[lang]}</p><p className="ac-domain">{t.independent}</p>
     {launch&&<a className="ac-button ac-primary" href={launch} target="_blank" rel="noopener noreferrer">{t.open}<ArrowUpRight size={17} aria-hidden="true"/></a>}
    </div><Waves label={t.brand}/></div>
    <div className="ac-detail-grid"><section className="ac-panel"><p className="ac-eyebrow">{t.about}</p><p className="ac-about">{app.about[lang]}</p><h2>{t.overview}</h2><ul className="ac-features">{app.features.map((f,i)=><li key={i}><ChevronRight size={15} aria-hidden="true"/>{f[lang]}</li>)}</ul></section>
    <section className="ac-panel"><p className="ac-eyebrow"><ShieldCheck size={15} aria-hidden="true"/>{t.handoff}</p><h2>{new URL(app.origin).hostname}</h2><p>{t.boundary}</p>
     {ref&&<details className="ac-ref"><summary>{t.ref}</summary><p>{t.attribution}</p><a className="ac-button ac-secondary" href={ref} target="_blank" rel="noopener noreferrer">{t.ref}<ArrowUpRight size={15} aria-hidden="true"/></a></details>}
    </section></div>
   </>:<>
    <section className="ac-intro"><p className="ac-eyebrow"><Layers size={15} aria-hidden="true"/>{t.tag}</p><h1>{t.title}</h1><p className="ac-lead">{t.lead}</p></section>
    {!category&&all[0]&&<section className="ac-hero"><div className="ac-hero-copy"><p className="ac-eyebrow">{t.featured}</p><h2>{all[0].name}</h2><p className="ac-lead">{all[0].subtitle[lang]}</p>
      <a className="ac-button ac-primary" href={appCenterPath(lang,all[0].slug)}>{t.explore}<ArrowRight size={17} aria-hidden="true"/></a>
    </div><Waves label={t.brand}/></section>}
    <section className="ac-catalog" aria-labelledby="ac-catalog-title"><h2 id="ac-catalog-title">{t.filter}</h2>
     <nav className="ac-filters" aria-label={t.filter}><a aria-current={!category?'page':undefined} href={home}>{t.all}</a>{visibleCategories.map(c=><a aria-current={category===c?'page':undefined} key={c} href={home+'?category='+c}>{appCategories[c][lang]}</a>)}</nav>
     {apps.length?<ul className="ac-list">{apps.map(a=><li key={a.slug}><a href={appCenterPath(lang,a.slug)} className="ac-card"><span className="ac-card-icon"><Store size={20} aria-hidden="true"/></span><span><strong>{a.name}</strong><small>{appCategories[a.category][lang]} · {t.external}</small></span><ArrowRight size={17} aria-hidden="true"/></a></li>)}</ul>:<div className="ac-panel"><p>{t.empty}</p><a className="ac-back" href={home}>{t.emptyFoot}</a></div>}
    </section>
   </>}
   <aside className="ac-builder"><div><h2>{t.builderTitle}</h2><p>{t.builderCopy}</p></div><a className="ac-button ac-secondary" href={localizedPath('/',lang)+'#studio'}>{t.studio}<ArrowRight size={16} aria-hidden="true"/></a></aside>
   <footer className="ac-footer"><Compass size={14} aria-hidden="true"/>{t.culture}</footer>
  </main>
 </div>;
}
