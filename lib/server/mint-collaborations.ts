import {InputError} from '../submission-validation';
import {builderLead,isTeamBlocked,leadFromPost,leadStatuses,reviewLead,type BuilderInvite,type Lead,type LeadStatus} from '../mint-collaborations';

const key='private/mint-collaborations-v1.json';
const cap=200;
const changed=()=>new InputError('The inbox changed. Refresh before editing.',409,'conflict');
export async function readMintLeads(bucket:R2Bucket){
 const object=await bucket.get(key);
 const saved=object?await object.json<{revision:number;leads:Lead[]}>():{revision:0,leads:[]};
 if(!Number.isSafeInteger(saved.revision)||!Array.isArray(saved.leads)||saved.leads.length>cap)throw new Error('Invalid collaboration inbox');
 return {object,...saved};
}
export async function writeMintLeads(bucket:R2Bucket,input:Record<string,unknown>,at=Date.now(),resolveBuilder?: (id:string)=>Promise<BuilderInvite|undefined>){
 const {object,revision,leads}=await readMintLeads(bucket);
 if(input.revision!==revision)throw changed();
 let updated:Lead[];
 if(input.action==='add'||input.action==='track'){
  let lead:Lead;
  if(input.action==='track'){
   const found=typeof input.id==='string'?await resolveBuilder?.(input.id):undefined;
   if(!found||found.id!==input.id||found.revision!==input.sourceRevision)throw new InputError('The builder invitation changed or is no longer public. Refresh the inbox.',409,'conflict');
   lead=builderLead(found,at);
   if(input.status==='dismissed')lead.status='dismissed';
   else if(input.status==='opt-out')lead.status='opt-out';
   else if(input.status!==undefined&&input.status!=='review')throw new InputError('Track the invitation for review before drafting.');
  }else lead=leadFromPost(input.source,input.excerpt,at);
  if(leads.some(row=>row.id===lead.id))return {revision,leads};
  if(isTeamBlocked(leads,lead,'opt-out'))throw new InputError('This team has opted out.');
  if(leads.length>=cap)throw new InputError('The collaboration inbox has reached its current capacity.');
  updated=[lead,...leads];
  if(lead.status==='opt-out')updated=reviewLead([{...lead,status:'review'},...leads],lead.id,'opt-out',at);
 }else if(input.action==='review'&&typeof input.id==='string'&&leadStatuses.includes(input.status as LeadStatus)){
  const existing=leads.find(row=>row.id===input.id);
  if(input.status==='draft'&&existing?.builder){
   const current=await resolveBuilder?.(existing.id);
   if(!current||current.revision!==existing.builder.revision||current.projectId!==existing.builder.projectId||current.handle!==existing.builder.handle)throw new InputError('The builder invitation changed or is no longer public. Refresh the inbox.',409,'conflict');
  }
  updated=reviewLead(leads,input.id,input.status as LeadStatus,at);
  if(updated===leads)return {revision,leads};
 }else throw new InputError('Choose a valid inbox action.');
 const next={revision:revision+1,leads:updated};
 const written=await bucket.put(key,JSON.stringify(next),{onlyIf:object?{etagMatches:object.etag}:{etagDoesNotMatch:'*'}});
 if(!written)throw changed();
 return next;
}
