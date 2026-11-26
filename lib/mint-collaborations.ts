import {InputError} from './submission-validation';

export const leadStatuses=['review','draft','dismissed','opt-out'] as const;
export type LeadStatus=typeof leadStatuses[number];
export type BuilderInvite={id:string;projectId:string;name:string;title:string;excerpt:string;publishedAt:number;signal:'gtd'|'allowlist';revision:number;handle?:string;source:string};
export type Lead={id:string;team:string;source:string;excerpt:string;signal:'allocation'|'collaboration'|'unclear';status:LeadStatus;at:number;updatedAt:number;builder?:BuilderInvite;sourceInactive?:boolean};
export type RadarCandidate={name:string;slug:string;contract:string;at:number;phase:null|{kind:'gtd'|'allowlist'|'fcfs';start:number;end:number;state:'upcoming'|'observed'}};
const saveableText=(x:unknown):x is string=>typeof x==='string'&&x.trim().length>=12&&x.length<=500&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(x);

export function leadFromPost(source:unknown,excerpt:unknown,at:number):Lead{
 if(typeof source!=='string'||source.length>240||!saveableText(excerpt))throw new InputError('Add a public team post and a 12–500 character excerpt.');
 let url:URL;
 try{url=new URL(source.trim());}catch{throw new InputError('Use a direct public X team post.');}
 const match=/^\/([A-Za-z0-9_]{1,15})\/status\/([1-9][0-9]{0,20})\/?$/.exec(url.pathname);
 if(!match||url.protocol!=='https:'||url.username||url.password||url.port||!['x.com','www.x.com','twitter.com','www.twitter.com'].includes(url.hostname))throw new InputError('Use a direct public X team post.');
 const team=match[1].toLowerCase(),id=match[2],note=excerpt.trim();
 const closed=/\b(?:not looking|not (?:currently )?open|no longer|no (?:more |new )?(?:collabs?|allocations?|allowlist|wl|gtd|spots?|slots?)|closed|ended|filled)\b/i.test(note);
 const invitation=!closed&&/\b(?:looking for|call(?:ing)? (?:all|for)|open(?:ing)?|apply|available|drop your|slots? for|spots? for|allocations? for)\b/i.test(note);
 const signal=invitation&&/\b(?:allowlist|white[- ]?list|wl|gtd|fcfs|allocations?)\b/i.test(note)?'allocation':
  invitation&&/\b(?:collab(?:oration)?s?|partners?|partnerships?|communities|projects)\b/i.test(note)?'collaboration':'unclear';
 return {id,team,source:'https://x.com/'+team+'/status/'+id,excerpt:note,signal,status:'review',at,updatedAt:at};
}
export function reviewLead(leads:Lead[],id:string,status:LeadStatus,at:number){
 const lead=leads.find(row=>row.id===id);
 if(!lead)throw new InputError('This lead is no longer available.',404);
 if(lead.status===status)return leads;
 if(lead.status==='opt-out')throw new InputError('This team has opted out. The record is retained.');
 if(status==='draft'&&(lead.status!=='review'||lead.signal==='unclear'||isTeamBlocked(leads,lead,'draft')||isTeamBlocked(leads,lead,'opt-out')))
  throw new InputError('Drafting requires a clear invitation under review, no team opt-out and no existing draft for this team.');
 return leads.map(row=>row.id===id||status==='opt-out'&&sameTeam(row,lead)?{...row,status,updatedAt:at}:row);
}
function sameTeam(a:Lead,b:Lead){return a.team===b.team||Boolean(a.builder?.handle===b.team||b.builder?.handle===a.team||a.builder?.handle&&a.builder.handle===b.builder?.handle);}
export function isTeamBlocked(leads:Lead[],lead:Lead,status:'draft'|'opt-out'){return leads.some(row=>row.id!==lead.id&&row.status===status&&sameTeam(row,lead));}
export function builderLead(builder:BuilderInvite,at:number):Lead{return {id:builder.id,team:'project:'+builder.projectId,source:builder.source,excerpt:builder.excerpt,signal:'allocation',status:'review',at,updatedAt:at,builder};}

// Marketplace stage names and ordinary mint notices are not invitations to partner.
export function classifyBuilderInvite(title:string,body:string){
 const clean=(v:string)=>v.normalize('NFKC').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim();
 const titleText=clean(title).slice(0,100), normalize=(s:string)=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 const whole=normalize(titleText+' '+clean(body));
 if(/\b(?:closed|filled|cancel(?:led|ed)|no longer|not (?:currently )?(?:open|looking|accepting)|no (?:more |new )?(?:collabs?|allocations?|allowlist|wl|gtd|spots?|slots?)|cerrad[oa]s?|agotad[oa]s?|cancelad[oa]s?|ya no|no (?:buscamos|aceptamos|hay))\b/.test(whole))return null;
 const audience=/\b(?:communities|community|projects?|teams?|partners?|collabs?|collaborations?|comunidades?|proyectos?|equipos?|socios?|colaboraciones?)\b/;
 const request=/\b(?:looking for|seeking|(?:collabs?|collaborations?|applications?) (?:are )?open|(?:open(?:ing)?|offering|have) (?:new )?(?:(?:collab|allowlist|wl|gtd|partner) )?(?:slots?|spots?|allocations?)|apply (?:for|to|with|as|below|here|by)|drop your|accepting applications|buscamos|abrimos|ofrecemos|solicita(?:r|d|mos|n)?|postula(?:r|te|mos|n)?|envia(?:r|d|mos|n)? (?:tu|su))\b/;
 const gtd=/\b(?:gtd|guaranteed (?:mint|access|spots?|slots?)|acceso garantizado|cupos? garantizados?)\b/, allowlist=/\b(?:allow[- ]?list|white[- ]?list|wl|lista (?:de acceso|blanca))\b/;
 const pieces=body.split(/(?:[.!?](?:\s|$)|\r?\n)/u).map(clean).filter(Boolean);
 for(const [i,piece] of ['',...pieces].entries()){
  const context=clean([titleText,piece,i>0?pieces[i]??'':''].join(' ')).slice(0,500), value=normalize(context);
  if(!audience.test(value)||!request.test(value))continue;
  const signal=gtd.test(value)?'gtd' as const:allowlist.test(value)?'allowlist' as const:null;
  if(signal)return {signal,excerpt:context};
 }
 return null;
}
export function outreachDraft(lead:Lead,es=false){
 if(lead.status!=='draft'||lead.sourceInactive)return null;
 const recipient=lead.builder?.name??'@'+lead.team, profile=lead.builder?(es?'Podemos compartir los detalles de la acuñación en su perfil de RMT.':'We can share the mint details on your RMT profile.'):(es?'Podemos ayudarles a reclamar su perfil gratuito de RMT y compartir los detalles.':'We can help your team claim a free RMT project profile and share the mint details.');
 return es?`Hola, equipo de ${recipient}. Les escribo de parte de LAMMBs Genesis y RMT. Vi su invitación pública. ¿Les interesaría ofrecer un cupo de allowlist o GTD a los titulares de LAMMB? ${profile} Si les interesa, ¿qué cupos, requisitos y fecha límite proponen? Si no encaja, no hay problema.`:`Hi ${recipient} — I’m with LAMMBs Genesis and RMT. I saw your public collaboration invitation. Are you open to an allowlist or GTD allocation for LAMMB holders? ${profile} If you’re interested, what allocation, eligibility rules and deadline should we work with? No worries if it’s not a fit.`;
}
