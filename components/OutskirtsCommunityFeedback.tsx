'use client';
import {useRef,useState,type FormEvent} from 'react';
import type {PublicLanguage} from '@/lib/public-locales';
import {communityTopics,playtestBrowsers,playtestDevices} from '@/lib/outskirts-playtest';

const copy={
 en:{title:'How was your playtest?',intro:'Choose a rating and all the topics you want to share.',topic:'Topic',topics:['Enjoyment','Graphics','Controls','Performance','Construction','Exploration','Bug or suggestion'],rating:'Overall playtest rating (1–5)',low:'Needs work',high:'Loved it',missing:'Choose at least one topic.',choose:'Choose…',note:'Comments (optional)',privacy:'Please leave out names, contact details and wallet addresses. Only the RMT owner can read submissions.',consent:'Include my device or browser (optional)',device:'Device',devices:['iPhone or iPad','Android','Desktop','Other'],browser:'Browser',browsers:['Safari','Chrome','Edge','Firefox','Other'],skip:'Skip',send:'Send feedback',busy:'Sending…',ok:'Feedback received. Thank you for playing.',later:'This browser has already sent feedback today.',error:'Could not send. Check your connection and try again.',private:'Please remove any contact details or wallet addresses.'},
 es:{title:'¿Qué tal la prueba?',intro:'Elige una puntuación y todos los temas que quieras comentar.',topic:'Tema',topics:['Diversión','Gráficos','Controles','Rendimiento','Construcción','Exploración','Error o sugerencia'],rating:'Puntuación general (1–5)',low:'Puede mejorar',high:'Me encantó',missing:'Elige al menos un tema.',choose:'Elige…',note:'Comentarios (opcional)',privacy:'Omite nombres, datos de contacto y direcciones de cartera. Solo el propietario de RMT puede leer los comentarios.',consent:'Incluir mi dispositivo o navegador (opcional)',device:'Dispositivo',devices:['iPhone o iPad','Android','Ordenador','Otro'],browser:'Navegador',browsers:['Safari','Chrome','Edge','Firefox','Otro'],skip:'Omitir',send:'Enviar comentarios',busy:'Enviando…',ok:'Comentario recibido. Gracias por jugar.',later:'Este navegador ya ha enviado comentarios hoy.',error:'No se pudo enviar. Comprueba la conexión y vuelve a intentarlo.',private:'Quita los datos de contacto o las direcciones de cartera.'}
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
 const [status,setStatus]=useState<'idle'|'busy'|'ok'|'later'|'private'|'error'>('idle'),[consent,setConsent]=useState(false),[missing,setMissing]=useState(false);
 async function send(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(sending.current)return;
  const f=new FormData(event.currentTarget),topics=f.getAll('topics');
  if(!topics.length){setMissing(true);event.currentTarget.querySelector<HTMLElement>('input[name=topics]')?.focus();return;}
  sending.current=true;setStatus('busy');
  try {
   const r=await fetch('/api/outskirts/feedback',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({
    format:4,visitor:dailyId(id),language:lang,category:topics[0],topics,rating:Number(f.get('rating')),message:f.get('message'),
    shareDevice:consent,...consent?{device:f.get('device')||undefined,browser:f.get('browser')||undefined}:{}
   })});
   if(r.ok)setStatus('ok');else if(r.status===429)setStatus('later');else {const reply:unknown=await r.json();setStatus(reply&&typeof reply==='object'&&'code' in reply&&reply.code==='feedback_privacy'?'private':'error');}
  }catch{setStatus('error');}finally{sending.current=false;}
 }
 return <><div><h2 id="outskirts-feedback-title">{t.title}</h2><p>{t.intro}</p></div>
 {status==='ok'||status==='later'?<p className="outskirts-form-status" role="status">{t[status]}</p>:
 <form onSubmit={send}>
 <fieldset className="gs-feedback-options"><legend>{t.rating}</legend>
  <div className="gs-rating">{[1,2,3,4,5].map(n=><label key={n}><input type="radio" name="rating" value={n} required aria-label={String(n)}/><span>{n}</span></label>)}</div>
  <div className="gs-rating-ends"><small>{t.low}</small><small>{t.high}</small></div>
 </fieldset>
 <fieldset className="gs-feedback-options"><legend>{t.topic}</legend>
  <div className="gs-topics">{communityTopics.map((v,i)=><label key={v}><input type="checkbox" name="topics" value={v} onChange={()=>setMissing(false)}/><span>{t.topics[i]}</span></label>)}</div>
  {missing&&<p className="outskirts-form-status" role="alert">{t.missing}</p>}
 </fieldset>
 <label className="outskirts-field">{t.note}<textarea name="message" maxLength={900} rows={3}/></label>
 <label style={{display:'flex',alignItems:'center',gap:10,minHeight:44}}><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>{t.consent}</label>
 {consent&&<div className="outskirts-fields">
 <label className="outskirts-field">{t.device}<select aria-label={t.device} name="device" defaultValue=""><option value="">{t.skip}</option>{playtestDevices.map((v,i)=><option value={v} key={v}>{t.devices[i]}</option>)}</select></label>
 <label className="outskirts-field">{t.browser}<select aria-label={t.browser} name="browser" defaultValue=""><option value="">{t.skip}</option>{playtestBrowsers.map((v,i)=><option value={v} key={v}>{t.browsers[i]}</option>)}</select></label></div>}
 <div className="outskirts-form-bottom"><small>{t.privacy}</small><button className="outskirts-action outskirts-primary" type="submit" disabled={status==='busy'}>{status==='busy'?t.busy:t.send}</button></div>
 {(status==='private'||status==='error')&&<p className="outskirts-form-status" role="alert">{t[status]}</p>}</form>}</>;
}
