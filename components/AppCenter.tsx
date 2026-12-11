import type {Metadata} from 'next';
import {ArrowLeft,ArrowRight,ArrowUpRight,ChevronRight,Layers,ShieldCheck} from 'lucide-react';
import {notFound} from 'next/navigation';
import {appCategories,appCenterPath,findApp,reviewedLaunch,parseAppCategory,reviewedAppStopHref,reviewedExternalHref} from '@/lib/app-center';
import {appPageAlternates,localizedPath,type PublicLanguage} from '@/lib/public-locales';
import {appSocialMetadata} from '@/lib/app-social';
import './app-center.css';
import AppShelf,{AppGlyph} from './AppShelf';

const labels={
 en:{title:'App Center',tag:'INDEPENDENT APPS',lead:'Explore Robinhood Chain apps, block explorers, launchpads and market dashboards with wallet-free guides.',all:'All applications',filter:'Browse by category',featured:'Featured app',explore:'View app profile',external:'Opens on MultiSea',empty:'No apps in this category yet.',back:'All apps',discover:'Discover',library:'My Library',studio:'Builder Studio',overview:'Where to start',about:'The RMT guide',provider:'Provided by MultiSea',artworkBy:'Artwork: MultiSea',opens:'opens in a new tab',spotTitle:'Two places to look',handoff:'Official site',open:'Open MultiSea',ref:'Referral option',openRef:'Open with referral',attribution:'The optional link sends ref=bude to MultiSea. Any referral benefit is unverified.',boundary:'Links open in a new tab. RMT doesn’t share your account or connect to your wallet.',independent:'Independent app · No partnership implied',builderTitle:'Building an app?',builderCopy:'List your project for free or manage a project you already own.',emptyFoot:'Browse all apps'},
 es:{title:'Centro de apps',tag:'APPS INDEPENDIENTES',lead:'Explora apps, contratos, lanzamientos y mercados de Robinhood Chain con guías sin cartera.',all:'Todas las apps',filter:'Explorar por categoría',featured:'App destacada',explore:'Ver ficha de la app',external:'Se abre en MultiSea',empty:'Aún no hay apps en esta categoría.',back:'Todas las apps',discover:'Descubrir',library:'Mi biblioteca',studio:'Estudio de creadores',overview:'Por dónde empezar',about:'La guía de RMT',provider:'Servicio de MultiSea',artworkBy:'Arte: MultiSea',opens:'se abre en otra pestaña',spotTitle:'Dos lugares para explorar',handoff:'Sitio oficial',open:'Abrir MultiSea',ref:'Opción de referido',openRef:'Abrir con referido',attribution:'El enlace opcional envía ref=bude a MultiSea. No se verificó ningún beneficio.',boundary:'Los enlaces se abren en otra pestaña. RMT no comparte tu cuenta ni conecta tu cartera.',independent:'App independiente · No implica una asociación',builderTitle:'¿Creas una app?',builderCopy:'Publica tu proyecto gratis o gestiona uno del que ya eres titular.',emptyFoot:'Explorar todas las apps'},
} as const;

export function appCenterMetadata(lang:PublicLanguage,slug?:string):Metadata{
 const app=slug?findApp(slug):undefined;
 if(slug&&!app)return {robots:{index:false,follow:false}};
 const t=labels[lang];
 return {title:(app?app.name+' · ':'')+t.title+' | RMT',description:app?.subtitle[lang]??t.lead,alternates:appPageAlternates(lang,slug),...(app&&app.slug!=='multisea'?{openGraph:{title:app.name+' · RMT',description:app.subtitle[lang],url:appPageAlternates(lang,slug).canonical},twitter:{card:'summary' as const,title:app.name+' · RMT',description:app.subtitle[lang]}}:appSocialMetadata(app?.slug,lang))};
}

