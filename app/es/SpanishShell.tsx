import PublicLanguageLink from '@/components/PublicLanguageLink';
import type {PublicSurface} from '@/lib/public-locales';
import './localized.css';

export default function SpanishShell({children, surface}: {children: React.ReactNode; surface: PublicSurface}) {
  return <div className="localized-site" lang="es">
    <a href="#contenido" className="skip-link">Saltar al contenido</a>
    <header className="localized-top"><div className="localized-wrap">
      <a href="/es" className="localized-brand" aria-label="RMT en español"><img src="/icons/rmt-mark-v5.png" width={31} height={31} alt="" />RMT<span>.</span></a>
      <nav aria-label="Navegación principal">
        <a href="/es#directorio">Directorio</a><a href="/es/guia">Guía</a><PublicLanguageLink to="en" surface={surface} />
      </nav>
    </div></header>
    {children}
    <footer className="localized-footer localized-wrap"><p>RMT es un directorio independiente de Robinhood Chain. No es un producto oficial de Robinhood.</p><a href="/calendar" hrefLang="en">Calendario del ecosistema en inglés ↗</a></footer>
  </div>;
}
