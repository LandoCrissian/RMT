'use client';

import {useEffect,useMemo,useRef,useState} from 'react';
import {ArrowRight,ChevronDown,Expand,Minimize,Pause,Play,RotateCcw,StepBack,StepForward} from 'lucide-react';
import {buildReplay,boundedStep,replayLabel,replayScenarios,signalNodeNames,type ReplayCase,type ReplayLocale,type SignalOutcome} from '@/lib/signal-replay';
import {sampleSimulation,type NeuralFrame} from '@/lib/neural-core';
import {NeuralCanvas} from './NeuralCanvas';
import {SignalLattice,signalAnchors} from './SignalLattice';
import './signal-room.css';

const words = {
 en:{room:'Signal Room',brand:'LAMMB LABS',intro:'Watch synthetic signals travel through the LAMMB research brain. Select a neuron to inspect its evidence.',
 scope:'Research simulation',disclaimer:'Synthetic events · No live feed or real orders',cases:'Research scenarios',map:'Neural Core',inspector:'Evidence inspector',activity:'Simulation activity',history:'Scenario archive',follow:'Follow simulation',memory:'Memory',veto:'Veto',
 replay:'Resume simulation',pause:'Pause simulation',restart:'Restart',prev:'Previous event',next:'Next event',scrub:'Replay position',showcase:'Showcase',exit:'Exit showcase',
 ready:'Ready',running:'Simulating',stopped:'Paused',complete:'Complete',step:'Step',trace:'Event trace',choose:'Inspect a node',evidence:'Evidence references',source:'Mode and provenance',
 legend:['Observe','Evaluate','Decide','Record'],motionLabel:'Reduce motion', modeCopy:'This release shows illustrative simulations only. Historical replay would display authorized recorded events with their original timestamps. Live observation would display verified telemetry, never a simulated order. Neither feed is connected here.',
 outcomes:{continue:'In review',reject:'Rejected','allow-paper':'Paper only',recorded:'Recorded'}},
 es:{room:'Sala de señales',brand:'LAMMB LABS',intro:'Observa cómo las señales sintéticas recorren el cerebro de investigación de LAMMB. Selecciona una neurona para revisar su evidencia.',
 scope:'Simulación de investigación',disclaimer:'Eventos sintéticos · Sin datos en vivo ni órdenes reales',cases:'Escenarios de investigación',map:'Núcleo neuronal',inspector:'Inspector de evidencia',activity:'Actividad simulada',history:'Archivo de escenarios',follow:'Seguir la simulación',memory:'Memoria',veto:'Veto',
 replay:'Reanudar simulación',pause:'Pausar simulación',restart:'Reiniciar',prev:'Evento anterior',next:'Evento siguiente',scrub:'Posición en la repetición',showcase:'Presentación',exit:'Salir de presentación',
 ready:'Lista',running:'Simulando',stopped:'En pausa',complete:'Completa',step:'Paso',trace:'Traza de eventos',choose:'Inspeccionar un nodo',evidence:'Referencias de evidencia',source:'Modo y procedencia',
 legend:['Observar','Evaluar','Decidir','Registrar'],motionLabel:'Reducir movimiento', modeCopy:'Esta versión solo muestra simulaciones ilustrativas. Una repetición histórica mostraría eventos registrados y autorizados con sus horas originales. La observación en vivo mostraría telemetría verificada, nunca órdenes simuladas. Aquí no hay ninguna de esas fuentes conectada.',
 outcomes:{continue:'En evaluación',reject:'Rechazado','allow-paper':'Solo simulación',recorded:'Registrado'}},
} as const satisfies Record<ReplayLocale,{outcomes:Record<SignalOutcome,string>} & Record<string,unknown>>;

