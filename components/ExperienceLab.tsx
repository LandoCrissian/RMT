import {useState,useRef,useEffect} from 'react';
import type {Project} from '@/lib/catalog';
import {finds,study,summary,type Score,type Style,type Find} from '@/lib/experience';
import {FlaskConical,Eye,Check,Repeat2} from 'lucide-react';

export function Face({row,es,hidden,show,advance,testing=false}:{row:Find;es:boolean;hidden:boolean;show:()=>void;advance:()=>void;testing?:boolean}){
 const t=(a:string,b:string)=>es?b:a;
 const questions:Record<string,string>={
  'lammbs/Genesis collection':t('Which project lists its Genesis collection on '+new URL(row.link.url).hostname+'?','¿Qué proyecto muestra su colección Genesis en '+new URL(row.link.url).hostname+'?'),
  'suited-apes/Ape Fight Club':t('Who lists a fighting game that requires a wallet?','¿Quién ofrece un juego de lucha que requiere cartera?'),
  'hoodfi/Build a website':t('Which project has a website builder for name holders?','¿Qué proyecto permite crear un sitio con un nombre?')
 };
 return <div className="xf-face" aria-live="polite">
 <div className="xf-picture"><img src={row.image} alt="" onError={e=>{e.currentTarget.hidden=true}}/></div>
 <div className="xf-copy">
 <h3>{hidden?(questions[row.key]||row.question):row.p.name}</h3>
 {!hidden&&<span>{row.link.label} · {new URL(row.link.url).hostname}</span>}
 <button onClick={hidden?show:advance}>{hidden?<Eye size={17}/>:<Check size={17}/>}{hidden?t('Reveal','Descubrir'):testing?t('Ready','Listo'):t('See details','Ver detalles')}</button>
 </div></div>
}

