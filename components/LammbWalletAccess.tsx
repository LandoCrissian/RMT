'use client';
import {useEffect,useRef,useState} from 'react';
import {ArrowUpRight,Copy,Wallet} from 'lucide-react';
import {ROBINHOOD_CHAIN_ID,ROBINHOOD_RPC,ROBINHOOD_EXPLORER,VAULT_MINIMUM,type VaultMember} from '@/lib/lammb-vault';

type Provider={request:(options:{method:string;params?:unknown[]})=>Promise<unknown>;
  on?:(event:string,callback:()=>void)=>void;removeListener?:(event:string,callback:()=>void)=>void;};
type WalletChoice={id:string;name:string;provider:Provider};
type Challenge={challengeId:string;address:string;chainId:number;message:string;expiresAt:number};
const api='/api/lammb-vault';
const addressOk=(address:unknown):address is string=>typeof address==='string'&&/^0x[\da-f]{40}$/i.test(address);
export const short=(s:string)=>s.slice(0,8)+'…'+s.slice(-6);
const chainId='0x'+ROBINHOOD_CHAIN_ID.toString(16);
class VaultError extends Error{constructor(message:string,public status:number){super(message);}}
export async function request<T>(query='',body?:object,signal?:AbortSignal):Promise<T>{
  const response=await fetch(api+query,{credentials:'same-origin',cache:'no-store',signal,
    ...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
  const value=await response.json().catch(()=>null) as ({error?:string}&T)|null;
  if(!response.ok||!value)throw new VaultError(value?.error??'The Vault could not load. Try again.',response.status);
  return value as T;
}
async function onChain(provider:Provider){
  const active=await provider.request({method:'eth_chainId'});
  return typeof active==='string'&&Number(active)===ROBINHOOD_CHAIN_ID;
}
async function account(provider:Provider){
  if(!await onChain(provider))throw Error('Switch your wallet to Robinhood Chain mainnet.');
  const addresses=await provider.request({method:'eth_accounts'});
  if(!Array.isArray(addresses)||!addressOk(addresses[0]))throw Error('Unlock your wallet and choose the account that holds your Genesis NFTs.');
  return addresses[0].toLowerCase();
}
export function useLammbWallet(){
  const [wallets,setWallets]=useState<WalletChoice[]>([]),[walletId,setWalletId]=useState('');
  const [challenge,setChallenge]=useState<Challenge|null>(null),[member,setMember]=useState<VaultMember|null>(null);
  const [stage,setStage]=useState(''),[error,setError]=useState('');
  const pending=useRef<AbortController|null>(null),epoch=useRef(0);
  const wallet=wallets.find(w=>w.id===walletId)??wallets[0];
  useEffect(()=>{
    const add=(id:string,name:string,provider:Provider|undefined)=>{
      if(!provider||typeof provider.request!=='function')return;
      setWallets(old=>{
        const previous=old.find(w=>w.provider===provider);
        if(previous&&previous.id==='injected'&&id!=='injected')return old.map(w=>w===previous?{id,name,provider}:w);
        if(previous||old.some(w=>w.id===id))return old;
        return [...old,{id,name,provider}];
      });
    };
    const announce=(e:Event)=>{
      const d=(e as CustomEvent).detail;
      if(typeof d?.info?.uuid==='string'&&typeof d?.info?.name==='string')add(d.info.uuid,d.info.name.slice(0,64),d.provider);
    };
    const legacy=()=>add('injected','Browser wallet',(window as Window&{ethereum?:Provider}).ethereum);
    window.addEventListener('eip6963:announceProvider',announce);
    window.addEventListener('ethereum#initialized',legacy);
    window.dispatchEvent(new Event('eip6963:requestProvider'));
    legacy();
    return ()=>{pending.current?.abort();epoch.current++;window.removeEventListener('eip6963:announceProvider',announce);window.removeEventListener('ethereum#initialized',legacy);};
  },[]);
  function reset(reason=''){
    epoch.current++;pending.current?.abort();pending.current=null;
    setChallenge(null);setMember(null);setStage('');setError(reason);
    return request('',{action:'disconnect'}).catch(()=>{});
  }
  const provider=wallet?.provider,verified=Boolean(challenge||member),sessionActive=member?.eligible===true;
  useEffect(()=>{
    if(!provider||!verified)return;
    const events=['accountsChanged','chainChanged','disconnect'];
    const changed=()=>{void reset('Your wallet connection changed. Verify the new connection to continue.');};
    for(const event of events)provider.on?.(event,changed);
    return ()=>{for(const event of events)provider.removeListener?.(event,changed);};
  },[provider,verified]);
  useEffect(()=>{
    if(!challenge)return;
    const timer=setTimeout(()=>{
      epoch.current++;pending.current?.abort();pending.current=null;
      setChallenge(null);setStage('');setError('This message expired. Connect again to prepare a new one.');
    },Math.max(0,challenge.expiresAt-Date.now()));
    return ()=>clearTimeout(timer);
  },[challenge]);

  useEffect(()=>{
    if(!provider||verified)return;
    // Restore only when the injected wallet still exposes the session's account and network.
    const controller=new AbortController(),sequence=epoch.current;
    void (async()=>{
      try {
        const address=await account(provider);
        if(controller.signal.aborted||sequence!==epoch.current)return;
        const result=await request<VaultMember>('?view=member',undefined,controller.signal);
        if(!controller.signal.aborted&&sequence===epoch.current&&!pending.current&&result.address===address)setMember(result);
      }catch{/* No prior session is an ordinary locked state. */}
    })();
    return ()=>controller.abort();
  },[provider,verified]);
  useEffect(()=>{
    if(!sessionActive||!provider)return;
    const controller=new AbortController(),sequence=epoch.current;
    let inFlight=false;
    const check=async()=>{
      if(inFlight||document.hidden)return;
      inFlight=true;
      try{
        const address=await account(provider);
        if(address!==member?.address){if(!controller.signal.aborted&&sequence===epoch.current)void reset('Your wallet connection changed. Verify it again.');return;}
        const result=await request<VaultMember>('?view=member',undefined,controller.signal);
        if(!controller.signal.aborted&&sequence===epoch.current){setError('');setMember(result);}
      }catch(e){
        if(!controller.signal.aborted&&sequence===epoch.current) {
          setMember(null);setError(e instanceof Error?e.message:'Your access could not be rechecked. Verify your wallet again.');
        }
      }finally{inFlight=false;}
    };
    const timer=setInterval(()=>void check(),45_000);
    const visibility=()=>{if(!document.hidden)void check();};
    document.addEventListener('visibilitychange',visibility);
    return ()=>{controller.abort();clearInterval(timer);document.removeEventListener('visibilitychange',visibility);};
  },[sessionActive,provider,member?.address]);

  async function connect(){
    if(!wallet||pending.current)return;
    const controller=new AbortController(),p=wallet.provider;
    pending.current=controller;setError('');
    const guard=()=>{if(controller.signal.aborted)throw Error('Wallet request cancelled.');};
    try{
      if(!challenge){
        setMember(null);setStage('Connecting wallet…');
        await p.request({method:'eth_requestAccounts'});guard();
        if(!await onChain(p)){
          try{await p.request({method:'wallet_switchEthereumChain',params:[{chainId}]});}
          catch(e){
            if(Number((e as {code?:number})?.code)!==4902)throw e;
            await p.request({method:'wallet_addEthereumChain',params:[{chainId,chainName:'Robinhood Chain',
              nativeCurrency:{name:'Ether',symbol:'ETH',decimals:18},rpcUrls:[ROBINHOOD_RPC],blockExplorerUrls:[ROBINHOOD_EXPLORER]}]});
            guard();
            if(!await onChain(p))await p.request({method:'wallet_switchEthereumChain',params:[{chainId}]});
          }
        }
        guard();
        const address=await account(p);guard();setStage('Preparing verification…');
        const next=await request<Challenge>('',{action:'challenge',address},controller.signal);
        if(next.chainId!==ROBINHOOD_CHAIN_ID||next.address.toLowerCase()!==address||next.expiresAt<=Date.now()||
          (await account(p))!==address)throw Error('Your wallet changed. Connect again.');
        guard();setChallenge(next);
      }else{
        const address=await account(p);guard();
        if(address!==challenge.address.toLowerCase()||challenge.expiresAt<=Date.now())throw Error('Your wallet or signature request changed. Connect again.');
        setStage('Review the message in your wallet…');
        const message='0x'+Array.from(new TextEncoder().encode(challenge.message),b=>b.toString(16).padStart(2,'0')).join('');
        const signature=await p.request({method:'personal_sign',params:[message,challenge.address]});guard();
        if(typeof signature!=='string'||!/^0x(?:[\da-f]{2})+$/i.test(signature))throw Error('Your wallet did not return a supported signature.');
        if(await account(p)!==address)throw Error('Your wallet account changed. Connect again.');
        guard();setStage('Checking live holdings…');
        let result=await request<VaultMember>('',{action:'verify',challengeId:challenge.challengeId,signature},controller.signal);
        guard();
        if(result.eligible)result=await request<VaultMember>('?view=member',undefined,controller.signal);
        guard();setChallenge(null);setMember(result);
      }
    }catch(e){
      if(!controller.signal.aborted){setChallenge(null);setError(Number((e as {code?:number})?.code)===4001?
        'Wallet request cancelled. Nothing was sent.':e instanceof Error?e.message:'Your wallet could not complete the request.');}
    }finally{if(pending.current===controller){pending.current=null;setStage('');}}
  }
  return {wallets,wallet,walletId,setWalletId,challenge,member,stage,error,connect,reset};
}
export function LammbWalletPanel({access,id,market=false}:{access:ReturnType<typeof useLammbWallet>;id:string;market?:boolean}){
  const {wallets,wallet,setWalletId,challenge,member,stage,error,connect,reset}=access;
  const [showHelp,setHelp]=useState(false),[copy,setCopy]=useState('');
  const page=market?'/lammb-vault/market':'/lammb-vault';
  const canonical='https://rmtlaunch.fun'+page;
  async function copyPage(){
    try{await navigator.clipboard.writeText(canonical);setCopy('Link copied. Paste it into your wallet’s Web3 browser.');}
    catch{setCopy('Select and copy the address below.');}
  }
  return <div className="lv-gate-action">
    {member?<><div className={'lv-status '+(member.eligible?'good':'')}><span/>{member.eligible?'Wallet verified':'Wallet verified · Vault locked'}</div>
      <strong className="lv-count">{member.balance} <small>LAMMBs in this wallet</small></strong>
      <p><code>{short(member.address)}</code>{!member.eligible&&<> · {Math.max(0,VAULT_MINIMUM-member.balance)} more needed for the Vault.</>}</p>
      {market&&member.eligible&&<p>{member.balance>=25?'Founders Circle unlocked.':member.balance>=10?'Operator tools unlocked.':'Vault access unlocked. Operator tools need 10 in the same wallet.'} <a href="/lammb-vault#wallet-access">Open holder Vault <ArrowUpRight size={14}/></a></p>}
      <div className="lv-inline">{!member.eligible&&wallet&&<button className="lv-btn primary" onClick={()=>void connect()} disabled={Boolean(stage)}>{stage||'Verify again'}</button>}
      <button className="lv-btn" onClick={()=>void reset()}>Disconnect wallet</button></div></>:
      wallets.length>0?<><label className="lv-field" htmlFor={id}>Wallet
        <select id={id} value={wallet?.id??''} onChange={e=>{setWalletId(e.target.value);void reset();}} disabled={Boolean(stage)}>
          {wallets.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}
        </select></label>
        {challenge&&<details><summary>Review the exact message</summary><pre>{challenge.message}</pre></details>}
        <button className="lv-btn primary" type="button" disabled={Boolean(stage)} onClick={()=>void connect()}><Wallet size={17}/>{stage||(challenge?'Sign message to verify':'Connect wallet')}</button></>:
      <><button className="lv-btn primary" type="button" aria-expanded={showHelp} aria-controls={id+'-help'} onClick={()=>setHelp(v=>!v)}><Wallet size={17}/> Connect wallet</button>
      <p>No wallet detected in this browser. The public dashboard is always open.</p>
      <div id={id+'-help'} hidden={!showHelp}>
        <p>On iPhone or Android, open Robinhood Wallet and paste this link into its Web3 browser. On desktop, open this page in a browser with a compatible wallet extension.</p>
        <div className="lv-inline"><button className="lv-btn" type="button" onClick={()=>void copyPage()}><Copy size={16}/> Copy desk link</button>
          <a className="lv-btn" href="https://robinhood.com/us/en/support/articles/connect-to-dapps/" target="_blank" rel="noreferrer">Wallet instructions <ArrowUpRight size={15}/></a></div>
        <label className="lv-field">Page address<input readOnly value={canonical} onFocus={e=>e.currentTarget.select()}/></label>
        <p role="status">{copy}</p>
      </div></>}
    {error&&<p role="alert" className="lv-error">{error}</p>}
    <span className="sr-only" role="status">{stage}</span>
  </div>;
}
