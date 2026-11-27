import {signalNodes,type ReplayCase,type ReplayEvent,type SignalMode,type SignalNode,type SignalOutcome} from './signal-replay';

export const cycleMs=12_000;
export const effectMs=1_420;
export const fixtureLanes=[{id:'thin',shift:0},{id:'stale',shift:4_030},{id:'paper',shift:8_080}] as const;
export type NeuralFrame={key:string;event:ReplayEvent;age:number;lane:number;fixture:ReplayCase};
export function sampleSimulation(traces:Readonly<Record<ReplayCase,readonly ReplayEvent[]>>,ms:number,withRecent=true){
 const frames:NeuralFrame[]=[], recent:NeuralFrame[]=[];
 for(const [lane,{id,shift}] of fixtureLanes.entries()){
  for(const event of traces[id]){
   const base=ms-shift-event.offsetMs;
   if(base<0)continue;
   const cycle=Math.floor(base/cycleMs),age=base-cycle*cycleMs;
   const frame={key:`fixture:${id}:${cycle}:${event.id}`,event,age,lane,fixture:id};
   if(age<effectMs)frames.push(frame);
   if(withRecent)recent.push(frame);
  }
 }
 return {frames, recent:recent.sort((a,b)=>a.age-b.age).slice(0,5)};
}

export const neuralSources=['lammb-scout','nft-mint-desk','market-agents','strategy-research','treasury-intelligence'] as const;
export type NeuralSource=typeof neuralSources[number];
export type ExternalMode=Exclude<SignalMode,'simulation'>;
export type AuthorizedNeuralEvent=Readonly<{
 streamId:string; eventId:string; sequence:number; occurredAt:number; node:SignalNode;
 from?:SignalNode; outcome:SignalOutcome; evidenceRefs:readonly string[];
}>;
export type AuthorizedNeuralBatch=Readonly<{
 schemaVersion:1; source:NeuralSource; mode:ExternalMode; events:readonly AuthorizedNeuralEvent[];
}>;
/** Accept only after the server has authorized and redacted the batch. This seam is not an endpoint. */
export function createNeuralIngestor(mode:ExternalMode){
 const latest=new Map<string,number>();
 const safeId=(v:unknown)=>typeof v==='string'&&/^[a-zA-Z0-9._:-]{1,96}$/.test(v);
 return (batch:AuthorizedNeuralBatch)=>{
  if(!batch||batch.schemaVersion!==1||batch.mode!==mode||!neuralSources.includes(batch.source)||
    !Array.isArray(batch.events)||batch.events.length>32)return [];
  const accepted:AuthorizedNeuralEvent[]=[];
  for(const event of batch.events){
   if(!event||!safeId(event.streamId)||!safeId(event.eventId)||!Number.isSafeInteger(event.sequence)||event.sequence<0||
      !Number.isSafeInteger(event.occurredAt)||event.occurredAt<1||!signalNodes.includes(event.node)||
      (event.from!==undefined&&!signalNodes.includes(event.from))||
      !['continue','allow-paper','reject','recorded'].includes(event.outcome)||
      !Array.isArray(event.evidenceRefs)||event.evidenceRefs.length>8||!event.evidenceRefs.every(safeId))continue;
   const stream=batch.source+':'+event.streamId, previous=latest.get(stream);
   if(previous===undefined&&latest.size>=128)continue;
   if(previous!==undefined&&event.sequence<=previous)continue;
   latest.set(stream,event.sequence);
   accepted.push({streamId:event.streamId,eventId:event.eventId,sequence:event.sequence,occurredAt:event.occurredAt,
     node:event.node,from:event.from,outcome:event.outcome,evidenceRefs:[...event.evidenceRefs]});
  }
  return accepted;
 };
}
