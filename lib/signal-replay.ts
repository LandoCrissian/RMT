/** Public illustrative traces only. This module has no provider, wallet or order interface. */
export const signalNodes = ['market','opportunity','strategy','memory','eligibility','liquidity','risk','decision','ledger','performance'] as const;
export type SignalNode = typeof signalNodes[number];
export type ReplayLocale = 'en'|'es';
export type SignalMode = 'simulation'|'historical-replay'|'live-observation';
export type SignalOutcome = 'continue'|'allow-paper'|'reject'|'recorded';
export type ReplayCase = 'thin'|'stale'|'paper';
export type ReplayFact = {label:string; value:string};
export type ReplayEvent = {
  id:string; offsetMs:number; node:SignalNode; from?:SignalNode; outcome:SignalOutcome;
  title:string; detail:string; evidenceIds:readonly string[]; facts:readonly ReplayFact[];
};
type Bilingual = readonly [string,string];
type Fixture = {asset:string; change:number; proposal:number; depth:number; age:number; fee:number; title:Bilingual; summary:Bilingual};
const data:Record<ReplayCase,Fixture> = {
 thin:{asset:'XYZ',change:2.4,proposal:2500,depth:800,age:8,fee:0,title:['Thin liquidity','Liquidez insuficiente'],summary:['A strong signal meets a shallow market.','Una señal fuerte llega a un mercado poco profundo.']},
 stale:{asset:'DEF',change:3.1,proposal:1500,depth:6400,age:90,fee:0,title:['Stale market evidence','Datos de mercado vencidos'],summary:['A quote arrives too old to trust.','La cotización es demasiado antigua para confiar en ella.']},
 paper:{asset:'ABC',change:1.8,proposal:2000,depth:6400,age:6,fee:12,title:['Checks passed','Controles superados'],summary:['A position opens in the paper ledger only.','La posición se abre solo en el registro simulado.']},
};
export const replayCases = ['thin','stale','paper'] as const;
export const policy = { strategyId:'momentum-demo-v1', cashCents:10000, minDepthCents:2500, maxAgeSeconds:30, exposureCapCents:2500 } as const;
export const signalNodeNames:Record<SignalNode,Bilingual> = {
 market:['Market observations','Observaciones'],opportunity:['Opportunity','Oportunidad'],strategy:['Strategy','Estrategia'],
 memory:['Memory','Memoria'],eligibility:['Wallet eligibility','Elegibilidad'],liquidity:['Liquidity','Liquidez'],
 risk:['Risk checks','Control de riesgo'],decision:['Decision','Decisión'],ledger:['Accounting','Contabilidad'],performance:['Performance','Rendimiento'],
};
export function replayLabel(value:Bilingual,lang:ReplayLocale){return value[lang==='es'?1:0];}
export function replayScenarios(lang:ReplayLocale){return replayCases.map(id=>({id,title:replayLabel(data[id].title,lang),summary:replayLabel(data[id].summary,lang)}));}

