'use client';

import {useEffect,useMemo,useState} from 'react';
import {ArrowRight,ChevronDown,Expand,Minimize,Pause,Play,RotateCcw,StepBack,StepForward} from 'lucide-react';
import {buildReplay,boundedStep,replayLabel,replayScenarios,signalNodeNames,type ReplayCase,type ReplayLocale,type SignalOutcome} from '@/lib/signal-replay';
import {SignalLattice,signalAnchors} from './SignalLattice';
import './signal-room.css';

const words = {
 en:{room:'Signal Room',brand:'LAMMB LABS',intro:'See how a signal becomes a decision. Replay the evidence, risk checks and outcome at your own pace.',
 scope:'Illustrative simulation',disclaimer:'Synthetic data · No live feed, wallet access or orders',cases:'Research scenarios',map:'Decision lattice',inspector:'Evidence inspector',
 replay:'Play',pause:'Pause',restart:'Restart',prev:'Previous event',next:'Next event',scrub:'Replay position',showcase:'Showcase',exit:'Exit showcase',
 ready:'Ready',running:'Playing',stopped:'Paused',complete:'Complete',step:'Step',trace:'Event trace',choose:'Inspect a node',evidence:'Evidence references',source:'Mode and provenance',
 legend:['Observe','Evaluate','Decide','Record'],motionLabel:'Reduce motion', modeCopy:'This release shows illustrative simulations only. Historical replay would display authorized recorded events with their original timestamps. Live observation would display verified telemetry, never a simulated order. Neither feed is connected here.',
 outcomes:{continue:'In review',reject:'Rejected','allow-paper':'Paper only',recorded:'Recorded'}},
 es:{room:'Sala de señales',brand:'LAMMB LABS',intro:'Descubre cómo una señal se convierte en una decisión. Revisa la evidencia, los controles de riesgo y el resultado a tu ritmo.',
 scope:'Simulación ilustrativa',disclaimer:'Datos sintéticos · Sin datos en vivo, acceso a carteras ni órdenes',cases:'Escenarios de investigación',map:'Red de decisión',inspector:'Inspector de evidencia',
 replay:'Reproducir',pause:'Pausar',restart:'Reiniciar',prev:'Evento anterior',next:'Evento siguiente',scrub:'Posición en la repetición',showcase:'Presentación',exit:'Salir de presentación',
 ready:'Lista',running:'En reproducción',stopped:'En pausa',complete:'Completa',step:'Paso',trace:'Traza de eventos',choose:'Inspeccionar un nodo',evidence:'Referencias de evidencia',source:'Modo y procedencia',
 legend:['Observar','Evaluar','Decidir','Registrar'],motionLabel:'Reducir movimiento', modeCopy:'Esta versión solo muestra simulaciones ilustrativas. Una repetición histórica mostraría eventos registrados y autorizados con sus horas originales. La observación en vivo mostraría telemetría verificada, nunca órdenes simuladas. Aquí no hay ninguna de esas fuentes conectada.',
 outcomes:{continue:'En evaluación',reject:'Rechazado','allow-paper':'Solo simulación',recorded:'Registrado'}},
} as const satisfies Record<ReplayLocale,{outcomes:Record<SignalOutcome,string>} & Record<string,unknown>>;

