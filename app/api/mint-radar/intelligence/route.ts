import {runtime} from '@/lib/server/runtime';
import {json} from '@/lib/server/http';
import {readRadarIntelligence} from '@/lib/server/radar-intelligence';
export const dynamic='force-dynamic';
export async function GET(){
 const {BUCKET,DB}=runtime();
 if(!DB)return json({status:'unavailable'},503);
 try{return json({status:'ok',...await readRadarIntelligence(BUCKET,DB,Date.now())});}
 catch{return json({status:'unavailable'},503);}
}