export function SignalRoom({language='en'}:{language?:ReplayLocale}){
 const [selection,setSelection]=useState<{fixture:ReplayCase;step:number}|null>(null);
 const [paused,setPaused]=useState(false),[visible,setVisible]=useState(false);
 const [showcase,setShowcase]=useState(false),[motion,setMotion]=useState(false),[reduceByChoice,setReduceByChoice]=useState(false);
 const [recent,setRecent]=useState<NeuralFrame[]>([]);
 const clock=useRef(0),elapsed=useRef(8_080);
 const traces=useMemo(()=>({
  thin:buildReplay('thin',language),stale:buildReplay('stale',language),paper:buildReplay('paper',language),
 }),[language]);
 const fixtureEvents=useMemo(()=>({thin:traces.thin.events,stale:traces.stale.events,paper:traces.paper.events}),[traces]);
 const ui=words[language],scenes=useMemo(()=>replayScenarios(language),[language]);
 const scenario=selection?.fixture??recent[0]?.fixture??'thin', trace=traces[scenario],events=trace.events;
 const step=boundedStep(selection?.step??(recent[0]?events.findIndex(e=>e.id===recent[0].event.id):0),events.length),event=events[step],last=events.length-1;
 const tick=(ms:number)=>'+'+(ms/1000).toFixed(1).replace('.',language==='es'?',':'.')+' s';
 const activeStatus=paused?ui.stopped:ui.running;
 useEffect(()=>{
  const query=window.matchMedia('(prefers-reduced-motion: reduce)');
  const sync=()=>setMotion(!query.matches);
  const visibility=()=>setVisible(!document.hidden);
  sync();visibility();query.addEventListener('change',sync);document.addEventListener('visibilitychange',visibility);
  return ()=>{query.removeEventListener('change',sync);document.removeEventListener('visibilitychange',visibility);};
 },[]);
 useEffect(()=>{
  if(!visible||paused)return;
  clock.current=performance.now()-elapsed.current;
  const update=()=>setRecent(sampleSimulation(fixtureEvents,performance.now()-clock.current).recent);
  update();
  const timer=window.setInterval(update,300);
  return ()=>{window.clearInterval(timer);elapsed.current=performance.now()-clock.current;};
 },[visible,paused,fixtureEvents]);
 useEffect(()=>{
  if(!showcase)return;
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape')setShowcase(false);};
  window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key);
 },[showcase]);
 function selectCase(value:ReplayCase){setSelection({fixture:value,step:0});}
 function seek(value:number,fixture=scenario){setSelection({fixture,step:boundedStep(value,events.length)});}
 return <article className="sig-room" data-showcase={showcase}>
  <header className="sig-header">
   <div><p className="sig-kicker"><span aria-hidden="true"/> {ui.brand} <span className="sig-divider" aria-hidden="true">/</span> RMT</p>
    <h1>{ui.room}</h1><p className="sig-intro">{ui.intro}</p></div>
   <button type="button" className="sig-control sig-showcase" aria-pressed={showcase} onClick={()=>setShowcase(v=>!v)}>
    {showcase?<Minimize size={16} aria-hidden="true"/>:<Expand size={16} aria-hidden="true"/>}{showcase?ui.exit:ui.showcase}</button>
  </header>
  <div className="sig-scope"><strong>{ui.scope}</strong><span>{ui.disclaimer}</span>
   <button className="sig-motion" type="button" aria-pressed={!motion||reduceByChoice} disabled={!motion} onClick={()=>setReduceByChoice(v=>!v)}>{ui.motionLabel}</button>
  </div>
  <div className="sig-workspace">
   <section className="sig-panel sig-visual" aria-labelledby="sig-map-title">
    <div className="sig-panel-head"><h2 id="sig-map-title">{ui.map}</h2><div className="nc-tools"><span className="nc-state" data-paused={paused}>{activeStatus}</span>
     <button className="sig-control nc-pause" type="button" onClick={()=>setPaused(v=>!v)}>{paused?<Play size={15} aria-hidden="true"/>:<Pause size={15} aria-hidden="true"/>}{paused?ui.replay:ui.pause}</button></div></div>
    <div className="sig-map" data-outcome={event.outcome}>
     <SignalLattice step={selection?step:0} outcome={selection?event.outcome:'continue'}/>
     <NeuralCanvas traces={fixtureEvents} clock={clock} enabled={motion&&!reduceByChoice&&!paused} visible={visible}/>
     <div className="sig-map-nodes">{events.map((item,index)=>{
      const [x,y]=signalAnchors[item.node];
      return <button type="button" key={item.node} aria-label={replayLabel(signalNodeNames[item.node],language)}
       aria-current={selection&&step===index?'step':undefined} style={{left:(x/760*100)+'%',top:(y/408*100)+'%'}}
       onClick={()=>seek(index)}><span>{replayLabel(signalNodeNames[item.node],language)}</span></button>;
     })}</div>
     <div className="sig-map-label" aria-hidden="true">{replayLabel(signalNodeNames[event.node],language)}</div>
    </div>
    <ul className="sig-legend">{(['sensing','reasoning','review','record'] as const).map((channel,index)=><li key={channel} data-channel={channel}>{ui.legend[index]}</li>)}<li data-channel="memory">{ui.memory}</li><li data-channel="veto">{ui.veto}</li></ul>
   </section>
   <section className="sig-panel sig-inspector" aria-labelledby="sig-inspector-title" data-outcome={event.outcome}>
    <div className="sig-panel-head"><h2 id="sig-inspector-title">{ui.inspector}</h2><span>{ui.step} {step+1}/{events.length}</span></div>
    <div className="sig-inspector-body">
     <label className="sig-mobile-node"><span>{ui.choose}</span><select value={step} onChange={e=>seek(Number(e.currentTarget.value))}>
      {events.map((e,i)=><option key={e.id} value={i}>{String(i+1).padStart(2,'0')} · {replayLabel(signalNodeNames[e.node],language)}</option>)}
     </select></label>
     <div className="sig-event-head"><span>{replayLabel(signalNodeNames[event.node],language)}</span><strong className="sig-outcome">{ui.outcomes[event.outcome]}</strong></div>
     <div className="sig-current" aria-live={selection?'polite':'off'}><h3>{event.title}</h3><p>{event.detail}</p></div>
     <dl className="sig-facts">{event.facts.map(f=><div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}</dl>
     {selection&&<button type="button" className="sig-control nc-follow" onClick={()=>setSelection(null)}>{ui.follow}</button>}
     <details className="sig-evidence" hidden={showcase}><summary>{ui.evidence} <ChevronDown size={14} aria-hidden="true"/></summary>
      <ul>{event.evidenceIds.map(ref=><li key={ref}><code>{ref}</code></li>)}</ul></details>
    </div>
   </section>
  </div>
  <section className="sig-panel nc-feed" hidden={showcase} aria-labelledby="nc-activity">
   <div className="sig-panel-head"><h2 id="nc-activity">{ui.activity}</h2><span>{ui.scope}</span></div>
   <ul>{recent.map(({key,fixture,event:e})=><li key={key}><button type="button" onClick={()=>seek(traces[fixture].events.findIndex(item=>item.id===e.id),fixture)}>
    <span>{scenes.find(c=>c.id===fixture)?.title} · {tick(e.offsetMs)}</span><strong>{e.title}</strong>
   </button></li>)}</ul>
  </section>
  <details className="sig-provenance nc-archive" hidden={showcase}><summary>{ui.history} <ChevronDown size={15} aria-hidden="true"/></summary>
  <section className="sig-scenarios" aria-label={ui.cases} hidden={showcase}>
   {scenes.map(({id,title,summary},i)=><button type="button" key={id} aria-pressed={scenario===id} onClick={()=>selectCase(id)}>
    <span className="sig-index" aria-hidden="true">0{i+1}</span><span><strong>{title}</strong><small>{summary}</small></span>
    <ArrowRight size={15} aria-hidden="true"/>
   </button>)}
  </section>
    <div className="sig-transport">
     <button className="sig-control sig-icon" type="button" onClick={()=>seek(0)} aria-label={ui.restart} title={ui.restart}><RotateCcw size={17} aria-hidden="true"/></button>
     <button className="sig-control sig-icon" type="button" disabled={!step} onClick={()=>seek(step-1)} aria-label={ui.prev} title={ui.prev}><StepBack size={17} aria-hidden="true"/></button>
     <button className="sig-control sig-icon" type="button" disabled={step===last} onClick={()=>seek(step+1)} aria-label={ui.next} title={ui.next}><StepForward size={17} aria-hidden="true"/></button>
     <label className="sig-scrub"><span className="sr-only">{ui.scrub}</span><input type="range" min={0} max={last} value={step} aria-valuetext={replayLabel(signalNodeNames[event.node],language)} onChange={e=>seek(Number(e.currentTarget.value))}/></label>
    </div>

  <section className="sig-panel sig-timeline" aria-labelledby="sig-trace-title" hidden={showcase}>
   <div className="sig-panel-head"><h2 id="sig-trace-title">{ui.trace}</h2><span>{trace.strategyId}</span></div>
   <ol>{events.map((item,i)=><li key={item.id}><button type="button" aria-current={i===step?'step':undefined} onClick={()=>seek(i)}>
    <span className="sig-index">{tick(item.offsetMs)}</span><strong>{replayLabel(signalNodeNames[item.node],language)}</strong>
    <span className="sig-trace-outcome" data-outcome={item.outcome}>{item.outcome==='continue'?'':ui.outcomes[item.outcome]}</span>
   </button></li>)}</ol>
  </section>
  </details>
  <details className="sig-provenance" hidden={showcase}><summary>{ui.source} <ChevronDown size={15} aria-hidden="true"/></summary><p>{ui.modeCopy}</p></details>
 </article>;
}