export function SignalRoom({language='en'}:{language?:ReplayLocale}){
 const [scenario,setScenario]=useState<ReplayCase>('thin');
 const [rawStep,setStep]=useState(0);
 const [playing,setPlaying]=useState(false);
 const [showcase,setShowcase]=useState(false);
 const [motion,setMotion]=useState(false);
 const [reduceByChoice,setReduceByChoice]=useState(false);
 const [pulse,setPulse]=useState(0);
 const trace=useMemo(()=>buildReplay(scenario,language),[scenario,language]);
 const ui=words[language], scenes=useMemo(()=>replayScenarios(language),[language]), events=trace.events;
 const step=boundedStep(rawStep,events.length), event=events[step], last=events.length-1;
 const tick=(ms:number)=>'+'+(ms/1000).toFixed(1).replace('.',language==='es'?',':'.')+' s';
 const activeStatus=playing?ui.running:step===last?ui.complete:step===0?ui.ready:ui.stopped;

 useEffect(()=>{
  const query=window.matchMedia('(prefers-reduced-motion: reduce)');
  const sync=()=>{setMotion(!query.matches);if(query.matches)setPulse(0);};
  sync();query.addEventListener('change',sync);
  const pause=()=>{if(document.hidden){setPlaying(false);setPulse(0);}};
  document.addEventListener('visibilitychange',pause);
  return ()=>{query.removeEventListener('change',sync);document.removeEventListener('visibilitychange',pause);};
 },[]);
 useEffect(()=>{
  if(!playing||step===last)return;
  const t=window.setTimeout(()=>{
   setStep(step+1);setPulse(n=>n+1);
   if(step+1===last)setPlaying(false);
  },events[step+1].offsetMs-event.offsetMs);
  return ()=>window.clearTimeout(t);
 },[playing,step,last,events,event.offsetMs]);
 useEffect(()=>{
  if(!showcase)return;
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape')setShowcase(false);};
  window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key);
 },[showcase]);
 function selectCase(value:ReplayCase){setScenario(value);setStep(0);setPlaying(false);setPulse(0);}
 function seek(value:number){setStep(boundedStep(value,events.length));setPlaying(false);setPulse(0);}
 function play(){
  if(playing){setPlaying(false);setPulse(0);return;}
  if(step===last){setStep(0);setPulse(0);}
  setPlaying(true);
 }
 return <article className="sig-room" data-showcase={showcase}>
  <header className="sig-header">
   <div><p className="sig-kicker"><span aria-hidden="true"/> {ui.brand} <span className="sig-divider" aria-hidden="true">/</span> RMT</p>
    <h1>{ui.room}</h1><p className="sig-intro">{ui.intro}</p></div>
   <button type="button" className="sig-control sig-showcase" aria-pressed={showcase} onClick={()=>setShowcase(v=>!v)}>
    {showcase?<Minimize size={16} aria-hidden="true"/>:<Expand size={16} aria-hidden="true"/>}{showcase?ui.exit:ui.showcase}</button>
  </header>
  <div className="sig-scope"><strong>{ui.scope}</strong><span>{ui.disclaimer}</span>
   <button className="sig-motion" type="button" aria-pressed={!motion||reduceByChoice} disabled={!motion} onClick={()=>{setReduceByChoice(v=>!v);setPulse(0);}}>{ui.motionLabel}</button>
  </div>
  <section className="sig-scenarios" aria-label={ui.cases} hidden={showcase}>
   {scenes.map(({id,title,summary},i)=><button type="button" key={id} aria-pressed={scenario===id} onClick={()=>selectCase(id)}>
    <span className="sig-index" aria-hidden="true">0{i+1}</span><span><strong>{title}</strong><small>{summary}</small></span>
    <ArrowRight size={15} aria-hidden="true"/>
   </button>)}
  </section>
  <div className="sig-workspace">
   <section className="sig-panel sig-visual" aria-labelledby="sig-map-title">
    <div className="sig-panel-head"><h2 id="sig-map-title">{ui.map}</h2><span>{activeStatus} <b aria-hidden="true">·</b> {tick(event.offsetMs)}</span></div>
    <div className="sig-map" data-outcome={event.outcome}>
     <SignalLattice key={trace.id+'-'+step+'-'+pulse} step={step} pulse={motion&&!reduceByChoice&&pulse>0} outcome={event.outcome}/>
     <div className="sig-map-nodes">{events.map((item,index)=>{
      const [x,y]=signalAnchors[item.node];
      return <button type="button" key={item.id} aria-label={replayLabel(signalNodeNames[item.node],language)}
       aria-current={step===index?'step':undefined} style={{left:(x/760*100)+'%',top:(y/408*100)+'%'}}
       onClick={()=>seek(index)}><span>{String(index+1).padStart(2,'0')}</span></button>;
     })}</div>
     <div className="sig-map-label" aria-hidden="true">{replayLabel(signalNodeNames[event.node],language)}</div>
    </div>
    <ul className="sig-legend">{(['sensing','reasoning','review','record'] as const).map((channel,index)=><li key={channel} data-channel={channel}>{ui.legend[index]}</li>)}</ul>
    <div className="sig-transport">
     <button className="sig-control sig-play" type="button" onClick={play}>{playing?<Pause size={16} aria-hidden="true"/>:<Play size={16} aria-hidden="true"/>}{playing?ui.pause:ui.replay}</button>
     <button className="sig-control sig-icon" type="button" onClick={()=>seek(0)} aria-label={ui.restart} title={ui.restart}><RotateCcw size={17} aria-hidden="true"/></button>
     <button className="sig-control sig-icon" type="button" disabled={!step} onClick={()=>seek(step-1)} aria-label={ui.prev} title={ui.prev}><StepBack size={17} aria-hidden="true"/></button>
     <button className="sig-control sig-icon" type="button" disabled={step===last} onClick={()=>seek(step+1)} aria-label={ui.next} title={ui.next}><StepForward size={17} aria-hidden="true"/></button>
     <label className="sig-scrub"><span className="sr-only">{ui.scrub}</span><input type="range" min={0} max={last} value={step} aria-valuetext={replayLabel(signalNodeNames[event.node],language)} onChange={e=>seek(Number(e.currentTarget.value))}/></label>
    </div>
   </section>
   <section className="sig-panel sig-inspector" aria-labelledby="sig-inspector-title" data-outcome={event.outcome}>
    <div className="sig-panel-head"><h2 id="sig-inspector-title">{ui.inspector}</h2><span>{ui.step} {step+1}/{events.length}</span></div>
    <div className="sig-inspector-body">
     <label className="sig-mobile-node"><span>{ui.choose}</span><select value={step} onChange={e=>seek(Number(e.currentTarget.value))}>
      {events.map((e,i)=><option key={e.id} value={i}>{String(i+1).padStart(2,'0')} · {replayLabel(signalNodeNames[e.node],language)}</option>)}
     </select></label>
     <div className="sig-event-head"><span>{replayLabel(signalNodeNames[event.node],language)}</span><strong className="sig-outcome">{ui.outcomes[event.outcome]}</strong></div>
     <div className="sig-current" aria-live={playing?'off':'polite'}><h3>{event.title}</h3><p>{event.detail}</p></div>
     <dl className="sig-facts">{event.facts.map(f=><div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}</dl>
     <details className="sig-evidence" hidden={showcase}><summary>{ui.evidence} <ChevronDown size={14} aria-hidden="true"/></summary>
      <ul>{event.evidenceIds.map(ref=><li key={ref}><code>{ref}</code></li>)}</ul></details>
    </div>
   </section>
  </div>
  <section className="sig-panel sig-timeline" aria-labelledby="sig-trace-title" hidden={showcase}>
   <div className="sig-panel-head"><h2 id="sig-trace-title">{ui.trace}</h2><span>{trace.strategyId}</span></div>
   <ol>{events.map((item,i)=><li key={item.id}><button type="button" aria-current={i===step?'step':undefined} onClick={()=>seek(i)}>
    <span className="sig-index">{tick(item.offsetMs)}</span><strong>{replayLabel(signalNodeNames[item.node],language)}</strong>
    <span className="sig-trace-outcome" data-outcome={item.outcome}>{item.outcome==='continue'?'':ui.outcomes[item.outcome]}</span>
   </button></li>)}</ol>
  </section>
  <details className="sig-provenance" hidden={showcase}><summary>{ui.source} <ChevronDown size={15} aria-hidden="true"/></summary><p>{ui.modeCopy}</p></details>
 </article>;
}
