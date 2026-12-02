import type {Metadata} from 'next';
import {ArrowUpRight,Bookmark,ChevronRight,Compass,Landmark,Radio,Terminal} from 'lucide-react';
import {localizedPath,type PublicLanguage} from '@/lib/public-locales';
import {PublicSectionHeader} from './PublicSectionHeader';
import VaultEligibilityPreview from './VaultEligibilityPreview';
import VaultStudioPreview from './VaultStudioPreview';

type View='index'|'lammbs'|'studio'|'my'|'activity';
const routes={index:'/vaults',lammbs:'/vaults/lammbs',studio:'/vaults/studio',my:'/vaults/my',activity:'/vaults/activity'};
export function vaultMetadata(language:PublicLanguage,view:View):Metadata{
 const es=language==='es',path=routes[view],origin='https://rmtlaunch.fun';
 const title=view==='lammbs'?(es?'Bóveda LAMMBs':'LAMMBs Vault'):view==='studio'?(es?'Estudio de bóvedas':'Vault Studio'):view==='my'?(es?'Mis bóvedas':'My Vaults'):view==='activity'?(es?'Actividad':'Vault Activity'):(es?'Bóvedas':'Vaults');
 const en=origin+localizedPath(path,'en'),spanish=origin+localizedPath(path,'es');
 return {title:title+' | RMT',description:es?'Vista previa de las bóvedas independientes de RMT para colecciones.':'Preview RMT’s independent vaults for collections.',alternates:{canonical:es?spanish:en,languages:{en,es:spanish,'x-default':en}}};
}
export function RmtVaults({language,view}:{language:PublicLanguage;view:View}){
 const es=language==='es', t=(en:string,spanish:string)=>es?spanish:en, path=(value:string)=>localizedPath(value,language);
 return <div className="rv-shell" lang={language}>
  <PublicSectionHeader language={language} current={routes[view]} contentId="vault-content" parent={view==='index'?undefined:'/vaults'}/>
  <main className="rv-main" id="vault-content" tabIndex={-1}>
  <nav className="rv-tabs" aria-label={t('Vault pages','Páginas de bóvedas')}>
   {[[routes.index,t('Explore','Explorar')],[routes.my,t('My Vaults','Mis bóvedas')],[routes.activity,t('Activity','Actividad')],[routes.studio,t('Studio','Estudio')]].map(([href,label])=><a key={href} href={path(href)} aria-current={href===routes[view]||(view==='lammbs'&&href===routes.index)?'page':undefined}>{label}</a>)}
  </nav>
  {view==='index'?<>
    <header className="rv-hero"><span className="rv-kicker"><Landmark size={17} aria-hidden="true"/> {t('RMT VAULTS','BÓVEDAS RMT')}</span>
     <h1>{t('Vaults','Bóvedas')}<span>.</span></h1><p>{t('Independent treasuries for the projects you follow.','Tesorerías independientes para los proyectos que sigues.')}</p>
     <span className="rv-status">{t('Preview · No deposits or claims','Vista previa · Sin depósitos ni reclamos')}</span>
    </header>
    <section aria-labelledby="rv-founder">
     <h2 id="rv-founder">{t('Founding collection','Colección fundadora')}</h2>
     <a className="rv-founder" href={path('/vaults/lammbs')}>
      <img src="/projects/lammb-character.webp" width="240" height="240" alt=""/>
      <div><strong>LAMMBs</strong><p>Genesis + The Outskirts</p><span className="rv-tag">{t('Explore vault','Explorar bóveda')} <ChevronRight size={16} aria-hidden="true"/></span></div>
     </a>
    </section>
    <section aria-labelledby="rv-build"><h2 id="rv-build">{t('For builders','Para creadores')}</h2>
     <a className="rv-studio-link" href={path('/vaults/studio')}><Terminal size={22} aria-hidden="true"/><div><strong>{t('Vault Studio','Estudio de bóvedas')}</strong><p>{t('Try your own eligibility rules and see how the 1% contribution fee works.','Prueba tus requisitos de acceso y consulta cómo funciona la comisión del 1 % sobre los aportes.')}</p></div><ChevronRight size={18} aria-hidden="true"/></a>
    </section>
   </>:view==='lammbs'?<>
    <header className="rv-hero"><span className="rv-kicker">{t('FOUNDING COLLECTION','COLECCIÓN FUNDADORA')}</span><h1>{t('LAMMBs Vault','Bóveda LAMMBs')}<span>.</span></h1>
     <p>{t('Genesis unlocks access. The Outskirts can boost a wallet’s share of funded rewards.','Genesis da acceso. The Outskirts puede aumentar la parte de una billetera en las recompensas financiadas.')}</p>
     <span className="rv-status">{t('Planned eligibility · Rewards not live','Acceso previsto · Recompensas no activas')}</span>
    </header>
    <section aria-labelledby="rv-rules"><h2 id="rv-rules">{t('How eligibility works','Cómo funciona el acceso')}</h2>
     <dl className="rv-rules"><div><dt>{t('Wallet minimum','Mínimo por billetera')}</dt><dd>5 Genesis</dd></div>
      <div><dt>{t('Outskirts pairings','Parejas de The Outskirts')}</dt><dd>{t('One Outskirts per Genesis','Un Outskirts por cada Genesis')}</dd></div>
      <div><dt>{t('Treasury balances','Saldos de tesorería')}</dt><dd>{t('Not published','No publicados')}</dd></div></dl>
    </section>
    <VaultEligibilityPreview language={language}/>
    <a className="rv-secondary" href={path('/projects/lammbs')}>{t('View the LAMMBs project','Ver el proyecto LAMMBs')} <ArrowUpRight size={16} aria-hidden="true"/></a>
   </>:view==='my'||view==='activity'?<>
    <header className="rv-hero"><h1>{view==='my'?t('My Vaults','Mis bóvedas'):t('Activity','Actividad')}<span>.</span></h1>
     <p>{view==='my'?t('Personal vaults and wallet checks are not available in this preview.','Las bóvedas personales y la verificación de billeteras no están disponibles en esta vista previa.'):t('No vault activity is published yet.','Aún no se ha publicado actividad de las bóvedas.')}</p>
    </header>
    <a className="rv-secondary" href={path(view==='my'?routes.lammbs:routes.index)}>{view==='my'?t('Preview LAMMBs eligibility','Probar el acceso de LAMMBs'):t('Explore vaults','Explorar bóvedas')} <ChevronRight size={16} aria-hidden="true"/></a>
   </>:<>
    <header className="rv-hero"><span className="rv-kicker">{t('FOR BUILDERS','PARA CREADORES')}</span><h1>{t('Vault Studio','Estudio de bóvedas')}<span>.</span></h1><p>{t('Preview the rules for your collection’s own vault. This does not create a vault or move funds.','Prueba las reglas para la bóveda de tu colección. Esta vista no crea una bóveda ni mueve fondos.')}</p></header>
    <VaultStudioPreview language={language}/>
   </>}
  </main>
  <nav className="rv-mobile" aria-label={t('Mobile navigation','Navegación móvil')}>
   {([[Compass,'/#discover',t('Discover','Descubrir')],[Landmark,'/vaults',t('Vaults','Bóvedas')],[Bookmark,'/#library',t('Library','Biblioteca')],[Radio,'/#activity',t('Activity','Actividad')],[Terminal,'/#studio',t('Build','Crear')]] as const).map(([Icon,href,label])=><a key={href} href={path(href)} aria-current={href==='/vaults'?'page':undefined}><Icon size={20} aria-hidden="true"/><span>{label}</span></a>)}
  </nav>
 </div>;
}
