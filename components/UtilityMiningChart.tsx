'use client';
import {useId} from 'react';
import {PAPER_HOUR,type MarketSample} from '@/lib/lammb-paper';
import {utilityCount} from '@/lib/utility-presentation';
import {UtilityNotice} from './utility-ui';

type Point=Pick<MarketSample,'hour'|'ask'|'hashvalue'>;
const clock=(n:number)=>new Date(n).toISOString().slice(0,16).replace('T',' ')+' UTC';
export function UtilityMiningChart({points,es=false}:{points:Point[];es?:boolean}){
  const t=(en:string,sp:string)=>es?sp:en;
  const sats=(n:number)=>utilityCount(n,es?'es':'en')+' sats';
  const day=(n:number)=>new Intl.DateTimeFormat(es?'es':'en-US',{month:'short',day:'numeric',timeZone:'UTC'}).format(n);
  const id=useId(),w=720,h=228,l=16,r=16,top=24,bottom=20;
  if(!points.length)return <UtilityNotice>{t("Waiting for a verified snapshot. The chart only plots observations from the monitoring feed.","Esperando datos verificados. El gráfico solo muestra observaciones del sistema de seguimiento.")}</UtilityNotice>;
  const values=points.flatMap(p=>[p.ask,p.hashvalue]),rawMin=Math.min(...values),rawMax=Math.max(...values);
  const step=Math.max(1000,Math.ceil((rawMax-rawMin)/3000)*1000);
  const lo=Math.max(0,Math.floor(rawMin/step)*step-step),hi=Math.ceil(rawMax/step)*step+step;
  const first=points[0],last=points.at(-1)!,span=last.hour-first.hour;
  const x=(v:number)=>span?l+(v-first.hour)/span*(w-l-r):w/2;
  const y=(v:number)=>h-bottom-(v-lo)/(hi-lo)*(h-top-bottom);
  const ticks=Array.from({length:4},(_,i)=>lo+i*(hi-lo)/3);
  const color={ask:'#eec27c',hashvalue:'#dafa82'};
  return <figure className="lm-chart" aria-labelledby={id+'-cap'}>
    <figcaption id={id+'-cap'}><span><i className="ut-series-dash" aria-hidden="true"/> {t("Braiins rental quote","Cotización de alquiler de Braiins")}</span><span><i className="ut-series-line" aria-hidden="true"/> {t("Bitcoin gross benchmark","Referencia bruta de Bitcoin")}</span></figcaption>
    <div className="lm-chart-grid"><div className="lm-axis" aria-hidden="true">{ticks.map(n=><span key={n} style={{top:(y(n)/h*100)+'%'}}>{Math.round(n/1000)}k</span>)}</div>
      <svg viewBox={'0 0 '+w+' '+h} preserveAspectRatio="none" role="img" aria-label={es?'Cotizaciones por hora en sats por PH/s-día. Último alquiler '+sats(last.ask)+'; referencia bruta '+sats(last.hashvalue)+'. Los huecos indican datos ausentes.':'Hourly quotes in sats per PH per day. Latest rental '+sats(last.ask)+'; gross benchmark '+sats(last.hashvalue)+'. Gaps indicate missing observations.'}>
        {ticks.map(n=><line key={n} x1={0} y1={y(n)} x2={w} y2={y(n)} stroke="#303a36" strokeDasharray="4 6" vectorEffect="non-scaling-stroke"/>)}
        {(['ask','hashvalue'] as const).map(key=><g key={key}>
          <path d={points.map((p,i)=>(i&&p.hour-points[i-1].hour===PAPER_HOUR?'L':'M')+x(p.hour)+' '+y(p[key])).join(' ')} stroke={color[key]} strokeDasharray={key==='ask'?'6 4':undefined} strokeWidth="2.5" fill="none" vectorEffect="non-scaling-stroke"/>
          {points.map((p,i)=>points.length<=24||i===points.length-1?<circle key={p.hour} cx={x(p.hour)} cy={y(p[key])} r={i===points.length-1?5:3} fill={color[key]}/>:null)}
        </g>)}
      </svg>
    </div>
    <div className="lm-dates"><span>{day(first.hour)} UTC</span><span>{clock(last.hour)}</span></div>
    <div className="ut-chart-values"><span>{t("Latest rental","Último alquiler")} <strong>{sats(last.ask)}</strong></span><span>{t("Latest gross benchmark","Última referencia bruta")} <strong>{sats(last.hashvalue)}</strong></span></div>
    <p className="lm-chart-note">{points.length} {points.length===1?t('recorded hour','hora registrada'):t('recorded hours','horas registradas')} · {t('sats per PH/s-day · missing hours are not interpolated','sats por PH/s-día · no se interpolan las horas sin datos')}</p>
  </figure>;
}
