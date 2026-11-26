type Stage={name:string;access:'public'|'allowlist'|'gtd'|'fcfs';priceEth:string;limit:number;status:'ended'|'observed'|'listed'};
type Drop={id:string;name:string;initials:string;source:string;checked:string;state:'observed'|'ended';stages:readonly Stage[];profile?:string;art?:string};

const reviewed='2026-11-25';
export const mintDrops=[
 {id:'wearers',name:'Wearers',initials:'W',source:'https://opensea.io/collection/wearers/overview',checked:reviewed,state:'observed',stages:[
   {name:'Collectors',access:'allowlist',priceEth:'0',limit:1,status:'listed'},
   {name:'FCFS',access:'fcfs',priceEth:'0',limit:1,status:'listed'},
   {name:'Public sale',access:'public',priceEth:'0.001',limit:10,status:'observed'}]},
 {id:'8bits-hood',name:'8BITS HOOD',initials:'8B',source:'https://opensea.io/collection/8bitshood/overview',checked:reviewed,state:'observed',stages:[
   {name:'Team reserve',access:'allowlist',priceEth:'0',limit:100,status:'listed'},
   {name:'Community',access:'allowlist',priceEth:'0',limit:1,status:'listed'},
   {name:'Public sale',access:'public',priceEth:'0.0001',limit:50,status:'observed'}]},
 {id:'hood-vandalz',name:'Hood Vandalz',initials:'HV',source:'https://opensea.io/collection/hoodvandalz/overview',checked:reviewed,state:'ended',
   profile:'/projects/hood-vandalz',art:'/projects/hood-vandalz-v2.webp',stages:[
   {name:'GTD allowlist',access:'gtd',priceEth:'0',limit:1,status:'ended'},
   {name:'FCFS allowlist',access:'fcfs',priceEth:'0',limit:1,status:'ended'},
   {name:'Public sale',access:'public',priceEth:'0',limit:1,status:'ended'}]},
] as const satisfies readonly Drop[];

export type MintDrop=Drop;

export function reviewedDrop(drop:MintDrop){
  const candidates=drop.stages.filter(s=>s.status==='observed'&&s.access==='public');
  const phase=drop.state==='observed'&&candidates.length===1?candidates[0]:null;
  // No wallet, gas estimate or validated order is part of these source records.
  // Public sale terms aren't a wallet-level eligibility check or a buy signal.
  return {phase,decision:drop.state==='ended'?'closed':'unverified',wallet:null,gas:null,exit:null} as const;
}
