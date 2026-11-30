'use client';
import {useRef,useState,type FormEvent} from 'react';
import {ArrowLeft,ArrowRight,ArrowUpRight,Copy,Download,Gamepad2,MessageSquare} from 'lucide-react';
import {outskirtsArtwork,outskirtsHomeArt,outskirtsOrigin,outskirtsPath,outskirtsRuntime,outskirtsTitle,playtestCategories,playtestDevices,playtestOutcomes} from '@/lib/outskirts-playtest';
import type {PublicLanguage} from '@/lib/public-locales';
import './outskirts.css';

const idKey='rmt.outskirts.feedback.visitor.v1';
function getId(cache:{current:string}){
 if(cache.current)return cache.current;
 try{const old=localStorage.getItem(idKey);if(old){cache.current=old;return old;}}catch{}
 const fresh=crypto.randomUUID();cache.current=fresh;
 try{localStorage.setItem(idKey,fresh);}catch{}
 return fresh;
}
const strings = {
 en:{back:'RMT home',feature:'COMMUNITY PLAYTEST',lede:'The world outside Last Light doesn’t owe you a way home.',summary:'Scavenge the outskirts, get past the Watch, and extract with whatever you can carry. Your run helps shape what we build next.',play:'Start playtest',feedback:'Give feedback',open:'Open game in this tab',close:'Return and give feedback',controls:'Controls & notes',hints:'Desktop: WASD to move, E to interact. On touch, use the stick and drag to look. Landscape is recommended on phones. This is an in-development build. Browser performance may vary.',nonsign:'Free browser playtest · No account or wallet',tag:'EXTRACTION SURVIVAL',card:'Download share card',copy:'Copy playtest link',copied:'Link copied.',feedbackHead:'Tell us how your run went.',feedbackLead:'Even if it never launched, tell us what happened. The RMT owner can read your feedback. It isn’t posted publicly.',device:'Device',outcome:'Run result',topic:'Topic',rating:'Enjoyment (1–5)',choose:'Select',notes:'What should we keep or change?',placeholder:'Where were you, what did you try, and what happened?',privacy:'Please don’t include personal details. One report per browser per day.',send:'Send feedback',sending:'Sending…',done:'Feedback received. Thanks for helping shape the next build.',limit:'This browser already sent feedback today.',failed:'Feedback could not be sent. Your draft is still here. Try again.',gameTitle:'LAMMBs: The Outskirts · game',choices:{category:['General','Controls','Performance','Gameplay','Visuals','Bug'],device:['iPhone or iPad','Android','Desktop or laptop','Other'],outcome:['Extracted','Lost the run','Didn’t finish','Couldn’t start']}},
 es:{back:'Inicio de RMT',feature:'PRUEBA COMUNITARIA',lede:'Fuera de Last Light, nadie te asegura el regreso.',summary:'Saquea las afueras, esquiva al Vigía y regresa con lo que puedas cargar. Tu partida nos ayuda a decidir qué mejorar.',play:'Empezar a jugar',feedback:'Enviar comentarios',open:'Abrir el juego en esta pestaña',close:'Regresar y comentar',controls:'Controles y notas',hints:'En computadora: WASD para moverte y E para interactuar. En pantalla táctil, usa el mando y arrastra para mirar. Recomendamos jugar en horizontal. Esta versión está en desarrollo. El rendimiento depende del navegador.',nonsign:'Prueba gratis en el navegador · Sin cuenta ni billetera',tag:'SUPERVIVENCIA Y EXTRACCIÓN',card:'Descargar tarjeta',copy:'Copiar enlace',copied:'Enlace copiado.',feedbackHead:'Cuéntanos cómo fue tu expedición.',feedbackLead:'Si no pudiste iniciar el juego, también queremos saberlo. Solo la persona propietaria de RMT puede leer tu comentario. No se publicará.',device:'Dispositivo',outcome:'Resultado',topic:'Tema',rating:'Diversión (1–5)',choose:'Selecciona',notes:'¿Qué deberíamos mantener o cambiar?',placeholder:'¿Dónde estabas, qué intentaste y qué pasó?',privacy:'No incluyas datos personales. Un comentario por navegador al día.',send:'Enviar comentario',sending:'Enviando…',done:'Comentario recibido. Gracias por ayudarnos a mejorar.',limit:'Este navegador ya envió un comentario hoy.',failed:'No se pudo enviar el comentario. Tu borrador sigue aquí. Inténtalo de nuevo.',gameTitle:'LAMMBs: The Outskirts · juego',choices:{category:['General','Controles','Rendimiento','Jugabilidad','Aspecto visual','Error'],device:['iPhone o iPad','Android','Computadora','Otro'],outcome:['Extracción completada','Expedición perdida','Sin terminar','No pude iniciar']}}
} as const;
export default function OutskirtsPlaytest({lang}:{lang:PublicLanguage}){
 const t=strings[lang],home=lang==='en'?'/':'/es',other=lang==='en'?'es':'en';
 const [playing,setPlaying]=useState(false),[notice,setNotice]=useState(''),[status,setStatus]=useState<'idle'|'sending'|'done'|'limited'|'error'>('idle');
 const [message,setMessage]=useState('');const visitor=useRef(''),pending=useRef(false),feedback=useRef<HTMLElement>(null),game=useRef<HTMLElement>(null);
 function showFeedback(){setPlaying(false);requestAnimationFrame(()=>{feedback.current?.focus({preventScroll:true});feedback.current?.scrollIntoView({block:'start'});});}
 async function send(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(pending.current)return;pending.current=true;setStatus('sending');
  const f=new FormData(event.currentTarget);
  try{
   const res=await fetch('/api/outskirts/feedback',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({visitor:getId(visitor),rating:Number(f.get('rating')),message,device:f.get('device'),outcome:f.get('outcome'),category:f.get('category'),language:lang})});
   setStatus(res.status===201?'done':res.status===429?'limited':'error');if(res.status===201)setMessage('');
  }catch{setStatus('error');}finally{pending.current=false;}
 }
 async function copy(){
  try{await navigator.clipboard.writeText(outskirtsOrigin+outskirtsPath[lang]);setNotice(t.copied);}
  catch{setNotice(outskirtsOrigin+outskirtsPath[lang]);}
 }
 const fields=[['device',t.device,playtestDevices],['outcome',t.outcome,playtestOutcomes],['category',t.topic,playtestCategories]] as const;
 return <main className="outskirts-page">
  <header className="outskirts-nav"><a href={home}><ArrowLeft size={15}/><img width="25" height="25" src="/icons/rmt-mark-v5.png" alt=""/>{t.back}</a><a href={outskirtsPath[other]} hrefLang={other} lang={other}>{other==='es'?'Español':'English'}</a></header>
  {!playing?<section className="outskirts-hero" aria-labelledby="outskirts-title">
   <div className="outskirts-hero-art"><img src={outskirtsHomeArt} alt="" width="1200" height="600" fetchPriority="high"/></div>
   <div className="outskirts-hero-copy"><p className="outskirts-kicker"><span/>{t.feature}<i/>{t.tag}</p><h1 id="outskirts-title">{outskirtsTitle}</h1><p className="outskirts-lede">{t.lede}</p><p className="outskirts-summary">{t.summary}</p>
    <div className="outskirts-actions"><button type="button" className="outskirts-action outskirts-primary" onClick={()=>{setPlaying(true);requestAnimationFrame(()=>game.current?.focus());}}><Gamepad2 size={18}/>{t.play}<ArrowRight size={17}/></button>
    <a className="outskirts-action outskirts-secondary" href="#feedback" onClick={e=>{e.preventDefault();showFeedback();}}><MessageSquare size={16}/>{t.feedback}</a></div>
    <small>{t.nonsign}</small>
   </div>
  </section>:<section className="outskirts-stage" ref={game} tabIndex={-1} aria-label={t.gameTitle}>
   <div className="outskirts-game-bar"><strong>{outskirtsTitle}</strong><button className="outskirts-action outskirts-secondary" type="button" onClick={showFeedback}><MessageSquare size={17}/>{t.close}</button></div>
   <iframe title={t.gameTitle} src={outskirtsRuntime+'?lang='+lang} allow="fullscreen; autoplay" allowFullScreen/>
   <a className="outskirts-stage-fallback" href={outskirtsRuntime+'?lang='+lang}>{t.open} <ArrowUpRight size={14}/></a>
  </section>}
  <div className="outskirts-support"><details><summary>{t.controls}</summary><p>{t.hints}</p></details>
   <div className="outskirts-share"><button className="outskirts-action outskirts-small" type="button" onClick={()=>void copy()}><Copy size={15}/>{t.copy}</button><a className="outskirts-action outskirts-small" download="LAMMBs-The-Outskirts-Share-Card.jpg" href={outskirtsArtwork}><Download size={15}/>{t.card}</a><span role="status">{notice}</span></div>
  </div>
  <section className="outskirts-feedback" id="feedback" ref={feedback} tabIndex={-1} aria-labelledby="outskirts-feedback-title">
   <div><p className="outskirts-kicker"><span/>{t.feature}</p><h2 id="outskirts-feedback-title">{t.feedbackHead}</h2><p>{t.feedbackLead}</p></div>
   {status==='done'?<p className="outskirts-form-status" role="status">{t.done}</p>:<form onSubmit={send}>
    <div className="outskirts-fields">{fields.map(([id,label,values])=><div className="outskirts-field" key={id}><label htmlFor={'outskirts-'+id}>{label}</label><select id={'outskirts-'+id} name={id} required defaultValue=""><option value="" disabled>{t.choose}</option>{values.map((value,i)=><option key={value} value={value}>{t.choices[id][i]}</option>)}</select></div>)}
    <div className="outskirts-field"><label htmlFor="outskirts-rating">{t.rating}</label><select id="outskirts-rating" name="rating" required defaultValue=""><option value="" disabled>{t.choose}</option>{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select></div></div>
    <div className="outskirts-field"><label htmlFor="outskirts-note">{t.notes}</label><textarea id="outskirts-note" name="message" placeholder={t.placeholder} value={message} onChange={e=>setMessage(e.target.value)} minLength={10} maxLength={900} rows={4} required/></div>
    <div className="outskirts-form-bottom"><small>{t.privacy}</small><button className="outskirts-action outskirts-primary" disabled={status==='sending'} type="submit">{status==='sending'?t.sending:t.send}<ArrowRight size={16}/></button></div>
    {status==='error'||status==='limited'?<p className="outskirts-form-status" role="alert">{status==='limited'?t.limit:t.failed}</p>:null}
   </form>}
  </section>
 </main>;
}
