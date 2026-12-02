import {ArrowUpRight} from 'lucide-react';
import {outskirtsHomeArt, outskirtsPath, outskirtsTitle, outskirtsVersionLabel} from '@/lib/outskirts-playtest';
import type {PublicLanguage} from '@/lib/public-locales';
import './outskirts.css';

export function OutskirtsSpotlight({lang}: {lang: PublicLanguage}) {
  const es = lang === 'es';
  return <section className="outskirts-spotlight" aria-labelledby="outskirts-spotlight-title">
    <div className="outskirts-spotlight-art">
      <img src={outskirtsHomeArt} width="1152" height="648" fetchPriority="high"
        alt={es ? 'Un colono trabaja junto al taller de Last Light.' : 'A settler at work outside the workshop in Last Light.'}/>
    </div>
    <div className="outskirts-spotlight-copy">
      <p className="outskirts-kicker"><span/>SPOTLIGHT <i/>{es ? 'PRUEBA COMUNITARIA' : 'COMMUNITY PLAYTEST'} · {outskirtsVersionLabel}</p>
      <h2 id="outskirts-spotlight-title">{outskirtsTitle}</h2>
      <p>{es ? 'Explora más allá de las vías de Last Light. Regresa con piezas, recluta colonos y decide dónde construir.' : 'Follow the tracks out of Last Light. Bring back parts, recruit settlers and choose where to build.'}</p>
      <a className="outskirts-action outskirts-primary" href={outskirtsPath[lang]}>{es ? 'Jugar ahora' : 'Play now'}<ArrowUpRight size={17} aria-hidden="true"/></a>
    </div>
  </section>;
}
