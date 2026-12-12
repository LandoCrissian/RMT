import type {Project} from './catalog';
import {tour,topics,type Topic} from './discovery-paths';
import {destinations,game,pinned} from './nft-discovery';

export type Find = ReturnType<typeof tour>[number];
export type Preference=Topic|'mix';
export type Style='direct'|'question';
export const prefs=['mix',...topics] as const;
export function parsePrefs(raw:unknown){
 const v=raw as {topic?:Preference;key?:string;style?:Style}|null;
 return {topic:v?.topic&&prefs.includes(v.topic)?v.topic:'mix' as Preference,
 key:typeof v?.key==='string'?v.key.slice(0,180):'',style:v?.style==='direct'?'direct' as const:'question' as const};
}
export function finds(all:Project[],topic:Preference,es:boolean){
 const order=['vamps/VTuber Studio','cash-grab-rh/Vortex Run','animal-pharm-71884901/Holder Trait Mixer','lammbs/Genesis collection','rillaz-n-da-hood-apex-collection/Chess Club','hoodfi/Build a website','suited-apes/Ape Fight Club','hoodfi/Look up a name','vamps/Tenvek'];
 const valid=(s:Find)=>!!s.image&&(!['Holder Trait Mixer','Build a website','Ape Fight Club'].includes(s.link.label)||
  new RegExp(({'Holder Trait Mixer':'holders','Build a website':'name required','Ape Fight Club':'wallet required'} as Record<string,string>)[s.link.label],'i').test(s.link.type||''));
 const rows=topics.flatMap(k=>tour(all,k,es)).filter(valid);
 const desired=topic==='mix'?rows:tour(all,topic,es).filter(valid);
 return desired.length&&topic!=='mix'?desired:rows.sort((a,b)=>order.indexOf(a.key)-order.indexOf(b.key));
}
export function attributes(p:Project){
 const links=destinations(p), flags=new Set<string>();
 if(links.some(l=>game(l.type)))flags.add('play');
 if(links.some(l=>/creative tool|software|gallery|builder tool/i.test(l.type||'')))flags.add('make');
 if(links.some(l=>/research tool|scanner/i.test(l.type||'')))flags.add('research');
 if(links.some(l=>/wallet/i.test(l.type||'')&&!game(l.type)))flags.add('wallet');
 if(pinned.has(p.id))flags.add('contract');
 return [...flags];
}
export function related(selected:Project,all:Project[]){
 const tags=attributes(selected);
 return all.filter(p=>p.id!==selected.id).flatMap(p=>{
  const other=attributes(p),common=tags.filter(t=>other.includes(t));
  const match=p.classification?.primary&&p.classification.primary===selected.classification?.primary;
  const reason=common[0]||(match?'category':'');
  return reason?[{p,reason,score:common.reduce((n,k)=>n+(k==='contract'?1:4),0)+Number(!!match)}]:[];
 }).sort((a,b)=>b.score-a.score).slice(0,6);
}
export function shuffle<T>(items:T[],random=Math.random){
 const out=items.slice();
 for(let i=out.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[out[i],out[j]]=[out[j],out[i]]}
 return out;
}
export function study(rows:Find[],random=Math.random){
 const choices=shuffle(rows,random).filter((row,i,arr)=>arr.findIndex(a=>a.p.id===row.p.id)===i);
 if(choices.length<4)return [];
 const style:Style=random()<.5?'direct':'question';
 return choices.slice(0,4).map((row,i)=>({
  row, style:(i===0||i===3?style:style==='question'?'direct':'question') as Style,
  answers:shuffle([row,...shuffle(choices.filter(c=>c.p.id!==row.p.id),random).slice(0,2)],random).map(c=>c.p)
 }));
}
export type Score={style:Style;right:boolean;ms:number;ease:number};
export function summary(scores:Score[],style:Style){
 const subset=scores.filter(r=>r.style===style);
 if(!subset.length)return null;
 return {n:subset.length,right:subset.filter(r=>r.right).length,seconds:subset.reduce((v,r)=>v+r.ms,0)/1000/subset.length,ease:subset.reduce((v,r)=>v+r.ease,0)/subset.length};
}
