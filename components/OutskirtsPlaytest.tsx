import {outskirtsArtwork,outskirtsHomeArt,outskirtsOrigin,outskirtsPath,outskirtsRuntime,outskirtsTitle,outskirtsVersionLabel} from '@/lib/outskirts-playtest';
import type {PublicLanguage} from '@/lib/public-locales';
import OutskirtsCommunityFeedback from './OutskirtsCommunityFeedback';
import GameStorefront from './GameStorefront';
import './outskirts.css';
import './game-storefront.css';

export default function OutskirtsPlaytest({lang}:{lang:PublicLanguage}){
 const es=lang==='es',t=(en:string,spanish:string)=>es?spanish:en;
 return <GameStorefront lang={lang} title={outskirtsTitle} version={outskirtsVersionLabel} paths={outskirtsPath} runtime={outskirtsRuntime} canonical={outskirtsOrigin+outskirtsPath[lang]}
  gameLabel={t('LAMMBs: The Outskirts game','Juego LAMMBs: The Outskirts')} aboutHeading={t('From Last Light into the woods','De Last Light al bosque')}
  shareImage={outskirtsArtwork} lede={t('Explore. Salvage. Survive. Rebuild.','Explora. Recupera. Sobrevive. Reconstruye.')}
  summary={t('Guide Lark through the woods beyond Last Light. Bring back salvage to supply your crew, restore the handcar and choose a site for your settlement.','Guía a Lark por los bosques más allá de Last Light. Recupera piezas para abastecer a tu gente, restaurar la vagoneta y elegir dónde construir tu asentamiento.')}
  captures={[
   {src:outskirtsHomeArt,width:960,height:540,alt:t('Lark crosses a grassy slope beside the railway in the Outer Reach.','Lark cruza una ladera herbosa junto a la vía en Outer Reach.'),caption:t('Out beyond the railway','Más allá de la vía')},
   {src:'/social/outskirts-wf008-1-yard.webp',width:1280,height:720,alt:t('Lark moves among crates in the Cinder District yard.','Lark se mueve entre cajas en el patio del distrito Cinder.'),caption:t('Among the crates in Cinder Yard','Entre las cajas del patio de Cinder')},
   {src:'/social/outskirts-wf008-1-woods.webp',width:1200,height:720,alt:t('Ferns and grass follow the shape of the Wildlands terrain.','Los helechos y la hierba siguen el relieve de Wildlands.'),caption:t('The fern bank in the Wildlands','La ladera de helechos en Wildlands')}
  ]}
  archiveVersion="WF008 v1"
  archiveCaptures={[
   {src:'/social/outskirts-wf008-v1.webp',width:1152,height:648,alt:t('Lark beside the railway signal gantry at Last Light.','Lark junto al pórtico de señales de Last Light.'),caption:t('On the tracks at Last Light','En las vías de Last Light')},
   {src:'/social/outskirts-wf008-pack.webp',width:864,height:486,alt:t('Lark’s backpack, supplies, and locker.','La mochila, las provisiones y la taquilla de Lark.'),caption:t('Checking supplies','Revisión de provisiones')},
   {src:'/social/outskirts-wf008-works.webp',width:390,height:844,alt:t('Mobile Overseer interface with a green construction preview.','Interfaz móvil del supervisor con una vista previa verde de la construcción.'),caption:t('Planning construction on a phone','Planificación de una obra en el móvil')}
  ]}
  controls={<details className="gs-controls"><summary>{t('Controls and playtest limits','Controles y límites de la prueba')}</summary>
   <p>{t('Use WASD to move, E to interact, and F to change camera. At Last Light, B opens Overseer construction. On touchscreens, use the left stick to move and drag on the right to look.','Usa WASD para moverte, E para interactuar y F para cambiar de cámara. En Last Light, B abre el modo de construcción. En pantallas táctiles, usa la palanca izquierda para moverte y arrastra a la derecha para mirar.')}</p>
   <p>{t('Progress stays in this browser profile on this device. Clearing site data erases the local save. Performance varies by device.','La partida se guarda en este perfil del navegador y en este dispositivo. Si borras los datos del sitio, perderás la partida local. El rendimiento varía según el dispositivo.')}</p>
  </details>}
  updates={<article><h3>{t('WF008.1 — Movement and field polish','WF008.1 — Movimiento y mejoras de campo')}</h3><p>{t('Lark has new expedition gear and smoother movement. Grass and ferns now sit on the terrain, and the watch can follow you around crates in Cinder Yard.','Lark lleva nuevo equipo de expedición y se mueve con más fluidez. La hierba y los helechos se asientan en el terreno, y el vigía puede rodear las cajas para seguirte en el patio de Cinder.')}</p><p>{t('Choose Continue game to keep playing your existing expedition.','Elige Continuar partida para seguir con tu expedición actual.')}</p></article>}
  releaseArchive={<div className="gs-release-list">
   <article><h3>WF008 v1</h3><p>{t('Public expedition with salvage, equipment and Overseer construction.','Expedición pública con recuperación de piezas, equipo y construcción en modo supervisor.')}</p></article>
   <article><h3>WF007 v1</h3><p>{t('The Living Frontier community playtest.','Prueba comunitaria de The Living Frontier.')}</p></article>
   <article><h3>WF004 v7</h3><p>{t('Earlier public extraction playtest with a localized briefing.','Prueba pública anterior de extracción con instrucciones traducidas.')}</p></article>
  </div>}
  feedback={<OutskirtsCommunityFeedback lang={lang}/>}/>;
}
