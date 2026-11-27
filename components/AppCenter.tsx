import type {Metadata} from 'next';
import {ArrowLeft,ArrowRight,ArrowUpRight,Check,ChevronRight,Layers,ShieldCheck} from 'lucide-react';
import {notFound} from 'next/navigation';
import {appCategories,appCenterPath,findApp,listApps,parseAppCategory,reviewedExternalHref} from '@/lib/app-center';
import {appPageAlternates,localizedPath,type PublicLanguage} from '@/lib/public-locales';
import './app-center.css';

const labels={
 en:{title:'App Center',tag:'INDEPENDENT APPS',lead:'Discover tools built by the Robinhood Chain community.',all:'All applications',filter:'Browse by category',featured:'Featured app',explore:'View app profile',external:'Opens on MultiSea',empty:'No apps in this category yet.',back:'All apps',discover:'Discover',library:'My Library',studio:'Builder Studio',overview:'What you can do',about:'About this app',handoff:'External launch',open:'Open MultiSea',ref:'Referral option',openRef:'Open with referral',attribution:'The optional link sends ref=bude to MultiSea. Any referral benefit is unverified.',boundary:'Links open in a new tab. RMT doesn’t share your account or connect to your wallet.',independent:'Independent app · No partnership implied',builderTitle:'Building an app?',builderCopy:'List your project for free or manage a project you already own.',emptyFoot:'Browse all apps'},
 es:{title:'Centro de apps',tag:'APPS INDEPENDIENTES',lead:'Descubre herramientas creadas por la comunidad de Robinhood Chain.',all:'Todas las apps',filter:'Explorar por categoría',featured:'App destacada',explore:'Ver ficha de la app',external:'Se abre en MultiSea',empty:'Aún no hay apps en esta categoría.',back:'Todas las apps',discover:'Descubrir',library:'Mi biblioteca',studio:'Estudio de creadores',overview:'Qué puedes hacer',about:'Sobre esta app',handoff:'Sitio externo',open:'Abrir MultiSea',ref:'Opción de referido',openRef:'Abrir con referido',attribution:'El enlace opcional envía ref=bude a MultiSea. No se verificó ningún beneficio.',boundary:'Los enlaces se abren en otra pestaña. RMT no comparte tu cuenta ni conecta tu cartera.',independent:'App independiente · No implica una asociación',builderTitle:'¿Creas una app?',builderCopy:'Publica tu proyecto gratis o gestiona uno del que ya eres titular.',emptyFoot:'Explorar todas las apps'},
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
  <a href={localizedPath('/',lang)} className="ac-home" aria-label={lang==='es'?'Inicio de RMT':'RMT home'}><img src="/icons/rmt-mark-v5.png" width="27" height="27" alt=""/><strong className="brand-word">RMT<span className="brand-dot">.</span></strong></a>
  <nav className="ac-context" aria-label={lang==='es'?'Navegación de apps':'App navigation'}>
   <a href={localizedPath('/',lang)}>{t.discover}</a>
   <a href={appCenterPath(lang)} aria-current={slug?undefined:'page'}>{t.title}</a>
   <a href={localizedPath('/',lang)+'#library'}>{t.library}</a>
  </nav>
  <a href={swap} lang={opposite} hrefLang={opposite} className="ac-language public-language-link"><span className="public-language-label">{opposite==='es'?'Español':'English'}</span></a>
 </div></header>;
}

function Features({app,lang}:{app:NonNullable<ReturnType<typeof findApp>>;lang:PublicLanguage}){
 return <><h3>{labels[lang].overview}</h3><ul className="ac-features">{app.features.map(f=><li key={f.en}><Check size={15} aria-hidden="true"/>{f[lang]}</li>)}</ul></>;
}

