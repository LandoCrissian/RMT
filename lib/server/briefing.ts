import {directoryFloorMarkets} from '../directory-floor-markets';
import {marketCollectionName} from '../release003-projects';
import {forwardAnchor} from './forward-anchor';
import type {Brief,BriefingData,Fact} from '../briefing';
import type {readForwardChainMarket} from './chain-market';
import type {History} from './briefing-index';

type Listing={cover?:string;id:string;name:string;slug:string;source?:string;tagline?:string};
type Forward=Awaited<ReturnType<typeof readForwardChainMarket>>;
const hash=/^0x[a-f0-9]{64}$/;
export function projectBriefs(projects:Listing[]|null,forward:Forward,now:number,history?:History):BriefingData{
 const valid=forward&&forward.anchor?.chainId===4663&&forward.anchor.block===forwardAnchor.block&&
  forward.anchor.hash===forwardAnchor.hash&&forward.from===forwardAnchor.block+1&&forward.status==='observed'&&
  forward.asOf!==null&&Number.isSafeInteger(forward.asOf)&&forward.asOf<=now&&now-forward.asOf<3600000&&
  Number.isSafeInteger(forward.through)&&forward.through>forwardAnchor.block&&
  Number.isSafeInteger(forward.lagBlocks)&&forward.lagBlocks!==null&&forward.lagBlocks>=0&&Array.isArray(forward.latest)?forward:null;
 const launches=history?.launches;
 const discovery=launches&&launches.checked<=now?{through:launches.through,checked:launches.checked,lag:launches.tip-launches.through,stale:now-launches.checked>=3600000}:null;
 const records:Brief[]=[];
 if(launches&&discovery)for(const token of launches.recent){
  if(directoryFloorMarkets.some(p=>p.contract===token.address)||records.some(r=>r.address===token.address)||
    token.facts.some(f=>f.at>launches.checked))continue;
  records.push({address:token.address,name:token.name??('Token '+token.address.slice(0,8)),alias:'Pons V2',indexed:true,quote:token.quote,
    facts:token.facts.map(({kind,tx,block,at,pool})=>({kind,tx,block,at,pool})),checked:launches.checked,through:launches.through,lag:discovery.lag});
 }

 for(const pin of directoryFloorMarkets){
  const p=projects?.find(p=>p.id===pin.projectId);
  if(!p||!p.slug||!/^[a-z0-9-]+$/i.test(p.slug))continue;
  const facts:Fact[]=[],seen=new Set<string>();
  const archive=history?.sales,prior=archive?.rows[pin.contract];
  const stored=archive&&Array.isArray(prior)?prior.filter(r=>r&&r.block<=archive.through):[];
  const through=valid?.through??archive?.through??null;
  for(const row of [...(valid?.latest??[]),...stored]){
   if(!row||row.contract!==pin.contract||row.projectId!==p.id||!hash.test(row.tx)||!hash.test(row.blockHash)||
     !hash.test(row.orderHash)||seen.has(row.orderHash)||!Number.isSafeInteger(row.block)||
     through===null||row.block<=forwardAnchor.block||row.block>through||!Number.isSafeInteger(row.timestamp)||
     row.timestamp<=forwardAnchor.timestamp||row.timestamp*1000>(valid?.asOf??now)||
     typeof row.tokenId!=='string'||!/^\d{1,78}$/.test(row.tokenId)||!/^[1-9]\d*$/.test(row.amount))continue;
   seen.add(row.orderHash);
   facts.push({kind:'sale',item:row.tokenId,block:row.block,at:row.timestamp*1000,tx:row.tx,order:row.orderHash});
  }
  records.push({address:pin.contract,name:marketCollectionName(p.id)??p.name,alias:p.name,project:p.slug,...(p.cover&&/^\/projects\/[\w.-]+$/.test(p.cover)?{artwork:p.cover}:{}),
   facts:facts.sort((a,b)=>b.block-a.block).slice(0,16),truncated:facts.length>16,
   archiveThrough:archive&&through!==null?Math.min(archive.through,through):undefined,
   through,lag:valid?.lagBlocks??null,checked:valid?.asOf??null});
 }
 const builders=(projects??[]).filter(p=>(p.source==='community'||p.source==='curated')&&/^[a-z0-9-]+$/.test(p.slug)&&
  !/(?:outskirts|sentinel)/i.test(p.slug+' '+p.name)&&!records.some(r=>r.project===p.slug))
  .map(p=>({name:p.name,slug:p.slug,...(p.cover&&/^\/projects\/[\w.-]+$/.test(p.cover)?{artwork:p.cover}:{}),tagline:p.tagline?.slice(0,240)??'',community:p.source==='community'}));
 return {records,builders,directoryAvailable:projects!==null,...(history?{discovery}:{})};
}
