'use client';
import {useRef,useState,type FormEvent} from 'react';
import type {PublicLanguage} from '@/lib/public-locales';
import {communityTopics,playtestBrowsers,playtestDevices} from '@/lib/outskirts-playtest';

const copy={
 en:{title:'How was your playtest?',intro:'Pick the part of the game you want to tell us about.',topic:'Topic',topics:['Enjoyment','Graphics','Controls','Performance','Construction','Exploration','Bug or suggestion'],rating:'Enjoyment (1–5)',choose:'Choose…',note:'Comments (optional)',privacy:'Please leave out names, contact details and wallet addresses. Only the RMT owner can read submissions.',consent:'Include my device or browser (optional)',device:'Device',devices:['iPhone or iPad','Android','Desktop','Other'],browser:'Browser',browsers:['Safari','Chrome','Edge','Firefox','Other'],skip:'Skip',send:'Send feedback',busy:'Sending…',ok:'Feedback received. Thank you for playing.',later:'This browser has already sent feedback today.',error:'Could not send. Check your connection and try again.',private:'Please remove any contact details or wallet addresses.'},
 es:{title:'¿Qué tal la prueba?',intro:'Elige el aspecto del juego sobre el que quieres opinar.',topic:'Tema',topics:['Diversión','Gráficos','Controles','Rendimiento','Construcción','Exploración','Error o sugerencia'],rating:'Diversión (1–5)',choose:'Elige…',note:'Comentarios (opcional)',privacy:'Omite nombres, datos de contacto y direcciones de cartera. Solo el propietario de RMT puede leer los comentarios.',consent:'Incluir mi dispositivo o navegador (opcional)',device:'Dispositivo',devices:['iPhone o iPad','Android','Ordenador','Otro'],browser:'Navegador',browsers:['Safari','Chrome','Edge','Firefox','Otro'],skip:'Omitir',send:'Enviar comentarios',busy:'Enviando…',ok:'Comentario recibido. Gracias por jugar.',later:'Este navegador ya ha enviado comentarios hoy.',error:'No se pudo enviar. Comprueba la conexión y vuelve a intentarlo.',private:'Quita los datos de contacto o las direcciones de cartera.'}
};
function dailyId(fallback:{current:string}){
 const day=new Date().toISOString().slice(0,10);
 const key='rmt.outskirts.community.feedback.day';
 const valid=(value:string)=>value.startsWith(day+'/') && /^[a-f\d-]{36}$/i.test(value.slice(11));
 try {const previous=localStorage.getItem(key)??'';if(valid(previous))return previous.slice(11);}catch{}
 if(!valid(fallback.current))fallback.current=day+'/'+crypto.randomUUID();
 try{localStorage.setItem(key,fallback.current);}catch{}
 return fallback.current.slice(11);
}
export default function OutskirtsCommunityFeedback({lang}:{lang:PublicLanguage}){
 const t=copy[lang],id=useRef(''),sending=useRef(false);
 const [status,setStatus]=useState<'idle'|'busy'|'ok'|'later'|'private'|'error'>('idle'),[consent,setConsent]=useState(false);
 async function send(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(sending.current)return;
  sending.current=true;setStatus('busy');const f=new FormData(event.currentTarget);
  try {
   const r=await fetch('/api/outskirts/feedback',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({
    format:2,visitor:dailyId(id),language:lang,category:f.get('category'),rating:Number(f.get('rating')),message:f.get('message'),
    shareDevice:consent,...consent?{device:f.get('device')||undefined,browser:f.get('browser')||undefined}:{}
   })});
   if(r.ok)setStatus('ok');else if(r.status===429)setStatus('later');else {const reply:unknown=await r.json();setStatus(reply&&typeof reply==='object'&&'code' in reply&&reply.code==='feedback_privacy'?'private':'error');}
  }catch{setStatus('error');}finally{sending.current=false;}
 }
 return <><div><h2 id="outskirts-feedback-title">{t.title}</h2><p>{t.intro}</p></div>
 {status==='ok'||status==='later'?<p className="outskirts-form-status" role="status">{t[status]}</p>:
 <form onSubmit={send}><div className="outskirts-fields">
 <label className="outskirts-field">{t.topic}<select aria-label={t.topic} name="category" defaultValue="" required><option value="" disabled>{t.choose}</option>{communityTopics.map((v,i)=><option value={v} key={v}>{t.topics[i]}</option>)}</select></label>
 <label className="outskirts-field">{t.rating}<select aria-label={t.rating} name="rating" defaultValue="" required><option value="" disabled>{t.choose}</option>{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select></label></div>
 <label className="outskirts-field">{t.note}<textarea name="message" maxLength={900} rows={3}/></label>
 <label style={{display:'flex',alignItems:'center',gap:10,minHeight:44}}><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>{t.consent}</label>
 {consent&&<div className="outskirts-fields">
 <label className="outskirts-field">{t.device}<select aria-label={t.device} name="device" defaultValue=""><option value="">{t.skip}</option>{playtestDevices.map((v,i)=><option value={v} key={v}>{t.devices[i]}</option>)}</select></label>
 <label className="outskirts-field">{t.browser}<select aria-label={t.browser} name="browser" defaultValue=""><option value="">{t.skip}</option>{playtestBrowsers.map((v,i)=><option value={v} key={v}>{t.browsers[i]}</option>)}</select></label></div>}
 <div className="outskirts-form-bottom"><small>{t.privacy}</small><button className="outskirts-action outskirts-primary" type="submit" disabled={status==='busy'}>{status==='busy'?t.busy:t.send}</button></div>
 {(status==='private'||status==='error')&&<p className="outskirts-form-status" role="alert">{t[status]}</p>}</form>}</>;
}
