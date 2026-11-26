import {database} from '@/lib/server/runtime';
import {handle,json,readMutation} from '@/lib/server/http';
import {verifyLimit,tokenHash} from '@/lib/server/lammb-wallet';
import {isAddress} from '@/lib/server/lammb-rpc';
import {InputError} from '@/lib/submission-validation';
import {isWalletDrop,mutantHolderCheck} from '@/lib/lammb-mint-wallet';
import {suitedApeHolderRead,walletMintRead} from '@/lib/server/lammb-mint-wallet';
export const dynamic='force-dynamic';
export function POST(request:Request){
 return handle(async()=>{
  const data=await readMutation(request);
  if(!data||typeof data!=='object'||Array.isArray(data))throw new InputError('Invalid wallet check.');
  const {wallet,slug}=data as Record<string,unknown>;
  if(Object.keys(data).length!==2||(!isWalletDrop(slug)&&slug!==mutantHolderCheck)||!isAddress(wallet))throw new InputError('Use a reviewed drop and a valid public wallet address.');
  const db=database(),ip=request.headers.get('cf-connecting-ip')??'';
  // No wallet identifier or check result is stored. Rate counters are
  // deliberately separate from existing membership controls.
  await verifyLimit(db,'mint-wallet-global',24,60_000);
  if(/^[\da-f:.]{3,45}$/i.test(ip))await verifyLimit(db,'mint-wallet:'+await tokenHash('mint-wallet-rate',ip),5,60_000);
  await db.prepare("DELETE FROM lammb_vault_limits WHERE key GLOB 'mint-wallet*' AND expires_at<=?").bind(Date.now()).run();
  return json(slug===mutantHolderCheck?await suitedApeHolderRead(wallet.toLowerCase()):await walletMintRead(slug,wallet.toLowerCase()));
 });
}
