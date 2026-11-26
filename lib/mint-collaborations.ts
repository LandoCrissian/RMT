import {InputError} from './submission-validation';

export const leadStatuses=['review','draft','dismissed','opt-out'] as const;
export type LeadStatus=typeof leadStatuses[number];
export type Lead={id:string;team:string;source:string;excerpt:string;signal:'allocation'|'collaboration'|'unclear';status:LeadStatus;at:number;updatedAt:number};
export type RadarCandidate={name:string;slug:string;contract:string;at:number};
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
 if(status==='draft'&&(lead.status!=='review'||lead.signal==='unclear'||leads.some(row=>row.team===lead.team&&(row.status==='opt-out'||(row.id!==id&&row.status==='draft')))))
  throw new InputError('Drafting requires a clear invitation under review, no team opt-out and no existing draft for this team.');
 return leads.map(row=>row.id===id||status==='opt-out'&&row.team===lead.team?{...row,status,updatedAt:at}:row);
}
export function outreachDraft(lead:Lead){
 if(lead.status!=='draft')return null;
 return `Hi @${lead.team} — I’m with LAMMBs Genesis and RMT. I saw your collaboration post (${lead.source}). Are you open to an allowlist or GTD allocation for LAMMB holders? We can help your team claim a free RMT project profile and share the mint details. If you’re interested, what allocation, eligibility rules and deadline should we work with? No worries if it’s not a fit.`;
}
