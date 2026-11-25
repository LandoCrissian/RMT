import {database,requireAdmin,runtime} from '@/lib/server/runtime';
import {handle,json,readMutation} from '@/lib/server/http';
import {btcAccounting,importBtcEntry,reconcileTreasuryAddress} from '@/lib/server/lammb-btc';
import {verifyLimit} from '@/lib/server/lammb-wallet';
import {configuredMiningStatus} from '@/lib/server/lammb-braiins-credential';
import {InputError} from '@/lib/submission-validation';

export const dynamic='force-dynamic';
async function owner(request:Request){
 const a=await requireAdmin(request);
 if(a.role!=='owner')throw new InputError('Only the RMT owner can access Bitcoin accounting.',403);
 return a;
}
export const GET=(request:Request)=>handle(async()=>{
 const a=await owner(request),config=runtime(),db=database();
 const [ledger,pool,onChain]=await Promise.all([btcAccounting(db,config.RMT_LAMMB_BTC_TREASURY),configuredMiningStatus(db,config),reconcileTreasuryAddress(config.RMT_LAMMB_BTC_TREASURY)]);
 return json({account:a.userId,...ledger,reconciliation:{...onChain,unreconciledSats:onChain.status==='agreed'&&ledger.activity?onChain.confirmedSats-ledger.activity.retained:null},pool:pool.status,mining:pool,execution:'not-authorized'});
});
export const POST=(request:Request)=>handle(async()=>{
 const body=await readMutation(request),a=await owner(request),db=database();
 if(request.headers.get('X-RMT-Account')!==a.userId)throw new InputError('Refresh the owner session before importing a transaction.',409);
 await verifyLimit(db,'btc-ledger:'+a.userId,8,60_000);
 return json(await importBtcEntry(db,runtime().RMT_LAMMB_BTC_TREASURY,a.userId,body));
});
