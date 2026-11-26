import {keccak_256} from '@noble/hashes/sha3';
import {bytesToHex,hexToBytes} from '@noble/hashes/utils';
import {addressWord,chainUnavailable,safeNumber,tag,vaultChain,wordValue,type VaultRpc} from './lammb-rpc';
import {originalSuitedApeContract,publicWalletCheck,walletDrops,type HolderCheck,type WalletDrop} from '../lammb-mint-wallet';

const seaDrop='0x00005ea00ac477b1030ce78506496e8c2de24bf5';
const seaHash='53e4b9339cf624803c9a7d0195576cca5b917920813508d86b3eb93dcbabeb5c';
const collectionPins={
 wearers:{hash:'93e8c111484ea0a9a2fff79703149be48d940ae30ff9db729a89dc3ad036cae9'},
 '8bitshood':{hash:'e3e252831cdd0c11e1327d04a57ddd9bfa11ef49d50edb524040d98bfb228bc4',implementation:'0x09a26fc8fcef18192e267d7a6da9dfb4be81dd6a',implementationHash:'da60742d810ae5de9c087af2e82b05fb84e9112cfade927fca0db6490ea52519'},
} as const;
export function codeMatches(value:unknown,expected:string){
 return typeof value==='string'&&value.length<=49154&&/^0x(?:[0-9a-f]{2})+$/i.test(value)&&
  bytesToHex(keccak_256(hexToBytes(value.slice(2))))===expected;
}
export async function verifyMintCollection(slug:WalletDrop,rpc:VaultRpc,at:string){
 const target=walletDrops[slug].address,pin=collectionPins[slug];
 const [collectionCode,implementation]=await Promise.all([rpc('eth_getCode',[target,at]),
  'implementation' in pin?rpc('eth_getCode',[pin.implementation,at]):Promise.resolve(null)]);
 if(!codeMatches(collectionCode,pin.hash)||('implementationHash' in pin&&!codeMatches(implementation,pin.implementationHash)))throw chainUnavailable();
}
// Public read-only ABI calls. All contract targets are operator-reviewed pins,
// including the immutable clone's implementation; unmatched code fails closed.
export async function walletMintRead(slug:WalletDrop,wallet:string,chain=vaultChain){
 const target=walletDrops[slug].address;
 return chain(async(rpc,head)=>{
  const at=tag(head.number);
  const [venueCode,terms,stats]=await Promise.all([
   rpc('eth_getCode',[seaDrop,at]),
   rpc('eth_call',[{to:seaDrop,data:'0xbc6a629c'+addressWord(target),gas:'0x493e0'},at]),
   rpc('eth_call',[{to:target,data:'0x840e15d4'+addressWord(wallet),gas:'0x493e0'},at]),verifyMintCollection(slug,rpc,at),
  ]);
  if(!codeMatches(venueCode,seaHash))throw chainUnavailable();
  const verified=publicWalletCheck(terms,stats,head.number,head.timestamp);
  if(!verified)throw chainUnavailable();
  return {...verified,blockHash:head.hash};
 });
}

// Holdings are a public prerequisite signal only, not a snapshot or an OpenSea allocation.
export async function suitedApeHolderRead(wallet:string,chain=vaultChain):Promise<HolderCheck>{
 return chain(async(rpc,head)=>{
  const raw=await rpc('eth_call',[{to:originalSuitedApeContract,data:'0x70a08231'+addressWord(wallet),gas:'0x493e0'},tag(head.number)]);
  return {kind:'holder-balance',holdings:safeNumber(wordValue(raw)),block:head.number,timestamp:head.timestamp};
 });
}
