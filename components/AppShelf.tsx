'use client';
import SavedApps from './SavedApps';
import {useState} from 'react';
import {Blocks,ChartNoAxesCombined,Orbit,ScanSearch,ChartSpline,Network,Flame,ChartCandlestick,Activity,Search,X,BookOpen} from 'lucide-react';
import {appCategories,appCenterPath,listApps,type AppCategory} from '@/lib/app-center';
import type {PublicLanguage} from '@/lib/public-locales';

const icons:Record<string,typeof Blocks>={blockscout:Blocks,defillama:ChartNoAxesCombined,pons:Orbit,hoodscan:ScanSearch,growthepie:ChartSpline,chainlist:Network,noxa:Flame,geckoterminal:ChartCandlestick,dexscreener:Activity};
export function AppGlyph({slug,color}:{slug:string;color?:string}){
 const Icon=icons[slug]??Blocks;
 return <span className="shelf-icon" style={{color}}><Icon size={29} strokeWidth={1.7} aria-hidden="true"/></span>;
}
function BlockArt(){
 return <svg viewBox="0 0 440 220" className="block-art" fill="none" aria-hidden="true">
  <defs>
   <linearGradient id="slab" x2="0" y2="1"><stop stopColor="#ddff62"/><stop offset="1" stopColor="#84c100"/></linearGradient>
   <pattern id="plane" width="68" height="34" patternUnits="userSpaceOnUse"><path d="M0 17 34 0 68 17 34 34Z" stroke="#bbf548" opacity=".17" strokeWidth=".6"/></pattern>
  </defs>
  <rect width="440" height="220" fill="url(#plane)"/>
  <g transform="translate(218 74)">
   {[70,35,0].map(y=><g key={y} transform={'translate(0 '+y+')'} stroke="#d6ff64" strokeLinejoin="round">
    <path d="M-110 0 0 55 110 0V14L0 69 -110 14Z" fill="#233309"/>
    <path d="M0 55V69M0 55 110 0V14L0 69Z" fill="#668901"/>
    <path d="M-110 0 0 -55 110 0 0 55Z" fill={y?'#39560c':'url(#slab)'}/>
    {Array.from({length:13},(_,i)=><path key={i} d={'M'+(-102+i*8)+' '+(5+i*4)+'v7'} opacity=".45"/>)}
   </g>)}
   <g transform="matrix(1 .5 -1 .5 0 0)" stroke="#1d2b04" strokeWidth="7"><circle cx="-5" cy="-5" r="22"/><path d="M11 11 33 33"/></g>
  </g>
  <path d="M18 128 72 101 108 119M328 98 391 66M290 182 340 207 421 166" stroke="#d4ff55"/><g fill="#d4ff55">{[[18,128],[72,101],[391,66],[421,166],[340,207]].map(([x,y])=><circle key={x} cx={x} cy={y} r="3"/>)}</g>
 </svg>;
}

export default function AppShelf({lang,category}:{lang:PublicLanguage;category?:AppCategory}){
 const es=lang==='es',home=appCenterPath(lang),[q,setQ]=useState('');
 const norm=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 const apps=listApps(category).filter(a=>norm([a.name,a.subtitle[lang],a.about[lang],appCategories[a.category][lang],a.origin].join(' ')).includes(norm(q)));
 const search=es?'Busca por app o tarea':'Search apps or tasks';
 const featured=!category&&!norm(q)?apps.find(a=>a.slug==='blockscout'):undefined;
 const shown=featured?apps.filter(a=>a.slug!==featured.slug):apps;
 return <>
 <div className="shelf-head"><div><h1>{es?'Centro de apps':'App Center'}</h1><p>{es?'Explora Robinhood Chain sin conectar tu cartera.':'Explore Robinhood Chain without connecting a wallet.'}</p></div>
 <label className="shelf-search"><Search size={19}/><input type="text" aria-label={search} placeholder={search} value={q} onChange={e=>setQ(e.target.value)}/>{q&&<button onClick={()=>setQ('')} aria-label={es?'Borrar':'Clear search'}><X size={17}/></button>}</label></div>
 <nav className="shelf-filters" aria-label={es?'Categorías':'Categories'}><a href={home} aria-current={!category?'page':undefined}>{es?'Todas':'All apps'}</a>
 {(Object.keys(appCategories) as AppCategory[]).filter(c=>listApps(c).length).map(c=><a key={c} href={home+'?category='+c} aria-current={c===category?'page':undefined}>{appCategories[c][lang]}</a>)}</nav>
 {featured&&<a className="ac-intel-entry" href={(es?'/es':'')+'/ecosystem'}><ChartNoAxesCombined size={19}/>{es?'Datos del ecosistema':'Ecosystem Intelligence'} <span>→</span></a>}
 {featured&&<SavedApps lang={lang}/>}
 {featured&&<a href={appCenterPath(lang,featured.slug)} className="shelf-feature"><div><span><BookOpen size={16}/>{es?'Guía destacada':'Featured guide'}</span><h2>Blockscout</h2>
 <p>{es?'Sigue una transacción desde el envío hasta la confirmación.':'Follow a transaction from sender to confirmation.'}</p><strong>{es?'Ver guía':'View guide'}</strong></div><BlockArt/></a>}
 <div className="shelf-count"><h2>{category?appCategories[category][lang]:norm(q)?(es?'Resultados':'Results'):(es?'Más apps':'More apps')}</h2><span role="status">{shown.length} {shown.length===1?'app':'apps'}</span></div>
 <div className="shelf-grid">{shown.map(a=><a key={a.slug} href={appCenterPath(lang,a.slug)} className="shelf-tile" style={{'--accent':a.color??'#b7d6ff'} as React.CSSProperties}>
 <img className="shelf-banner" src={a.brand?.banner??'/app-art/'+a.slug+'.webp'} alt="" loading="lazy"/>
 {a.brand?<img src={a.brand.icon} width="52" height="52" alt=""/>:<AppGlyph slug={a.slug} color={a.color}/>}
 <div><small>{appCategories[a.category][lang]}</small><h3>{a.name}</h3></div><p>{a.subtitle[lang]}</p></a>)}</div>
 {!apps.length&&<div className="ac-panel"><p>{es?'No hay apps que coincidan.':'No matching apps here.'}</p><a href={home} className="ac-back">{es?'Ver todas las apps':'Browse all apps'}</a></div>}
 </>;
}
