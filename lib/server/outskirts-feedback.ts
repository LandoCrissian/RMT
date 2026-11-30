import {InputError} from '@/lib/submission-validation';
import {outskirtsVersion,playtestCategories,playtestDevices,playtestOutcomes} from '@/lib/outskirts-playtest';

const prefix='feedback/outskirts/'+outskirtsVersion+'/';
const uuid=/^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i;
const dayRegex=/^\d{4}-\d{2}-\d{2}$/;
export type FeedbackReport={category:string;device:string;outcome:string;rating:number;message:string;language:'en'|'es';createdAt:string;build:typeof outskirtsVersion;id:string};
function choose(value:unknown, options:readonly string[]){
 if(typeof value!=='string'||!options.includes(value))throw new InputError('Choose an option in each field.');
 return value;
}
const date=(now:number)=>new Date(now).toISOString().slice(0,10);
export function parsePlaytestReport(input:unknown){
 if(!input||typeof input!=='object'||Array.isArray(input))throw new InputError('Check your playtest feedback.');
 const b=input as Record<string,unknown>;
 if(typeof b.visitor!=='string'||!uuid.test(b.visitor))throw new InputError('Refresh the playtest page and try again.');
 const message=typeof b.message==='string'?b.message.normalize('NFC').replace(/\r\n?/g,'\n').trim():'';
 if(message.length<10||message.length>900||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(message))throw new InputError('Write between 10 and 900 characters.');
 if(typeof b.rating!=='number'||!Number.isInteger(b.rating)||b.rating<1||b.rating>5)throw new InputError('Choose a rating from 1 to 5.');
 return {visitor:b.visitor.toLowerCase(),data:{category:choose(b.category,playtestCategories),device:choose(b.device,playtestDevices),outcome:choose(b.outcome,playtestOutcomes),rating:b.rating,message,language:choose(b.language,['en','es']) as 'en'|'es'}};
}
export async function storePlaytestReport(bucket:R2Bucket,input:unknown,now=Date.now()){
 const {visitor,data}=parsePlaytestReport(input);
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(date(now)+'|'+visitor))),n=>n.toString(16).padStart(2,'0')).join('');
 const id=hash.slice(0,32),report:FeedbackReport={...data,createdAt:new Date(now).toISOString(),build:outskirtsVersion,id};
 const saved=await bucket.put(prefix+date(now)+'/'+id+'.json',JSON.stringify(report),{onlyIf:{etagDoesNotMatch:'*'},httpMetadata:{contentType:'application/json'}});
 if(!saved)throw new InputError('This browser already sent feedback today.',429,'feedback_daily_limit');
 return {ok:true};
}
export async function readPlaytestReports(bucket:R2Bucket,query:URLSearchParams,now=Date.now()){
 const day=query.get('day')??date(now),cursor=query.get('cursor');
 if(!dayRegex.test(day)||!Number.isFinite(Date.parse(day))||new Date(day).toISOString().slice(0,10)!==day||day>date(now)||cursor&&cursor.length>2048)throw new InputError('Choose a valid date.');
 const list=await bucket.list({prefix:prefix+day+'/',limit:40,...cursor?{cursor}:{}});
 const reports=await Promise.all(list.objects.map(async x=>(await bucket.get(x.key))?.json<FeedbackReport>()));
 return {day,reports:reports.filter((x):x is FeedbackReport=>!!x).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)),nextCursor:list.truncated?list.cursor:null};
}
