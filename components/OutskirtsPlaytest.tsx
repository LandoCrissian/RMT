'use client';

import {useRef, useState} from 'react';
import {ArrowLeft, ArrowRight, ArrowUpRight, Copy, Download, Gamepad2, MessageSquare} from 'lucide-react';
import {outskirtsArtwork, outskirtsHomeArt, outskirtsOrigin, outskirtsPath, outskirtsRuntime, outskirtsTitle, outskirtsVersionLabel} from '@/lib/outskirts-playtest';
import type {PublicLanguage} from '@/lib/public-locales';
import OutskirtsCommunityFeedback from './OutskirtsCommunityFeedback';
import './outskirts.css';

const copy = {
  en: {
    back: 'RMT home', feature: 'Community playtest', lede: 'The Living Frontier',
    summary: 'Follow the railway out of Last Light. Bring back salvage to keep your crew supplied, restore the handcar and build your settlement where you choose.',
    play: 'Play now', feedback: 'Give feedback', full: 'Open full-page game', close: 'Return and give feedback',
    compatibility: 'Free · Desktop and mobile browsers · No account or wallet',
    controls: 'Controls and playtest limits',
    keyboard: 'Move with WASD, interact with E and switch first- and third-person views with F. At Last Light, press B to open Overseer construction.',
    touch: 'On touchscreens, use the left stick to move and drag on the right to look. Use the camera button to change perspective. Landscape gives you more room to build.',
    limits: 'Progress stays in this browser profile on this device. Clearing site data erases the local save. Frame rate varies by device. You can change graphics quality in Settings.',
    share: 'Download share card', copy: 'Copy playtest link', copied: 'Link copied.', game: 'LAMMBs: The Outskirts game',
    heroAlt: 'A fleeced settler waits beside a workbench at Last Light.',
    gallery: 'In-game screenshots', railAlt: 'Two riders travel through open country on a restored rail handcar.', rail: 'Taking the handcar beyond Last Light',
    worksAlt: 'Overseer view with a green construction footprint beside a brick building.', works: 'Choosing a building site in Overseer view'
  },
  es: {
    back: 'Inicio de RMT', feature: 'Prueba comunitaria', lede: 'La frontera viva',
    summary: 'Sigue las vías más allá de Last Light. Regresa con piezas para abastecer a tu gente, restaurar la vagoneta y construir el asentamiento donde tú elijas.',
    play: 'Jugar ahora', feedback: 'Enviar comentarios', full: 'Abrir el juego a página completa', close: 'Volver y enviar comentarios',
    compatibility: 'Gratis · Navegadores de móvil y ordenador · Sin cuenta ni cartera',
    controls: 'Controles y límites de la prueba',
    keyboard: 'Muévete con WASD, interactúa con E y cambia entre primera y tercera persona con F. En Last Light, pulsa B para abrir la vista de construcción del supervisor.',
    touch: 'En pantallas táctiles, muévete con la palanca izquierda y arrastra a la derecha para mirar. Toca el botón de cámara para cambiar de vista. En horizontal tendrás más espacio para construir.',
    limits: 'La partida se guarda en este perfil del navegador y en este dispositivo. Si borras los datos del sitio, perderás la partida local. El rendimiento varía según el dispositivo. Puedes cambiar la calidad gráfica en Ajustes.',
    share: 'Descargar imagen para compartir', copy: 'Copiar enlace de la prueba', copied: 'Enlace copiado.', game: 'Juego LAMMBs: The Outskirts',
    heroAlt: 'Un colono de espeso vellón junto a un banco de trabajo en Last Light.',
    gallery: 'Capturas del juego', railAlt: 'Dos viajeros recorren terreno abierto en una vagoneta restaurada.', rail: 'En vagoneta más allá de Last Light',
    worksAlt: 'Vista de supervisor con una silueta de construcción verde junto a un edificio de ladrillo.', works: 'Elección del terreno en la vista de supervisor'
  }
} as const;

