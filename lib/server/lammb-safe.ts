import {keccak_256} from '@noble/hashes/sha3';
import {bytesToHex,hexToBytes,utf8ToBytes} from '@noble/hashes/utils';
import {InputError} from '../submission-validation';
import {GENESIS_CONTRACT,ROYALTY_SAMPLE_IDS} from '../lammb-vault';
import {addressWord,hexWord,isAddress,royaltyAt,tag,vaultChain} from './lammb-rpc';

export const SAFE_FACTORY='0x4e1dcf7ad4e460cfd30791ccc4f9c8a4f820ec67';
export const SAFE_L2='0x29fcb43b46531bca003ddc8fcb67ffe91900c762';
export const SAFE_FALLBACK='0xfd0732dc9e303f09fcef3a7388ad10a83459ec99';
const safeWord=/^0{24}[a-f0-9]{40}$/;
const w=(x:unknown)=>typeof x==='string'&&/^0x(?:[a-f0-9]{64})+$/i.test(x)?x.toLowerCase().slice(2).match(/.{64}/g)??[]:[];
const slot=(v:string)=>'0x'+bytesToHex(keccak_256(utf8ToBytes(v)));
const selector=(v:string)=>slot(v).slice(0,10);
const invalid=()=>new InputError('Destination is not a verified unmodified Safe v1.4.1 L2 with a two-or-more signer threshold.',422);
export const storageWord=(v:unknown)=>{
 const words=w(v);if(words.length!==1||!safeWord.test(words[0]))throw invalid();return '0x'+words[0].slice(24);
};
// Derived from the deployed v1.4.1 factory proxyCreationCode via a read-only constructor simulation.
export const SAFE_PROXY_RUNTIME_HASH='d7d408ebcd99b2b70be43e20253d6d92a8ea8fab29bd3be7f55b10032331fb4c';
export function validateSafeShape(code:unknown,implementation:unknown,ownersOut:unknown,
  thresholdOut:unknown,modulesOut:unknown,guardOut:unknown,fallbackOut:unknown,approvedHash=SAFE_PROXY_RUNTIME_HASH){
  if(typeof code!=='string'||!/^0x[0-9a-f]{2,1200}$/i.test(code)||code.length%2!==0||
    bytesToHex(keccak_256(hexToBytes(code.slice(2))))!==approvedHash||storageWord(implementation)!==SAFE_L2)throw invalid();
  const addresses=w(ownersOut),threshold=w(thresholdOut),modules=w(modulesOut);
  if(addresses.length<4||addresses[0]!==hexWord(32)||threshold.length!==1||modules.length!==3||
      modules[0]!==hexWord(64)||modules[1]!==hexWord(1)||modules[2]!==hexWord(0))throw invalid();
  const n=Number(BigInt('0x'+addresses[1])),t=Number(BigInt('0x'+threshold[0]));
  if(n<2||n>20||addresses.length!==n+2||t<2||t>n)throw invalid();
  const owners=addresses.slice(2).map(a=>storageWord('0x'+a));
  if(owners.some(a=>!isAddress(a)||a==='0x'+hexWord(1).slice(24))||new Set(owners).size!==owners.length)throw invalid();
  const zero='0x'+'0'.repeat(40);
  if(storageWord(guardOut)!==zero||![zero,SAFE_FALLBACK].includes(storageWord(fallbackOut)))throw invalid();
  return {owners,threshold:t};
}
export async function verifyRoyaltySafe(value:unknown){
  if(!isAddress(value))throw new InputError('Enter a valid Robinhood Chain Safe address.',400);
  const address=value.toLowerCase();
  if(address===GENESIS_CONTRACT||address===SAFE_L2||address===SAFE_FACTORY)throw invalid();
  return vaultChain(async(rpc,head)=>{
    const block=tag(head.number);
    const call=(to:string,data:string)=>rpc('eth_call',[{to,data},block]);
    const [code,implementation,owners,threshold,modules,guard,fallback,...royalties]=await Promise.all([
      rpc('eth_getCode',[address,block]),
      call(address,selector('masterCopy()')),call(address,selector('getOwners()')),call(address,selector('getThreshold()')),
      call(address,selector('getModulesPaginated(address,uint256)')+hexWord(1)+hexWord(20)),
      rpc('eth_getStorageAt',[address,slot('guard_manager.guard.address'),block]),
      rpc('eth_getStorageAt',[address,slot('fallback_manager.handler.address'),block]),
      ...ROYALTY_SAMPLE_IDS.map(id=>royaltyAt(rpc,BigInt(id),BigInt(10000),block))
    ]);
    const state=validateSafeShape(code,implementation,owners,threshold,modules,guard,fallback);
    const [first]=royalties;
    const consistent=royalties.every(x=>x.receiver===first.receiver&&x.amount===first.amount);
    return {address,chainId:4663,block:head.number,version:'1.4.1 L2',...state,royaltiesCurrentlyRouteThere:consistent&&first.receiver===address,
      observedRoyaltyRecipient:consistent?first.receiver:null,nextAction:'Confirm the signer set and a small receipt test, then update OpenSea as the verified collection owner.'};
  });
}