export function buildReplay(id:ReplayCase,lang:ReplayLocale){
 const f=data[id], {cashCents,minDepthCents,maxAgeSeconds,exposureCapCents,strategyId}=policy;
 const t=(en:string,es:string)=>replayLabel([en,es],lang);
 const money=(cents:number,fraction=cents%100?2:0)=>new Intl.NumberFormat(lang==='es'?'es-US':'en-US',{style:'currency',currency:'USD',minimumFractionDigits:fraction,maximumFractionDigits:fraction}).format(cents/100);
 const percent=new Intl.NumberFormat(lang==='es'?'es-ES':'en-US',{style:'percent',maximumFractionDigits:1,minimumFractionDigits:1}).format(f.change/100);
 const eligible=true; // Explicit fixture input. No wallet inspection or connection.
 const enough=f.depth>=Math.max(minDepthCents,f.proposal), fresh=f.age<=maxAgeSeconds,
    within=f.proposal<=exposureCapCents, affordable=f.proposal+f.fee<=cashCents;
 const approved=eligible&&enough&&fresh&&within&&affordable;
 const debit=approved?f.proposal+f.fee:0;
 const events:ReplayEvent[]=[];
 const add=(node:SignalNode,offsetMs:number,title:string,detail:string,evidence:readonly string[], facts:readonly ReplayFact[],outcome:SignalOutcome='continue')=>{
  events.push({id:id+'-'+node,node,offsetMs,from:events.at(-1)?.node,outcome,title,detail,evidenceIds:evidence.map(e=>'fixture:'+id+':'+e),facts});
 };
 const fact=(en:string,es:string,value:string)=>({label:t(en,es),value});
 add('market',0,t('A market update arrives','Llega un dato de mercado'),t('The replay receives a timestamped, synthetic market observation. It has no connection to an exchange.','La repetición recibe un dato de mercado sintético con marca de tiempo. No hay conexión con un mercado.'),['observation'],[fact('Fixture asset','Activo ficticio',f.asset),fact('Observed move','Variación observada','+'+percent)]);
 add('opportunity',1200,t('Momentum flags an opportunity','El impulso señala una oportunidad'),t('The price move is worth investigating. A candidate is not permission to trade.','Vale la pena examinar el movimiento del precio. Una oportunidad no autoriza una operación.'),['observation'],[fact('Candidate','Oportunidad',f.asset),fact('Next','Siguiente',t('Evaluate a proposal','Evaluar una propuesta'))]);
 add('strategy',2400,t('Strategy proposes a paper entry','La estrategia propone una entrada simulada'),t('The momentum strategy proposes a fixed paper-only size. A separate set of checks can veto it.','La estrategia de impulso propone un importe simulado fijo. Un conjunto de controles independiente puede vetarlo.'),['strategy','proposal'],[fact('Proposed size','Importe propuesto',money(f.proposal)),fact('Strategy ID','ID de estrategia',strategyId)]);
 add('memory',3600,t('Memory supplies the prior context','La memoria aporta el contexto anterior'),t('The scenario retrieves its starting cash and an earlier stored quote. Later prices are not substituted into the replay.','El escenario recupera el efectivo inicial y una cotización anterior guardada. La repetición no sustituye el precio por datos posteriores.'),['snapshot','quote'],[fact('Starting cash','Efectivo inicial',money(cashCents)),fact('Quote age at decision','Antigüedad al decidir',f.age+' s')]);
 add('eligibility',4800,t('Eligibility is scoped to paper','La elegibilidad solo aplica a la simulación'),t('This fixture is eligible for simulation. No address, balance, permission, or wallet was queried.','Este escenario permite la simulación. No se consultó ninguna dirección, saldo, permiso ni cartera.'),['scope'],[fact('Eligibility','Elegibilidad',t('Paper fixture only','Solo escenario simulado')),fact('Wallet access','Acceso a carteras',t('Not connected','Sin conexión'))]);
 add('liquidity',6000,t('The quote is inspected','Se inspecciona la cotización'),t('The replay compares displayed depth, quote age, and modeled costs. A chart price does not guarantee capacity.','La repetición compara la profundidad, la antigüedad de la cotización y los costes simulados. El precio del gráfico no garantiza capacidad.'),['quote','proposal'],[fact('Displayed depth','Profundidad visible',money(f.depth)),fact('Quote age','Antigüedad',f.age+' s'),...(id==='paper'?[fact('Modeled cost','Coste simulado',money(f.fee))]:[])]);
 add('risk',7200,approved?t('Risk checks allow paper only','Los controles permiten solo la simulación'):t('A deterministic rule vetoes the proposal','Una regla determinista veta la propuesta'),approved
  ?t('Depth, freshness, exposure and available cash satisfy the fixture policy. The approval cannot authorize a real order.','La profundidad, vigencia, exposición y efectivo cumplen las reglas del escenario. La aprobación no autoriza una orden real.')
  :!enough?t('Only $8 is displayed against a $25 minimum. The strategy cannot override the liquidity rule.','Solo hay $8 de profundidad frente a un mínimo de $25. La estrategia no puede anular la regla de liquidez.')
  :t('The quote is 90 seconds old against a 30-second limit. The strategy cannot override the freshness rule.','La cotización tiene 90 segundos frente a un límite de 30. La estrategia no puede anular la regla de vigencia.'),
  ['policy','quote','snapshot','scope'],[
   fact('Depth threshold','Umbral de profundidad',money(minDepthCents)),
   fact('Age limit','Límite de antigüedad',maxAgeSeconds+' s'),
   fact('Exposure cap','Límite de exposición',money(exposureCapCents)),
   fact('Liquidity check','Control de liquidez',enough?t('Passed','Superado'):t('Failed','No superado')),
   fact('Freshness check','Control de vigencia',fresh?t('Passed','Superado'):t('Failed','No superado')),
   fact('Size and cash check','Control de importe y efectivo',within&&affordable?t('Passed','Superado'):t('Failed','No superado')),
  ],approved?'allow-paper':'reject');
 add('decision',8400,approved?t('A paper fill is modeled','Se simula una ejecución'):t('No simulated trade','No hay operación simulada'),approved
  ?t('The fixture models the proposal and its costs. No order is sent to a venue.','El escenario simula la propuesta y sus costes. No se envía una orden a ningún mercado.')
  :t('The gate rejected the proposal. The replay records a deliberate decision to do nothing.','El control rechazó la propuesta. La repetición registra la decisión de no actuar.'),['decision','policy'],[fact('Outcome','Resultado',approved?t('Paper only','Solo simulación'):t('Rejected','Rechazado')),fact('Modeled debit','Débito simulado',money(debit,2))],approved?'allow-paper':'reject');
 add('ledger',9600,t('The paper ledger updates','Se actualiza el registro simulado'),approved
  ?t('One paper position is open. The modeled entry cost is deducted from the starting cash.','Hay una posición simulada abierta. El coste simulado de entrada se resta del efectivo inicial.')
  :t('With no fill, cash is unchanged and no position opens.','Sin ejecución, el efectivo no cambia y no se abre ninguna posición.'),['ledger','decision'],[fact('Ending cash','Efectivo final',money(cashCents-debit,2)),fact('Open paper positions','Posiciones simuladas abiertas',approved?'1':'0')],'recorded');
 add('performance',10800,t('The trace closes, not the research','Se cierra la traza, no el análisis'),t('This replay records one decision and its accounting. It cannot establish strategy performance or profitability. No gain or loss was realized.','La repetición registra una decisión y su contabilidad. No permite estimar el rendimiento ni la rentabilidad de la estrategia. No se realizó ninguna ganancia ni pérdida.'),['ledger','decision'],[fact('Realized P&L','Resultado realizado',money(0,2)),fact('Performance assessment','Evaluación del rendimiento',t('Not evaluated','Sin evaluar'))],'recorded');
 return {id,mode:'simulation' as const,strategyId,events,approved,cashCents:cashCents-debit};
}
export function boundedStep(raw:number,length:number){return Number.isFinite(raw)?Math.min(length-1,Math.max(0,Math.floor(raw))):0;}
