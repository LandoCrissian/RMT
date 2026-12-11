'use client';
import {useEffect,useRef,useState,type Ref} from 'react';
import {Radar,Layers,FlaskConical} from 'lucide-react';
import {usePublicLocale} from './PublicLocaleContext';
import './research.css';

function Iris({color}:{color:string}){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const ctx=ref.current?.getContext('2d');
  if(!ctx)return;
  const {sin,cos,PI}=Math;
  ctx.clearRect(0,0,960,740);
  ctx.globalCompositeOperation='lighter';
  ctx.strokeStyle=color;
  for(let i=0;i<420;i++){
   const a=i*PI/210;
   ctx.globalAlpha=.11+.28*Math.pow(cos(3*a+.7),6);
   ctx.lineWidth=i%10===0?2:.85;
   ctx.beginPath();
   ctx.ellipse(480+193*cos(a),370+173*sin(a),172+37*cos(3*a),64+30*sin(3*a),a+.75+.2*cos(3*a),0,2*PI);
   ctx.stroke();
  }
  ctx.globalAlpha=.7;
  for(const r of [33,85,318,365]){
   ctx.setLineDash([2,r===318?6:15]);
   ctx.beginPath();ctx.arc(480,370,r,0,PI*2);ctx.stroke();
  }
 },[color]);
 return <canvas ref={ref} width="960" height="740" aria-hidden="true"/>;
}

export default function Research({browse,count,radar,headingRef}:{browse:()=>void;count:number;radar:string;headingRef:Ref<HTMLHeadingElement>}){
 const {language,t}=usePublicLocale(), es=language==='es';
 const [open,setOpen]=useState(false);
 const [choice,setChoice]=useState(0);
 const cases=es?[
  ['Otra firma','Falta evidencia','La segunda firma es válida, pero no sabemos a qué clave pertenece.'],
  ['Misma clave','Sin aprobación','Las dos firmas proceden de la misma clave. Solo cuenta una.'],
  ['Clave distinta','Aprobado','Las firmas proceden de dos claves autorizadas distintas. Se cumple la regla.']
 ]:[
  ['Unknown key','Unresolved','The second signature is valid, but we don’t know which key signed it.'],
  ['Same key','Not approved','Both signatures came from the same key. Only one counts.'],
  ['Different key','Approved','Two distinct authorized keys signed. The request meets the rule.']
 ];
 const color=open?['#8fefff','#ffad73','#ceff35'][choice]:'#ceff35';
 return <section className="rmt-lab" aria-labelledby="lab-head">
  <div className="lab-stage">
   <Iris color={color}/>
   <div className="lab-copy">
    <div className="lab-label"><FlaskConical size={17}/>{es?'Investigación independiente':'Independent research'}</div>
    <h1 id="lab-head" ref={headingRef} tabIndex={-1}>RMT Sentinel<span>.</span></h1>
    <p>{es?'¿Dos firmas prueban que dos personas aprobaron una solicitud? Explora cómo RMT evalúa los permisos cuando faltan datos.':'Do two signatures prove two people approved a request? Explore how RMT tests what a digital signature can actually tell us.'}</p>
    <button className="lab-try" aria-expanded={open} aria-controls="lab-case" onClick={()=>setOpen(!open)}>{open?(es?'Cerrar demo':'Close demo'):(es?'Probar la demo':'Try the demo')}</button>
   </div>
  </div>
  <div hidden={!open} id="lab-case">
   <h2>{es?'Dos firmas, ¿cuántas claves?':'Two signatures. How many keys?'}</h2>
   <p>{es?'Esta simulación exige dos claves autorizadas distintas. La primera ya firmó. Cambia lo que sabemos de la segunda firma.':'This example requires two different authorized keys. One has already signed. Change what we know about the second signature.'}</p>
   <div role="group" aria-label={es?'Segunda firma':'Second signature'}>{cases.map(([name],i)=><button key={i} aria-pressed={choice===i} onClick={()=>setChoice(i)}>{name}</button>)}</div>
   <p aria-live="polite"><strong style={{color}}>{cases[choice][1]}</strong> {cases[choice][2]}</p>
   <p>{es?'Una persona puede controlar ambas claves. Esta demo educativa funciona en tu navegador y no comprueba billeteras reales.':'One person could control both keys. This teaching demo runs in your browser and never checks a real wallet.'}</p>
  </div>
  <div className="lab-tools">
   <button onClick={browse}><Layers size={19}/>{t('Browse projects')}{count>0&&<span>{count}</span>}</button>
   <a href={radar}><Radar size={20}/>Mint Radar</a>
  </div>
 </section>;
}