function AppNav({lang,slug,category}:{lang:PublicLanguage;slug?:string;category?:string}){
 const t=labels[lang], opposite=lang==='es'?'en':'es';
 const swap=appCenterPath(opposite,slug)+(category?'?category='+category:'');
 return <header className="ac-nav"><div className="ac-wrap ac-nav-row">
  <a href={localizedPath('/',lang)} className="ac-home" aria-label={lang==='es'?'Inicio de RMT':'RMT home'}><img src="/icons/rmt-mark-v5.png" width="27" height="27" alt=""/><strong className="brand-word">RMT<span className="brand-dot">.</span></strong></a>
  <nav className="ac-context" aria-label={lang==='es'?'Navegación de apps':'App navigation'}>
   <a href={localizedPath('/',lang)}>{t.discover}</a>
   <a href={appCenterPath(lang)} aria-current={slug?undefined:'page'}>{t.title}</a>
   <a href={localizedPath('/',lang)+'#library'}>{lang==='es'?'Biblioteca':t.library}</a>
  </nav>
  <a href={swap} lang={opposite} hrefLang={opposite} className="ac-language public-language-link"><span className="public-language-label">{opposite==='es'?'Español':'English'}</span></a>
 </div></header>;
}

type ListedApp=NonNullable<ReturnType<typeof findApp>>;

function AppBrandIcon({app}:{app:ListedApp}){
 return app.brand?<img className="ac-brand-icon" src={app.brand.icon} width={32} height={32} alt=""/>:<AppGlyph slug={app.slug} color={app.color}/>;
}

function AppBrandCover({app,lang}:{app:ListedApp;lang:PublicLanguage}){
 const brand=app.brand;
 if(!brand)return null;
 return <figure className="ac-cover">
  <img src={brand.banner} width={brand.width} height={brand.height} alt={brand.alt[lang]} fetchPriority="high"/>
  <figcaption>{labels[lang].artworkBy}</figcaption>
 </figure>;
}

function AppStops({app,lang}:{app:ListedApp;lang:PublicLanguage}){
 const t=labels[lang];
 const stops=app.stops.flatMap(stop=>{
  const href=reviewedAppStopHref(app,stop.id);
  return href?[{...stop,href}]:[];
 });
 if(!stops.length)return null;
 return <section className="ac-stops" aria-labelledby="ac-stops-title">
  <h3 id="ac-stops-title">{t.overview}</h3>
  <ol>{stops.map((stop,i)=><li key={stop.id}><a href={stop.href} target="_blank" rel="noopener noreferrer" className="ac-stop"
    aria-label={stop.title[lang]+' · '+t.opens} aria-describedby={'ac-stop-'+stop.id}>
    <span className="ac-stop-number" aria-hidden="true">0{i+1}</span>
    <div><strong>{stop.title[lang]}</strong><p id={'ac-stop-'+stop.id}>{stop.description[lang]}</p></div>
    <ArrowUpRight size={15} aria-hidden="true"/>
  </a></li>)}</ol>
 </section>;
}

const guides={
 blockscout:{
  en:['How to check a transaction','Find the transaction hash in the sender’s activity. Copy the public hash, never a recovery phrase.','Open Blockscout and paste the hash. If nothing appears, confirm the sender used Robinhood Chain mainnet, network 4663.','Check the status. Pending means there is no final result yet. If it failed, check the error before assuming any tokens moved.','For a token transfer, compare the token contract, recipient and amount under Token Transfers. The main “To” address may be a contract.'],
  es:['Cómo comprobar una transacción','Busca el hash en la actividad del remitente. Copia el hash público, nunca la frase de recuperación.','Pega el hash en Blockscout. Si no aparece, confirma que el envío se hizo en la red principal de Robinhood Chain, ID 4663.','Comprueba el estado. Una operación pendiente todavía no tiene resultado final. Si falló, revisa el error antes de asumir que se movieron tokens.','En Token Transfers, compara el contrato del token, el destinatario y la cantidad. La dirección del campo “To” puede ser un contrato.']
 },
 defillama:{
  en:['How to compare two protocols','Open the Robinhood Chain dashboard and pick two protocols in one category, such as lending. Keep the chain filter fixed.','Compare their TVL on the same date. A higher dollar value can reflect higher token prices even if nobody deposited more.','Look at the seven-day change for both. For exchanges, compare volume separately. A missing value means the comparison is incomplete.','Check the protocol breakdown for overlapping deposits before adding figures. TVL alone cannot tell you whether funds are safe.'],
  es:['Cómo comparar dos protocolos','Elige dos protocolos de la misma categoría, por ejemplo préstamos, y mantén el filtro de Robinhood Chain.','Compara el TVL en la misma fecha. Si sube el precio de los tokens, el valor en dólares puede crecer sin nuevos depósitos.','Consulta la variación de siete días en ambos. En mercados, compara el volumen por separado. Si falta un dato, la comparación queda incompleta.','Revisa si hay depósitos duplicados antes de sumar cifras. El TVL por sí solo no demuestra que los fondos estén seguros.']
 }
};
function Walkthrough({slug,lang}:{slug:string;lang:PublicLanguage}){
 if(slug!=='blockscout'&&slug!=='defillama')return null;
 const [title,...steps]=guides[slug][lang];
 return <section className="ac-panel ac-steps"><h2>{title}</h2><ol>{steps.map(s=><li key={s}>{s}</li>)}</ol></section>;
}

