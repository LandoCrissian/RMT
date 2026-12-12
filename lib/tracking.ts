import {validWindow,pinned,game,destinations} from './nft-discovery';
import {fresh,updates,type Sources} from './discovery-pulse';
import type {WindowData,Evidence} from './server/nft-window';
import type {Project} from './catalog';
import {validFloorQuote,type FloorQuote} from './directory-floor-label';
export type Kind='mint'|'transfer'|'profile'|'game'|'post'|'floor';
export type Target={id:string;name:string;address?:string;art?:string;directory:boolean};
export type Rule=Target&{kinds:Kind[];drop:number;start:number;through?:number;gap?:number;signature?:string;games?:string[];quote?:FloorQuote;posts?:string[]};
export type Notice={key:string;id:string;name:string;at:number;kind:Kind;read:boolean;block?:number;tx?:string;count?:number;before?:string;after?:string;detail?:string;sourceAt?:number};
export type Ledger={rules:Rule[];inbox:Notice[]};
export type Input={live:Sources;at?:number;window:WindowData|null;quotes:Record<string,FloorQuote>;now:number};
export const addressPattern=/^0x[0-9a-f]{40}$/;
const hash=/^0x[0-9a-f]{64}$/;
const kinds=['mint','transfer','profile','game','post','floor'];
const okName=(x:unknown)=>typeof x==='string'&&!!x.trim()&&!/sentinel|outskirts/i.test(x);
export function loadLedger(raw:string|null):Ledger{
 if(!raw)return {rules:[],inbox:[]};
 const l=JSON.parse(raw) as Ledger;
 if(!Array.isArray(l.rules)||!Array.isArray(l.inbox)||!l.rules.every(r=>okName(r?.name)&&typeof r.id==='string'&&Array.isArray(r.kinds)&&r.kinds.every(k=>kinds.includes(k))&&Number.isSafeInteger(r.start)&&[1,5,10,25].includes(r.drop)&&(!r.address||addressPattern.test(r.address))&&(!r.through||Number.isSafeInteger(r.through))&&(!r.games||Array.isArray(r.games))&&(!r.posts||Array.isArray(r.posts)))||
 !l.inbox.every(n=>okName(n?.name)&&typeof n.key==='string'&&kinds.includes(n.kind)&&Number.isSafeInteger(n.at)&&n.at>0&&n.at<8640000000000000&&(!n.tx||hash.test(n.tx))&&(!n.sourceAt||Number.isSafeInteger(n.sourceAt)&&n.sourceAt>0&&n.sourceAt<8640000000000000)&&(!n.before||/^[1-9]\d{0,29}$/.test(n.before))&&(!n.after||/^[1-9]\d{0,29}$/.test(n.after))))throw Error('Unreadable tracking preferences');
 return l;
}
export function verified(w:WindowData|null,now:number):w is WindowData&{evidence:Evidence[]}{
 if(!validWindow(w,now)||w.chainId!==4663||!Array.isArray(w.evidence)||!fresh(w.checked,now,600000))return false;
 const seen=new Set<string>(),groups=new Map<string,{txs:Set<string>;last:number;mint:number;transfer:number}>();
 for(const e of w.evidence){
  if(!e||!hash.test(e.tx)||!addressPattern.test(e.contract)||!Number.isSafeInteger(e.block)||e.block<w.from||e.block>w.through||!['mint','transfer'].includes(e.kind))return false;
  const key=e.contract+e.kind+e.tx;
  if(seen.has(key))return false;
  seen.add(key);
  const g=groups.get(e.contract)||{txs:new Set<string>(),last:0,mint:0,transfer:0};
  g.txs.add(e.tx);g.last=Math.max(g.last,e.block);g[e.kind]++;groups.set(e.contract,g);
 }
 return groups.size===w.rows.length&&w.rows.every(r=>{
  const g=groups.get(r.contract);
  return g&&g.txs.size===r.transactions&&g.last===r.last&&g.txs.has(r.tx)&&g.mint<=r.mints&&g.transfer<=r.transfers&&!!g.mint===!!r.mints&&!!g.transfer===!!r.transfers;
 });
}
function profile(p:Project){
 const links=destinations(p);
 return {signature:JSON.stringify([p.name,p.tagline,p.description,p.cover,p.logo,p.launchUrl,links.map(l=>[l.url,l.label,l.type]).sort()]),games:links.filter(l=>game(l.type)).map(l=>l.url)};
}
export function configure(ledger:Ledger,target:Target,enabled:Kind[],drop:number,input:Input){
 const existing=ledger.rules.find(r=>r.id===target.id);
 const prev=existing?.address===target.address?existing:undefined;
 const rule:Rule={...target,kinds:enabled,drop,start:prev?.start??input.now};
 const p=input.live.catalog?.find(p=>p.id===target.id);
 if(p)Object.assign(rule,profile(p));
 if(target.address&&verified(input.window,input.now))rule.through=input.window.through;
 if(prev?.through)rule.through=Math.max(prev.through,rule.through??0);
 rule.gap=prev?.gap;
 const quote=input.quotes[target.id];
 if(enabled.includes('floor')&&validFloorQuote(quote,input.now)&&fresh(quote.observedAt,input.now))rule.quote=quote;
 rule.posts=updates(input.live,[],input.now).filter(n=>n.pid===rule.id).map(n=>n.id);
 if(!enabled.length||(!target.directory&&!target.address))throw Error('Missing alert type');
 return {...ledger,rules:[rule,...ledger.rules.filter(r=>r.id!==target.id)]};
}
export function advance(ledger:Ledger,input:Input):Ledger{
 if(!ledger.rules.length)return ledger;
 const {live,now,window:w,quotes,at}=input;
 const window=verified(w,now)?w:null;
 const posts=updates(live,[],now);
 const notices:Notice[]=[];
 const rules=ledger.rules.map(current=>{
  const r={...current};
  const p=live.catalog?.find(v=>v.id===r.id);
  const add=(kind:Kind,key:string,values:Partial<Notice>)=>{
   if(!r.kinds.includes(kind))return;
   notices.push({key:r.id+'-'+kind+'-'+key,id:r.id,name:r.name,kind,at:now,read:false,...values});
  };
  if(r.start>now)return current;
  if(r.address&&window&&(!r.directory||pinned.get(r.id)?.contract===r.address)&&window.through>(r.through??0)){
   const since=r.through;
   if(since&&r.kinds.some(k=>k==='mint'||k==='transfer')){
    if(window.from>since+1)r.gap=window.from;
    for(const kind of ['mint','transfer'] as const){
     const rows=window.evidence.filter(e=>e.contract===r.address&&e.kind===kind&&e.block>since).sort((a,b)=>b.block-a.block);
     if(rows.length)add(kind,rows[0].tx,{count:rows.length,block:rows[0].block,tx:rows[0].tx,sourceAt:window.at});
    }
   }
   r.through=window.through;
  }
  if(p&&fresh(at,now,600000)){
   r.name=p.name;
   const state=profile(p);
   if(r.signature&&r.signature!==state.signature){
    const games=destinations(p).filter(l=>game(l.type)&&!r.games?.includes(l.url));
    if(games.length&&r.kinds.includes('game'))add('game',String(at),{detail:games.map(g=>g.label).join(' · '),sourceAt:at});
    else add('profile',String(at),{sourceAt:at});
   }
   Object.assign(r,state);
   if(live.activity){
    const items=posts.filter(e=>e.pid===p.id);
    for(const n of items)if(n.at>r.start&&!r.posts?.includes(n.id))add('post',n.id,{sourceAt:n.at,detail:n.detail});
    r.posts=[...new Set([...items.map(n=>n.id),...r.posts||[]])].slice(0,60);
   }
   const q=quotes[p.id],old=r.quote;
   if(r.kinds.includes('floor')&&r.address&&pinned.get(p.id)?.contract===r.address&&validFloorQuote(q,now)&&fresh(q.observedAt,now)&&(!old||q.observedAt>old.observedAt)){
    if(old&&validFloorQuote(old,now)&&fresh(old.observedAt,now)&&BigInt(q.wei)*BigInt(100)<=BigInt(old.wei)*BigInt(100-r.drop))
      add('floor',String(q.observedAt),{before:old.wei,after:q.wei,sourceAt:q.observedAt});
    r.quote=q;
   }
  }
  return r;
 });
 const keys=new Set(ledger.inbox.map(n=>n.key));
 const incoming=notices.filter(n=>{if(keys.has(n.key))return false;keys.add(n.key);return true});
 return {rules,inbox:[...incoming,...ledger.inbox].slice(0,60)};
}