export function AppCenter({lang,slug,query}:{lang:PublicLanguage;slug?:string;query?:unknown}){
 const t=labels[lang], category=parseAppCategory(query), home=appCenterPath(lang), app=slug?findApp(slug):undefined;
 if(slug&&!app)notFound();
 const apps=listApps(category), featured=category?undefined:apps[0];
 const shown=featured?apps.filter(a=>a.slug!==featured.slug):apps;
 const visibleCategories=(Object.keys(appCategories) as (keyof typeof appCategories)[]).filter(c=>listApps(c).length>0);
 const launch=app&&reviewedExternalHref(app.launchUrl,app.origin),ref=app?.referral&&reviewedExternalHref(app.referral.url,app.origin,app.referral.code);
 return <div className="ac-shell" lang={lang}>
  <a href="#ac-main" className="skip-link">{lang==='es'?'Ir al contenido':'Skip to content'}</a><AppNav lang={lang} slug={slug} category={category}/>
  <main id="ac-main" className="ac-wrap ac-main" tabIndex={-1}>
   {app?<><a className="ac-back" href={home}><ArrowLeft size={15} aria-hidden="true"/>{t.back}</a>
    <section className="ac-hero ac-detail" aria-labelledby="ac-title">
     <div className="ac-hero-copy">
      <p className="ac-eyebrow">{appCategories[app.category][lang]}</p><h1 id="ac-title">{app.name}</h1>
      <p className="ac-lead">{app.subtitle[lang]}</p><p className="ac-domain">{t.independent}</p>
     </div>
     <div className="ac-launch">
      <h2><ShieldCheck size={16} aria-hidden="true"/>{t.handoff}</h2>
      <p className="ac-host">{new URL(app.origin).hostname}</p>
      {launch&&<a className="button button-lime ac-cta" href={launch} target="_blank" rel="noopener noreferrer">{t.open}<ArrowUpRight size={16} aria-hidden="true"/></a>}
      <p className="ac-boundary">{t.boundary}</p>
      {ref&&<details className="ac-ref"><summary>{t.ref}</summary><p>{t.attribution}</p><a className="button button-outline ac-cta" href={ref} target="_blank" rel="noopener noreferrer">{t.openRef}<ArrowUpRight size={15} aria-hidden="true"/></a></details>}
     </div>
    </section>
    <section className="ac-panel ac-about" aria-labelledby="ac-about-title"><div><h2 id="ac-about-title">{t.about}</h2><p>{app.about[lang]}</p></div><div><Features app={app} lang={lang}/></div></section>
   </>:<>
    <section className="ac-intro"><p className="ac-eyebrow"><Layers size={15} aria-hidden="true"/>{t.tag}</p><h1>{t.title}</h1><p className="ac-lead">{t.lead}</p></section>
    <section className="ac-catalog" aria-label={t.filter}>
     <nav className="ac-filters" aria-label={t.filter}><a aria-current={!category?'page':undefined} href={home}>{t.all}</a>{visibleCategories.map(c=><a aria-current={category===c?'page':undefined} key={c} href={home+'?category='+c}>{appCategories[c][lang]}</a>)}</nav>
     {featured&&<article className="ac-hero" aria-labelledby="ac-featured">
      <div className="ac-hero-copy"><p className="ac-eyebrow">{t.featured} <span aria-hidden="true">/</span> {appCategories[featured.category][lang]}</p><h2 id="ac-featured">{featured.name}</h2><p className="ac-lead">{featured.subtitle[lang]}</p>
       <a className="button button-lime ac-cta" href={appCenterPath(lang,featured.slug)}>{t.explore}<ArrowRight size={17} aria-hidden="true"/></a>
      </div><div className="ac-feature-summary"><Features app={featured} lang={lang}/></div>
     </article>}
     {shown.length>0&&<ul className="ac-list">{shown.map(a=><li key={a.slug}><a href={appCenterPath(lang,a.slug)} className="ac-card"><div><strong>{a.name}</strong><p>{a.subtitle[lang]}</p><small>{appCategories[a.category][lang]} · {t.external.replace('MultiSea',a.name)}</small></div><ChevronRight size={17} aria-hidden="true"/></a></li>)}</ul>}
     {!apps.length&&<div className="ac-panel"><p>{t.empty}</p><a className="ac-back" href={home}>{t.emptyFoot}</a></div>}
    </section>
   </>}
   <aside className="ac-builder"><div><h2>{t.builderTitle}</h2><p>{t.builderCopy}</p></div><a className="button button-outline ac-cta" href={localizedPath('/',lang)+'#studio'}>{t.studio}<ArrowRight size={16} aria-hidden="true"/></a></aside>
  </main>
 </div>;
}
