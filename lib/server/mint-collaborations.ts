import {InputError} from '../submission-validation';
import {leadFromPost,leadStatuses,reviewLead,type Lead,type LeadStatus} from '../mint-collaborations';

const key='private/mint-collaborations-v1.json';
const cap=200;
const changed=()=>new InputError('The inbox changed. Refresh before editing.',409,'conflict');
export async function readMintLeads(bucket:R2Bucket){
 const object=await bucket.get(key);
 const saved=object?await object.json<{revision:number;leads:Lead[]}>():{revision:0,leads:[]};
 if(!Number.isSafeInteger(saved.revision)||!Array.isArray(saved.leads)||saved.leads.length>cap)throw new Error('Invalid collaboration inbox');
 return {object,...saved};
}
export async function writeMintLeads(bucket:R2Bucket,input:Record<string,unknown>,at=Date.now()){
 const {object,revision,leads}=await readMintLeads(bucket);
 if(input.revision!==revision)throw changed();
 let updated:Lead[];
 if(input.action==='add'){
  const lead=leadFromPost(input.source,input.excerpt,at);
  if(leads.some(row=>row.id===lead.id))return {revision,leads};
  if(leads.some(row=>row.team===lead.team&&row.status==='opt-out'))throw new InputError('This team has opted out.');
  if(leads.length>=cap)throw new InputError('The collaboration inbox has reached its current capacity.');
  updated=[lead,...leads];
 }else if(input.action==='review'&&typeof input.id==='string'&&leadStatuses.includes(input.status as LeadStatus)){
  updated=reviewLead(leads,input.id,input.status as LeadStatus,at);
  if(updated===leads)return {revision,leads};
 }else throw new InputError('Choose a valid inbox action.');
 const next={revision:revision+1,leads:updated};
 const written=await bucket.put(key,JSON.stringify(next),{onlyIf:object?{etagMatches:object.etag}:{etagDoesNotMatch:'*'}});
 if(!written)throw changed();
 return next;
}
