import {ArrowUpRight} from 'lucide-react';
import {outskirtsHomeArt, outskirtsPath, outskirtsTitle, outskirtsVersionLabel} from '@/lib/outskirts-playtest';
import type {PublicLanguage} from '@/lib/public-locales';
import './outskirts.css';

export function OutskirtsSpotlight({lang}: {lang: PublicLanguage}) {
  const es = lang === 'es';
  return <section className="outskirts-spotlight" aria-labelledby="outskirts-spotlight-title">
    <div className="outskirts-spotlight-art">
      <img src={outskirtsHomeArt} width="960" height="540" fetchPriority="high"
        alt={es ? 'Lark en una ladera junto a la vía en Outer Reach.' : 'Lark runs beside the railway in the Outer Reach.'}/>
    </div>
    <div className="outskirts-spotlight-copy">
      <p className="outskirts-kicker"><span/>{es ? 'DESTACADO' : 'SPOTLIGHT'} <i/>{es ? 'DESARROLLO INICIAL' : 'EARLY DEVELOPMENT'} · {outskirtsVersionLabel}</p>
      <h2 id="outskirts-spotlight-title">{outskirtsTitle}</h2>
      <p>{es ? 'Acompaña a Lark por las vías de Last Light. Recupera piezas para abastecer a tu gente y restaurar el ferrocarril.' : 'Follow Lark along the tracks from Last Light. Recover the parts your crew needs to restore the railway.'}</p>
      <a className="outskirts-action outskirts-primary" href={outskirtsPath[lang]}>{es ? 'Jugar ahora' : 'Play now'}<ArrowUpRight size={17} aria-hidden="true"/></a>
    </div>
  </section>;
}
