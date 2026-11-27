import {field, optionalHttpsUrl, optionalXProfile, projectStages, validateSubmission, InputError} from './submission-validation';
import {validSelection} from './taxonomy';
import type {SubmissionForm} from './submission-draft';

export type ApplicationStep=0|1|2;
export const applicationFieldSteps:Record<string,ApplicationStep>={name:0,summary:0,category:0,categoryIds:0,stage:0,website:1,launchUrl:1,xProfile:1,contactEmail:1,ownershipEvidence:1};
export const officialHomeError='Add your official website or your project’s X profile so we can find you.';

export function applicationIssue(form:SubmissionForm,step:ApplicationStep):{step:ApplicationStep;field:string;message:string}|null{
 const details=()=> {
  field(form,'name',3,70,'Project name');
  field(form,'summary',30,280,'Description');
  if(form.categoryIds!==undefined&&!validSelection(form.categoryIds))throw new InputError('Choose one primary category and distinct secondary categories.',400,'field:categoryIds');
  if(!projectStages.includes(form.stage))throw new InputError('Choose a valid development stage.',400,'field:stage');
 };
 try{
  details();
  if(step===0)return null;
  for(const [key,check,message] of [['website',()=>optionalHttpsUrl(form.website,'Official website'),'Check the official website link.'],['xProfile',()=>optionalXProfile(form.xProfile),'Check the project’s X profile.'],['launchUrl',()=>optionalHttpsUrl(form.launchUrl,'Launch link'),'Check the launch link.']] as const){
   try{check();}catch(cause){if(cause instanceof InputError)throw new InputError(message,400,'field:'+key);throw cause;}
  }
  if(!form.website.trim()&&!form.xProfile.trim())throw new InputError(officialHomeError,400,'field:website');
  // Check using the same normalizers as the server; moderation is never inferred.
  validateSubmission({...form,companyFax:''});
  return null;
 }catch(cause){
  if(!(cause instanceof InputError))throw cause;
  const key=cause.code?.startsWith('field:')?cause.code.slice(6):'';
  return {step:applicationFieldSteps[key]??step,field:key||'heading',message:cause.message};
 }
}
