import {database,requireAdmin,runtime} from '@/lib/server/runtime';
import {json,readMutation} from '@/lib/server/http';
import {hasSameOrigin} from '@/lib/server/auth';
import {braiinsCredentialMetadata,rotateBraiinsCredential} from '@/lib/server/lammb-braiins-credential';
import {verifyLimit} from '@/lib/server/lammb-wallet';
import {InputError} from '@/lib/submission-validation';

export const dynamic='force-dynamic';
async function owner(request:Request){
  const actor=await requireAdmin(request);
  if(actor.role!=='owner')throw new InputError('Only the RMT owner can manage the Braiins connection.',403);
  return actor;
}
async function credentialResponse(operation:()=>Promise<Response>){
  // Do not log this request or errors from the provider, crypto or storage.
  try{return await operation();}
  catch(error){
    if(error instanceof InputError)return json({error:error.message,code:error.code},error.status);
    return json({error:'RMT could not save or load the Braiins connection. Try again later.'},503);
  }
}
export const GET=(request:Request)=>credentialResponse(async()=>{
  const actor=await owner(request);
  return json({...await braiinsCredentialMetadata(database(),runtime()),account:actor.userId});
});
export const POST=(request:Request)=>credentialResponse(async()=>{
  if(!hasSameOrigin(request)||(request.headers.has('sec-fetch-site')&&request.headers.get('sec-fetch-site')!=='same-origin')){
    throw new InputError('Submit from the RMT Mining Desk.',403);
  }
  const actor=await owner(request);
  if(request.headers.get('x-rmt-account')!==actor.userId)throw new InputError('The owner session changed. Reload before trying again.',409,'account_changed');
  const body=await readMutation(request),db=database();
  return json({...await rotateBraiinsCredential(db,runtime(),body,()=>verifyLimit(db,'braiins-credential-rotation',3,60_000)),account:actor.userId});
});