export default function OutskirtsPlaytest({lang}: {lang: PublicLanguage}) {
  const t = copy[lang];
  const other = lang === 'en' ? 'es' : 'en';
  const runtimeUrl = outskirtsRuntime + '?lang=' + lang;
  const [playing, setPlaying] = useState(false);
  const [notice, setNotice] = useState('');
  const feedback = useRef<HTMLElement>(null);
  const game = useRef<HTMLElement>(null);

  function showFeedback() {
    setPlaying(false);
    requestAnimationFrame(() => {
      feedback.current?.focus({preventScroll: true});
      feedback.current?.scrollIntoView({block: 'start'});
    });
  }

  async function copyLink() {
    const url = outskirtsOrigin + outskirtsPath[lang];
    try {
      await navigator.clipboard.writeText(url);
      setNotice(t.copied);
    } catch {
      setNotice(url);
    }
  }

  return <main className="outskirts-page">
    <header className="outskirts-nav">
      <a href={lang === 'en' ? '/' : '/es'}><ArrowLeft size={15}/><img width="25" height="25" src="/icons/rmt-mark-v5.png" alt=""/>{t.back}</a>
      <a href={outskirtsPath[other]} hrefLang={other} lang={other}>{other === 'es' ? 'Español' : 'English'}</a>
    </header>
    {playing ? <section className="outskirts-stage" ref={game} tabIndex={-1} aria-label={t.game}>
      <div className="outskirts-game-bar"><strong>{outskirtsTitle}</strong><button className="outskirts-action outskirts-secondary" type="button" onClick={showFeedback}><MessageSquare size={17}/>{t.close}</button></div>
      <iframe title={t.game} src={runtimeUrl} sandbox="allow-scripts allow-same-origin allow-downloads allow-modals allow-pointer-lock allow-popups allow-popups-to-escape-sandbox" allow="fullscreen; autoplay" allowFullScreen/>
      <a className="outskirts-stage-fallback" href={runtimeUrl}>{t.full}<ArrowUpRight size={14}/></a>
    </section> : <section className="outskirts-hero" aria-labelledby="outskirts-title">
      <div className="outskirts-hero-art"><img src={outskirtsHomeArt} alt={t.heroAlt} width="1152" height="648" fetchPriority="high"/></div>
      <div className="outskirts-hero-copy">
        <p className="outskirts-kicker"><span/>{t.feature.toUpperCase()} <i/>{outskirtsVersionLabel}</p>
        <h1 id="outskirts-title">{outskirtsTitle}</h1>
        <p className="outskirts-lede">{t.lede}</p><p className="outskirts-summary">{t.summary}</p>
        <div className="outskirts-actions">
          <button type="button" className="outskirts-action outskirts-primary" onClick={() => {
            setPlaying(true);
            requestAnimationFrame(() => game.current?.focus());
          }}><Gamepad2 size={18}/>{t.play}<ArrowRight size={17}/></button>
          <a className="outskirts-action outskirts-secondary" href="#feedback" onClick={e => {e.preventDefault(); showFeedback();}}><MessageSquare size={16}/>{t.feedback}</a>
        </div>
        <small>{t.compatibility}</small>
      </div>
    </section>}
    <div className="outskirts-support">
      <details><summary>{t.controls}</summary><p>{t.keyboard}</p><p>{t.touch}</p><p>{t.limits}</p></details>
      <div className="outskirts-share">
        <button className="outskirts-action outskirts-small" type="button" onClick={() => void copyLink()}><Copy size={15}/>{t.copy}</button>
        <a className="outskirts-action outskirts-small" download="LAMMBs-The-Outskirts-WF007.jpg" href={outskirtsArtwork}><Download size={15}/>{t.share}</a>
        <span role="status">{notice}</span>
      </div>
    </div>
    {!playing && <section className="outskirts-gallery" aria-label={t.gallery}>
      <figure><img src="/social/outskirts-wf007-rail.webp" alt={t.railAlt} width="864" height="486" loading="lazy" decoding="async"/><figcaption>{t.rail}</figcaption></figure>
      <figure><img src="/social/outskirts-wf007-works.webp" alt={t.worksAlt} width="864" height="540" loading="lazy" decoding="async"/><figcaption>{t.works}</figcaption></figure>
    </section>}
    <section className="outskirts-feedback" id="feedback" ref={feedback} tabIndex={-1} aria-labelledby="outskirts-feedback-title">
      <OutskirtsCommunityFeedback lang={lang}/>
    </section>
  </main>;
}
