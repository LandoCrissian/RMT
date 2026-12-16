'use client';
import {useState} from 'react';
import {Activity,History,TrendingUp,AlertTriangle} from 'lucide-react';
import type {forecastReport} from '@/lib/server/scout-predict';
import type {Deployer} from '@/lib/server/scout-deployers';
import type {RecordItem} from '@/lib/scout-feed';
import {AddressArt} from './ScoutConnections';
import './scout-forecast.css';
export type Intelligence=Awaited<ReturnType<typeof forecastReport>>;
const scan='https://robinhoodchain.blockscout.com/';
const stamp=(at:number)=>new Date(at).toISOString().slice(5,16).replace('T',' ')+' UTC';
const short=(a:string)=>a.slice(0,7)+'…'+a.slice(-5);
const num=(n:number,es:boolean)=>n.toLocaleString(es?'es-US':'en-US');
export default function ScoutForecasts({data,deployers,rows,es,busy,show}:{data?:Intelligence|null;deployers?:Record<string,Deployer>;rows:RecordItem[];es:boolean;busy:boolean;show:(key:string)=>void}){
 const t=(a:string,b:string)=>es?b:a;
 const [view,setView]=useState('forecast'),[h,setH]=useState(24),[limit,setLimit]=useState(12);
 const score=data?.score.find(s=>s.h===h);
 const groups=new Map<string,Deployer[]>();
 for(const d of Object.values(deployers??{})){const list=groups.get(d.sender)??[];list.push(d);groups.set(d.sender,list);}
 const ordered=[...groups.entries()].sort((a,b)=>b[1].length-a[1].length);
 const open=(contract:string)=>{const match=rows.find(r=>r.contract===contract);if(match)show(match.key)};
 return <section className="sf">
  <div className="sf-head"><Activity size={25}/><div><h2>{t('Scout Intelligence','Inteligencia Scout')}</h2><small>{data?.checked?t('Last evaluated ','Última evaluación ')+stamp(data.checked):t('Collecting first observations','Recopilando observaciones')}</small></div></div>
  <div className="sf-tabs">{[['forecast',t('Forecasts','Pronósticos')],['momentum',t('Momentum','Impulso')],['deployers',t('Deployers','Despliegues')]].map(([k,label])=><button key={k} aria-pressed={view===k} onClick={()=>{setView(k);setLimit(12)}}>{label}</button>)}</div>
  {view==='forecast'?<>
   <p>{t('Will a recently detected token gain at least 10% more holders (minimum five)? RMT records each forecast before evaluating it.','¿Ganará un token reciente al menos un 10% de titulares (mínimo cinco)? RMT registra cada pronóstico antes de evaluarlo.')}</p>
   <div className="sf-tabs">{[1,6,24,72].map(n=><button key={n} aria-pressed={n===h} onClick={()=>setH(n)}>{n} h</button>)}</div>
   <div className="sf-kpis"><div><strong>{score?.resolved?Math.round(score.correct/score.resolved*100)+'%':'—'}</strong><small>{t('Accuracy','Acierto')}</small></div><div><strong>{score?.resolved?Math.round(score.baseline/score.resolved*100)+'%':'—'}</strong><small>{t('No-growth baseline','Base sin crecimiento')}</small></div><div><strong>{score?.resolved??'—'}</strong><small>{t('Evaluated','Evaluados')}</small></div></div>
   <small>{score?.pending??'—'} {t('pending','pendientes')} · {score?.missing??'—'} {t('missing readings','sin lectura')} · {score?.learned??'—'} {t('learned forecasts evaluated','pronósticos aprendidos evaluados')}</small>
   <details><summary>{t('Method and limitations','Método y límites')}</summary><p>{t('Cold-start rule predicts growth only after a rise in holders. After 20 completed outcomes for that trend and horizon, forecasts use a smoothed observed success rate. Each prediction is frozen. Only readings within 30 minutes after the target time qualify. Missing data is excluded from accuracy and counted separately. The feed selects tokens with reported liquidity of at least $1,000; results are conditional on this coverage. Repeated tokens and small samples can skew accuracy. Holder counts can include bots and transfers. No forecast predicts returns.','La regla inicial pronostica crecimiento si suben los titulares. Tras 20 resultados completados por tendencia y plazo, se usa una tasa de éxito suavizada. Cada pronóstico queda fijo. Solo califican lecturas hasta 30 minutos después del plazo. Los datos faltantes se cuentan aparte, sin afectar el acierto. La fuente selecciona tokens con liquidez reportada de al menos 1000 USD; los resultados dependen de esa cobertura. Tokens repetidos y muestras pequeñas pueden sesgar el acierto. Los titulares pueden incluir bots y transferencias. No se pronostican rendimientos.')}</p>{score?.brier!=null&&<small>Brier · {score.brier.toFixed(3)} {t('(lower is better)','(menor es mejor)')}</small>}</details>
   {!data?.forecasts.length&&<p className="sf-empty">{busy?t('Checking observations…','Consultando observaciones…'):t('Waiting for two fresh readings of the same token. Forecasts will appear automatically as data arrives.','Esperando dos lecturas recientes del mismo token. Los pronósticos aparecerán al llegar los datos.')}</p>}
   {data?.forecasts.slice(0,limit).map(f=>{const o=f.outcomes.find(o=>o.h===h);if(!o)return null;return <article className="sf-item" key={f.contract+f.issued}>
    <div className="sf-title"><AddressArt value={f.contract}/><div><b dir="auto">{f.name}</b><small>{short(f.contract)} · {stamp(f.issued)}</small></div></div>
    <strong>{f.start.holders} → {f.target} {t('holders','titulares')}</strong>
    <span>{o.model==='learned'?Math.round(o.p*100)+'% '+t('estimated chance','probabilidad estimada')+' · n='+o.n:t('Rule','Regla')+' · '+(o.p>=.5?t('Growth','Crecimiento'):t('Below target','Bajo la meta'))}</span>
    <small>{o.missing?t('Missing reading','Sin lectura'):o.actual!==undefined?(o.actual?t('Reached target','Meta alcanzada'):t('Below target','Bajo la meta'))+' · '+o.observed?.holders+' · '+stamp(o.observed!.at):t('Due ','Vence ')+stamp(f.issued+h*3600000)}</small>
    <div className="sf-links"><a target="_blank" rel="noopener noreferrer" href={scan+'address/'+f.contract}>Blockscout</a>{rows.some(r=>r.contract===f.contract)&&<button onClick={()=>open(f.contract)}>{t('Scout record','Registro Scout')}</button>}</div>
   </article>})}
   {(data?.forecasts.length??0)>limit&&<button className="sc-go" onClick={()=>setLimit(limit+12)}>{t('Show more','Ver más')}</button>}
  </>:view==='momentum'?<>
   <p>{t('Changes between first and latest reported samples. A 30% liquidity decline is highlighted for review; it is not evidence of malicious intent.','Cambios entre primera y última muestra. Una caída de liquidez del 30% se destaca para revisión; no demuestra intención maliciosa.')}</p>
   {!data?.movement.length&&<p className="sf-empty">{t('No comparable fresh token readings yet.','Aún no hay lecturas recientes comparables.')}</p>}
   {data?.movement.slice(0,limit).map(m=><article className="sf-item" key={m.contract}><div className="sf-title"><AddressArt value={m.contract}/><div><b dir="auto">{m.name}</b><small>{short(m.contract)}</small></div></div>
    <span><TrendingUp size={16}/> {t('Holders','Titulares')} {m.holders>=0?'+':''}{num(m.holders,es)} · {num(m.holderStart,es)} → {num(m.holderStart+m.holders,es)}</span>
    <span><span className={m.drop?'sf-risk':''}>{m.drop&&<AlertTriangle size={16}/>} {t('Liquidity','Liquidez')} {m.liquidity>=0?'+':''}{Math.round(m.liquidity/m.liquidityStart*100)}%</span> · ${num(m.liquidityStart,es)} → ${num(m.liquidityStart+m.liquidity,es)}</span>
    <small>Crius · {stamp(m.from)} / {stamp(m.to)}</small><div className="sf-links"><a href={scan+'address/'+m.contract} target="_blank" rel="noopener noreferrer">Blockscout</a>{rows.some(r=>r.contract===m.contract)&&<button onClick={()=>open(m.contract)}>{t('Scout record','Registro Scout')}</button>}</div>
   </article>)}
   {(data?.movement.length??0)>limit&&<button className="sc-go" onClick={()=>setLimit(limit+12)}>{t('Show more','Ver más')}</button>}
  </>:<>
   <p>{t('Compare verified creation transactions for public NFT discoveries. The transaction sender may be a factory user or service and does not establish the creator’s identity. Coverage is partial.','Compara transacciones de creación verificadas de NFT públicos. El remitente puede usar una fábrica o servicio y no establece la identidad del creador. Cobertura parcial.')}</p>
   {!ordered.length&&<p className="sf-empty">{t('Waiting for verified creation receipts from the discovery collector.','Esperando recibos de creación verificados del recolector.')}</p>}
   {ordered.slice(0,limit).map(([sender,list])=><article className="sf-item" key={sender}><div className="sf-title"><AddressArt value={sender}/><div><b>{short(sender)}</b><small>{list.length} {t('observed deployments','despliegues observados')}</small></div></div><a href={scan+'address/'+sender} target="_blank" rel="noopener noreferrer">{t('Sender address','Dirección remitente')}</a>
    {list.slice(0,20).map(d=><div className="sf-deploy" key={d.contract}>{rows.some(r=>r.contract===d.contract)?<button onClick={()=>open(d.contract)}>{rows.find(r=>r.contract===d.contract)?.name??short(d.contract)}</button>:<a href={scan+'address/'+d.contract} target="_blank" rel="noopener noreferrer">{short(d.contract)}</a>}<a href={scan+'tx/'+d.tx} target="_blank" rel="noopener noreferrer">{d.source==='direct-receipt'?t('Direct creation','Creación directa'):t('Factory creation','Creación por fábrica')} · #{d.block}</a></div>)}</article>)}
   {ordered.length>limit&&<button className="sc-go" onClick={()=>setLimit(limit+12)}>{t('Show more','Ver más')}</button>}
  </>}
 </section>
}
