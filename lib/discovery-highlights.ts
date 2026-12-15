import type {Project} from './catalog';
import type {PulseEvent} from './discovery-pulse';
import type {WindowData} from './server/nft-window';
import {imageFor,rankNfts,visible,validWindow} from './nft-discovery';
import {related} from './experience';
import thumbs from './project-thumbnails.json';

export function tileArt(p:Project){
  const src=imageFor(p);
  return (thumbs as Record<string,string>)[src] || src;
}

export type AgendaItem={id:string;title:string;projectName:string;startsAt:number};
type Highlight={
  type:'event'|'resume'|'saved'|'post'|'listing'|'game'|'edit'|'active'|'new'|'pick'|'suggestion';
  title:string;
  project?:Project;
  event?:AgendaItem;
  detail?:string;
  at?:number;
  count?:number;
};

// Use only the directory visible at render time, even for past visits and saved ids.
export function recommendations(projects:Project[],saved:string[],recent:string[]){
  const pool=visible(projects);
  const known=new Set([...saved,...recent]);
  const seeds=pool.filter(p=>known.has(p.id));
  const candidates=pool.filter(p=>!known.has(p.id));
  const scores=new Map<string,{p:Project;score:number;source:Project}>();
  for(const source of seeds){
    for(const {p,score} of related(source,candidates)){
      const prev=scores.get(p.id);
      scores.set(p.id,{p,source:prev?.source??source,score:(prev?.score??0)+score*(saved.includes(source.id)?2:1)});
    }
  }
  return [...scores.values()].sort((a,b)=>b.score-a.score||a.p.id.localeCompare(b.p.id));
}

export function highlights({projects,events,unread,saved,recent,now,window,hero,personal}:{
  projects:Project[];events:AgendaItem[];unread:PulseEvent[];saved:string[];recent:string[];
  now:number;window:WindowData|null;hero?:string;personal:boolean;
}){
  const all=visible(projects),byId=new Map(all.map(p=>[p.id,p]));
  const cards:Highlight[]=[];
  const seen=new Set<string>();
  function add(p:Project|undefined,type:Highlight['type'],extra:Partial<Highlight>={}){
    if(!p||seen.has(p.id))return;
    seen.add(p.id);
    cards.push({type,project:p,title:p.name,...extra});
  }
  for(const e of unread){
    if(!['edit','listing','game','post'].includes(e.kind)||e.at>now||!Number.isSafeInteger(e.at))continue;
    if(personal&&!saved.includes(e.pid))continue;
    add(byId.get(e.pid),e.kind as Highlight['type'],{detail:e.detail,at:e.at});
    if(cards.length)break;
  }
  if(personal){
    add(byId.get(recent[0]),'resume');
    add(saved.map(id=>byId.get(id)).find(p=>p&&!seen.has(p.id)),'saved');
    for(const {p,source} of recommendations(all,saved,recent).slice(0,3))add(p,'suggestion',{detail:source.name});
    for(const id of [...recent,...saved])add(byId.get(id),saved.includes(id)?'saved':'resume');
    return cards.slice(0,3);
  }
  const event=events.filter(e=>Number.isSafeInteger(e.startsAt)&&e.startsAt>now&&e.id&&e.title)
    .sort((a,b)=>a.startsAt-b.startsAt)[0];
  if(event)cards.push({type:'event',event,title:event.title,at:event.startsAt});
  if(validWindow(window,now)){
    const top=rankNfts(all,window,now).find(({p,r})=>r&&!seen.has(p.id));
    if(top?.r)add(top.p,'active',{at:window.at,count:top.r.transactions});
  }
  const dated=all.filter(p=>p.listedAt&&Date.parse(p.listedAt)<=now&&now-Date.parse(p.listedAt)<48*3600000)
    .sort((a,b)=>Date.parse(b.listedAt!)-Date.parse(a.listedAt!));
  for(const p of dated)add(p,'new',{at:Date.parse(p.listedAt!)});
  // A reproducible daily selection for quiet days. Never represent rotation as activity.
  const pool=all.filter(p=>p.id!==hero&&imageFor(p)).sort((a,b)=>a.id.localeCompare(b.id));
  const day=Math.floor(now/86400000);
  for(let i=0;i<pool.length&&cards.length<3;i++)add(pool[(day+i)%pool.length],'pick');
  return cards.slice(0,3);
}

export function comparePair(ids:string[],preferred:string[],fallback:string[]){
  const allowed=new Set(ids);
  return [...new Set([...preferred,...fallback,...ids].filter(id=>allowed.has(id)))].slice(0,2);
}
