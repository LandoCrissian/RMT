import type {ReactNode} from 'react';
import {AlertTriangle, CircleHelp, Clock3} from 'lucide-react';
import {utilityInstant,utilityTime,type UtilityTone,type UtilityLocale} from '@/lib/utility-presentation';

export function UtilityStatus({children,tone='neutral'}:{children:ReactNode;tone?:UtilityTone}){
 return <span className="ut-status" data-tone={tone}>{children}</span>;
}
export function UtilityTime({at,language='en',fallback,children}:{at:number|null|undefined;language?:UtilityLocale;fallback?:ReactNode;children?:ReactNode}){
 const datetime=utilityInstant(at);
 return datetime?<time className="ut-time" dateTime={datetime}>{children??utilityTime(at,language)}</time>:<span className="ut-time">{fallback??'—'}</span>;
}
export function UtilityNotice({children,tone='neutral',announce=false}:{children:ReactNode;tone?:UtilityTone;announce?:boolean}){
 const Icon=tone==='unavailable'?AlertTriangle:tone==='limited'?Clock3:CircleHelp;
 return <div className="ut-notice" data-tone={tone} role={announce?'status':undefined}><Icon size={16} aria-hidden="true"/><div>{children}</div></div>;
}
export function UtilityTitle({title,description,kicker,children,id}:{title:ReactNode;description:ReactNode;kicker?:ReactNode;children?:ReactNode;id?:string}){
 return <header className="ut-title" id={id}>
  {kicker&&<div className="ut-kicker">{kicker}</div>}
  <h1>{title}<span aria-hidden="true">.</span></h1>
  <p>{description}</p>
  {children&&<div className="ut-title-actions">{children}</div>}
 </header>;
}
export function UtilityMetrics({items,summary}:{items:{label:string;value:ReactNode}[];summary?:string}){
 return <dl className="ut-metrics" aria-label={summary}>{items.map(item=><div key={item.label}><dt>{item.label}</dt><dd>{item.value}</dd></div>)}</dl>;
}
export function UtilityTable({label,columns,children}:{label:string;columns:string[];children:ReactNode}){
 return <table className="ut-table"><caption className="sr-only">{label}</caption><thead><tr>{columns.map((column,i)=><th key={i} scope="col">{column}</th>)}</tr></thead><tbody>{children}</tbody></table>;
}