export function ExperienceLab({projects,es,blocked}:{projects:Project[];es:boolean;blocked:boolean}){
 const t=(a:string,b:string)=>es?b:a;
 const rows=finds(projects,'mix',es);
 const [run,setRun]=useState<ReturnType<typeof study>>([]);
 const [scores,setScores]=useState<Score[]>([]);
 const [phase,set]=useState<'idle'|'question'|'fact'|'recall'|'rate'|'done'>('idle');
 const [index,move]=useState(0);
 const [span,measure]=useState<number[]>([]);
 const [right,mark]=useState(false);
 const [attempts,record]=useState<Score[][]>([]);
 const clock=useRef(0),elapsed=useRef(0);
 const active=phase!=='idle'&&phase!=='done';
 const round=run[index];
 useEffect(()=>{
  if(!active)return;
  function visibility(){
   if(document.hidden){elapsed.current+=performance.now()-clock.current}
   else clock.current=performance.now();
  }
  document.addEventListener('visibilitychange',visibility);
  return()=>document.removeEventListener('visibilitychange',visibility);
 },[active]);
 function begin(){
  const plan=study(rows);if(!plan.length)return;
  move(0);setRun(plan);setScores([]);measure([]);
  set(plan[0].style==='direct'?'fact':'question');
  clock.current=performance.now();elapsed.current=0;
 }
 function next(){
  measure(v=>[...v,elapsed.current+performance.now()-clock.current]);
  if(index===run.length-1){move(0);set('recall');return}
  move(index+1);set(run[index+1].style==='direct'?'fact':'question');
  clock.current=performance.now();elapsed.current=0;
 }
 function rate(ease:number){
  const results=[...scores,{style:round.style,right,ms:span[index],ease}];
  setScores(results);
  if(index===run.length-1){record(v=>[...v,results]);set('done')}
  else{move(index+1);set('recall')}
 }
 const label=(s:Style)=>s==='direct'?t('Fact first','Dato primero'):t('Question first','Pregunta primero');
 const available=new Set(rows.map(r=>r.p.id)).size>=4;
 return <section className="xf-test">
 <div className="xf-line"><FlaskConical size={20}/><h3>{t('Experience Lab','Laboratorio')}</h3>
 {active&&<button onClick={()=>{set('idle');setRun([])}}>{t('Cancel','Cancelar')}</button>}</div>
 {!active?<><p>{t('Which format helps you remember a project? Read four cards, then match each feature to its project.','¿Qué formato te ayuda a recordar? Lee cuatro tarjetas y luego identifica cada proyecto.')}</p>
 {!!attempts.length&&<><small>{attempts.length} {t('completed · averages in this tab',(attempts.length===1?'prueba':'pruebas')+' · promedios de esta pestaña')}</small>
 <div className="xf-scores">{(['question','direct'] as const).map(style=>{
 const r=summary(attempts.flat(),style)!;
 return <article key={style}><b>{label(style)}</b><strong>{r.right}/{r.n}</strong><small>{t('Correct matches','Aciertos')}</small>
 <small>{r.seconds<.05?'<0.1':r.seconds.toFixed(1)} s {t('per card','por tarjeta')}</small><small>{t('Ease','Facilidad')} {r.ease.toFixed(1)}/5</small></article>
 })}</div></>}
 <div className="xf-line"><button className="ex-lime" disabled={blocked||!available} onClick={begin}><Repeat2 size={17}/>{attempts.length?t('Run again','Repetir'):t('Start comparison','Iniciar prueba')}</button>
 {!!attempts.length&&<button onClick={()=>{record([]);setScores([]);setRun([]);set('idle')}}>{t('Clear','Borrar')}</button>}</div>
 <small>{!available?t('Four eligible projects required.','Se necesitan cuatro proyectos.'):blocked?t('Finish the homepage test first.','Termina primero la prueba de portada.'):t('This tab only. Tracks answers, viewing time and ease. Leaving Lab clears results.','Solo esta pestaña. Registra respuestas, tiempo y facilidad. Salir del laboratorio borra los datos.')}</small>
 {phase==='done'&&<details><summary>{t('Review the four answers','Revisar las cuatro respuestas')}</summary>
 {run.map(({row,style},i)=><div key={row.key} className="dd-item"><img alt="" src={row.image}/><span><b>{row.p.name}</b><small>{row.link.label} · {label(style)}</small><small>{scores[i].right?t('Matched','Acierto'):t('Missed','Error')}</small></span></div>)}</details>}
 <details><summary>{t('How to read results','Interpretar resultados')}</summary>
 <p>{t('Four different projects. Each format gets two cards. A coin flip picks the format shown first and last. Time includes revealing the answer and excludes hidden tabs. Ease is self-rated from 1 to 5. Familiarity, artwork and different tasks can affect scores. This checks immediate recognition only.','Dos tarjetas por formato. Se sortea cuál aparece primero y último. El tiempo incluye revelar la respuesta y excluye pestañas ocultas. Facilidad de 1 a 5. Los conocimientos previos, el arte y la tarea influyen. Solo mide reconocimiento inmediato.')}</p></details></>:<>
 <div className="xf-line" role="status">{phase==='recall'||phase==='rate'?t('Match','Identifica'):t('Read','Lee')} · {index+1} / {run.length}</div>
 {phase==='fact'||phase==='question'?<Face key={round.row.key} row={round.row} es={es} hidden={phase==='question'} show={()=>set('fact')} advance={next} testing/>:
 <div className="xf-answers" key={index}>
 <h3>{phase==='recall'?t('Which project lists ','¿Qué proyecto incluye ')+round.row.link.label+'?':t('How easy was that match?','¿Fue fácil identificarlo?')}</h3>
 {phase==='recall'?round.answers.map(p=><button className="dd-item" key={p.id} onClick={()=>{mark(p.id===round.row.p.id);set('rate')}}>{p.name}</button>):<>
 <div className="xf-rate">{[1,2,3,4,5].map(v=><button className="ex-link" key={v} onClick={()=>rate(v)}>{v}</button>)}</div>
 <div className="xf-line"><small>{t('Difficult','Difícil')}</small><small>{t('Easy','Fácil')}</small></div></>}
 </div>}</>}
 </section>
}
