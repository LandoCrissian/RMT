import {ChevronLeft} from 'lucide-react';
import {localizedPath,type PublicLanguage} from '@/lib/public-locales';

export function PublicSectionHeader({language,current,contentId,parent}:{language:PublicLanguage;current:string;contentId:string;parent?:string}){
 const es=language==='es', at=(path:string)=>localizedPath(path,language), alternate=es?'en':'es';
 return <header className="rv-top">
  <a className="rv-skip" href={'#'+contentId}>{es?'Saltar al contenido':'Skip to content'}</a>
  <a className="rv-brand" href={at('/')} aria-label={es?'Inicio de RMT':'RMT home'}><img src="/icons/rmt-mark-v5.png" width="30" height="30" alt=""/><strong>RMT<span>.</span></strong></a>
  <nav aria-label={es?'Navegación de RMT':'RMT navigation'}>
   <a href={at(parent??'/#discover')}><ChevronLeft size={16} aria-hidden="true"/>{parent?(es?'Bóvedas':'Vaults'):(es?'Descubrir':'Discover')}</a>
   <a href={localizedPath(current,alternate)} hrefLang={alternate} lang={alternate}>{es?'English':'Español'}</a>
  </nav>
 </header>;
}