export function AppCenter({lang,slug,query}:{lang:PublicLanguage;slug?:string;query?:unknown}){
 const t=labels[lang], category=parseAppCategory(query), home=appCenterPath(lang), app=slug?findApp(slug):undefined;
 if(slug&&!app)notFound();
 const launch=app&&reviewedLaunch(app),ref=app?.referral&&reviewedExternalHref(app.referral.url,app.origin,app.referral.code);
 return <div className="ac-shell" lang={lang}>
  <a href="#ac-main" className="skip-link">{lang==='es'?'Ir al contenido':'Skip to content'}</a><AppNav lang={lang} slug={slug} category={category}/>
  <main id="ac-main" className="ac-wrap ac-main" tabIndex={-1}>
   {app?<><a className="ac-back" href={home}><ArrowLeft size={15} aria-hidden="true"/>{t.back}</a>
    <section className="ac-hero ac-detail" aria-labelledby="ac-title">
     <AppBrandCover app={app} lang={lang}/>
     <div className="ac-hero-copy">
      <p className="ac-eyebrow">{appCategories[app.category][lang]}</p><h1 id="ac-title" className="ac-name"><AppBrandIcon app={app}/>{app.name}</h1>
      <p className="ac-lead">{app.subtitle[lang]}</p><p className="ac-domain">{t.independent}</p>
     </div>
     <div className="ac-launch">
      <h2><ShieldCheck size={16} aria-hidden="true"/>{t.handoff}</h2>
      <p className="ac-host">{new URL(app.origin).hostname}</p>
      {launch&&<a className="button button-lime ac-cta" href={launch} target="_blank" rel="noopener noreferrer">{(lang==='es'?'Abrir ':'Open ')+app.name}<ArrowUpRight size={16} aria-hidden="true"/></a>}
      <p className="ac-boundary">{t.boundary}</p>
      {ref&&<details className="ac-ref"><summary>{t.ref}</summary><p>{t.attribution}</p><a className="button button-outline ac-cta" href={ref} target="_blank" rel="noopener noreferrer">{t.openRef}<ArrowUpRight size={15} aria-hidden="true"/></a></details>}
     </div>
    </section>
    <section className="ac-panel ac-guide" aria-labelledby="ac-about-title">
     <div className="ac-guide-copy"><p className="ac-eyebrow">{t.about}</p><h2 id="ac-about-title">{lang==='es'?'Primeros pasos':'Getting started'}</h2>
      <p>{app.about[lang]}</p><p className="ac-credit">{lang==='es'?'Guía de RMT · 11 dic 2026':'RMT guide · Dec 11, 2026'}</p>
     </div>{app.stops.length?<AppStops app={app} lang={lang}/>:<div className="ac-guide-copy"><p className="ac-eyebrow">{lang==='es'?'Acceso':'Access'}</p><h2>{lang==='es'?'Consulta sin cartera':'Browse without a wallet'}</h2><p>{lang==='es'?'Esta guía solo requiere consultar datos públicos. Otras funciones del sitio pueden pedir una cuenta o una firma.':'This guide uses public data. Other features on the site may require an account or a signature.'}</p></div>}
    </section>
    <Walkthrough slug={app.slug} lang={lang}/>
   </>:<>
    <AppShelf lang={lang} category={category}/>
   </>}
   {!app&&<aside className="ac-builder"><div><h2>{t.builderTitle}</h2><p>{t.builderCopy}</p></div><a className="button button-outline ac-cta" href={localizedPath('/',lang)+'#studio'}>{t.studio}<ArrowRight size={16} aria-hidden="true"/></a></aside>}
  </main>
 </div>;
}
