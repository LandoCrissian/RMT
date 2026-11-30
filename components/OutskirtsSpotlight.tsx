import {ArrowUpRight} from 'lucide-react';
import {outskirtsHomeArt, outskirtsPath, outskirtsTitle} from '@/lib/outskirts-playtest';
import type {PublicLanguage} from '@/lib/public-locales';
import './outskirts.css';

export function OutskirtsSpotlight({lang}:{lang:PublicLanguage}){
 const es=lang==='es';
 return <section className="outskirts-spotlight" aria-labelledby="outskirts-spotlight-title">
  <div className="outskirts-spotlight-art"><img src={outskirtsHomeArt} alt="" width="1200" height="600" fetchPriority="high"/></div>
  <div className="outskirts-spotlight-copy">
   <p className="outskirts-kicker"><span/>SPOTLIGHT <i/> {es?'PRUEBA DE JUEGO':'COMMUNITY PLAYTEST'}</p>
   <h2 id="outskirts-spotlight-title">{outskirtsTitle}</h2>
   <p>{es?'Sal de Last Light, recupera suministros y regresa con vida. Juega en tu navegador y cuéntanos cómo fue.':'Leave Last Light, recover supplies, and make it back alive. Play in your browser and tell us how your run went.'}</p>
   <a className="outskirts-action outskirts-primary" href={outskirtsPath[lang]}>{es?'Jugar la prueba':'Start playtest'}<ArrowUpRight size={17} aria-hidden="true"/></a>
  </div>
 </section>;
}
