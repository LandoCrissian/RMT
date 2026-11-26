import {database,runtime} from '@/lib/server/runtime';
import {handle,json,readMutation} from '@/lib/server/http';
import {verifyLimit,tokenHash} from '@/lib/server/lammb-wallet';
import {isAddress} from '@/lib/server/lammb-rpc';
import {isPublicMintDrop,publicMintDrops} from '@/lib/public-mint-finder';
import {InputError} from '@/lib/submission-validation';
import {isWalletDrop,mutantHolderCheck,genesisHolderCheck} from '@/lib/lammb-mint-wallet';
import {genesisHolderRead,publicMintWalletRead,suitedApeHolderRead,walletMintRead} from '@/lib/server/lammb-mint-wallet';
export const dynamic='force-dynamic';
export function POST(request:Request){
 return handle(async()=>{
  const data=await readMutation(request);
  if(!data||typeof data!=='object'||Array.isArray(data))throw new InputError('Invalid wallet check.');
  const {wallet,slug}=data as Record<string,unknown>;
  const finder=isPublicMintDrop(slug)&&runtime().RMT_PUBLIC_MINT_FINDER==='1'?slug:null;
  const genesis=slug===genesisHolderCheck&&runtime().RMT_PUBLIC_MINT_FINDER==='1';
  if(Object.keys(data).length!==2||(!finder&&!genesis&&!isWalletDrop(slug)&&slug!==mutantHolderCheck)||!isAddress(wallet))throw new InputError('Use a reviewed drop and a valid public wallet address.');
  const db=database(),ip=request.headers.get('cf-connecting-ip')??'';
  // No wallet identifier or check result is stored. Rate counters are
  // deliberately separate from existing membership controls.
  await verifyLimit(db,'mint-wallet-global',24,60_000);
  if(/^[\da-f:.]{3,45}$/i.test(ip))await verifyLimit(db,'mint-wallet:'+await tokenHash('mint-wallet-rate',ip),5,60_000);
  await db.prepare("DELETE FROM lammb_vault_limits WHERE key GLOB 'mint-wallet*' AND expires_at<=?").bind(Date.now()).run();
  if(finder||genesis){
   const hidden=await db.prepare("SELECT 1 AS hidden FROM project_controls WHERE project_id=? AND visibility<>'public'").bind(genesis?'lammbs':publicMintDrops[finder!].projectId).first();
   if(hidden)throw new InputError('Mint unavailable.',404);
   return json(genesis?await genesisHolderRead(wallet.toLowerCase()):await publicMintWalletRead(finder!,wallet.toLowerCase()));
  }
  return json(slug===mutantHolderCheck?await suitedApeHolderRead(wallet.toLowerCase()):isWalletDrop(slug)?await walletMintRead(slug,wallet.toLowerCase()):null);
 });
}
