'use client';
import {useEffect,useRef,useState} from 'react';
import {ChevronDown,Wallet,ArrowUpRight} from 'lucide-react';
import {ethPrice,isWalletDrop,mutantHolderCheck,walletDrops,type HolderCheck,type WalletCheck,type WalletDrop} from '../lib/lammb-mint-wallet';

const copy={
 en:{title:'Check a wallet',about:'Check a supported public mint cap or the current holder requirement. No wallet connection or signature.',address:'Public Robinhood Chain address',privacy:'The address is sent to a Robinhood Chain RPC for this check. RMT does not save it.',drop:'Collection',button:'Check wallet',pending:'Reading chain…',err:'Could not verify the wallet against a fresh block. Try again shortly.',busy:'Too many checks. Wait a minute and try again.',bad:'Enter a valid public wallet address.',report:'Public mint check',wallet:'Already minted by wallet',left:'Remaining under public cap',supply:'Collection supply left',price:'Mint price before gas',source:'Block',private:'GTD and FCFS access is not checked. The creator’s allowlist or marketplace is the source for private allocation.',note:'This is a cap check, not a guarantee you can mint. Wallet authorization, gas and all transaction requirements were not checked.',upcoming:'Public phase not open yet',closed:'Public phase closed','sold-out':'Collection sold out','wallet-cap':'Public wallet cap reached',room:'Room under public cap',na:'Not available',at:'As of'},
 es:{title:'Consultar una billetera',about:'Consulta el cupo público o el requisito actual de titularidad. No hace falta conectar ni firmar.',address:'Dirección pública en Robinhood Chain',privacy:'La dirección se envía a un nodo RPC de Robinhood Chain para esta consulta. RMT no la guarda.',drop:'Colección',button:'Consultar billetera',pending:'Consultando la cadena…',err:'No se pudo verificar la billetera en un bloque reciente. Inténtalo de nuevo en breve.',busy:'Demasiadas consultas. Espera un minuto y vuelve a intentarlo.',bad:'Introduce una dirección pública válida.',report:'Consulta de acuñación pública',wallet:'Ya acuñados por la billetera',left:'Cupo público restante',supply:'Unidades restantes en la colección',price:'Precio sin gas',source:'Bloque',private:'No se comprueba el acceso GTD ni FCFS. Consulta la lista del creador o el mercado para conocer tu asignación privada.',note:'Se comprueba el cupo, no se garantiza que puedas acuñar. No se verificaron la autorización, el gas ni todos los requisitos de la transacción.',upcoming:'La fase pública aún no abre',closed:'Fase pública cerrada','sold-out':'Colección agotada','wallet-cap':'Límite público alcanzado',room:'Hay cupo público disponible',na:'No disponible',at:'Verificado a las'},
};
export function LammbMintWalletCheck({es}:{es:boolean}){
 const t=copy[es?'es':'en'],[address,setAddress]=useState(''),[slug,setSlug]=useState<WalletDrop|typeof mutantHolderCheck>('wearers');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[result,setResult]=useState<WalletCheck|HolderCheck|null>(null);
 const request=useRef(0),panel=useRef<HTMLDetailsElement>(null);
 useEffect(()=>{
  const reveal=()=>{if(location.hash==='#mint-wallet'&&panel.current){panel.current.open=true;panel.current.querySelector('summary')?.focus({preventScroll:true});}};
  reveal();window.addEventListener('hashchange',reveal);return()=>window.removeEventListener('hashchange',reveal);
 },[]);
 const selected=slug===mutantHolderCheck?'Mutant Broker Apes':walletDrops[slug].name;
 const clear=()=>{request.current++;setError('');setResult(null);setBusy(false);};
 const check=async(e:React.FormEvent)=>{e.preventDefault();const id=++request.current;setResult(null);setError('');
  const wallet=address.trim();if(!/^0x[0-9a-f]{40}$/i.test(wallet)||/^0x0{40}$/i.test(wallet)){setError(t.bad);return;}
  setBusy(true);
  try{
   const r=await fetch('/api/lammb-mint-wallet',{method:'POST',cache:'no-store',credentials:'omit',headers:{'content-type':'application/json'},body:JSON.stringify({slug,wallet}),signal:AbortSignal.timeout(22000)});
   if(id!==request.current)return;
   if(!r.ok){setError(r.status===429?t.busy:t.err);return;}const data=await r.json() as WalletCheck|HolderCheck;if(id===request.current)setResult(data);
  }catch{if(id===request.current)setError(t.err);}finally{if(id===request.current)setBusy(false);}
 };
 const number=(n:number)=>n.toLocaleString(es?'es':'en-US');
 return <details className="md-wallet" id="mint-wallet" ref={panel}><summary><Wallet size={17} aria-hidden="true"/><strong>{t.title}</strong><ChevronDown size={16} aria-hidden="true"/></summary>
 <div className="md-wallet-body"><p>{t.about}</p>
 <form onSubmit={check}><label>{t.address}<input value={address} onChange={e=>{clear();setAddress(e.target.value);}} placeholder="0x…" autoComplete="off" autoCapitalize="off" spellCheck={false} required maxLength={42}/></label>
 <label>{t.drop}<select value={slug} onChange={e=>{const x=e.target.value;if(isWalletDrop(x)||x===mutantHolderCheck){clear();setSlug(x);}}}>{Object.entries(walletDrops).map(([k,v])=><option key={k} value={k}>{v.name}</option>)}<option value={mutantHolderCheck}>{es?'Mutant Broker Apes · requisito de titularidad':'Mutant Broker Apes · holder prerequisite'}</option></select></label>
 <button className="button button-lime" type="submit" disabled={busy}>{busy?t.pending:t.button}</button></form>
 <p className="md-wallet-small">{t.privacy}</p>
 <div aria-live="polite">
 {error&&<p className="md-wallet-error">{error}</p>}
 {result&&'holdings' in result&&<section className="md-wallet-result" aria-label={es?'Titularidad actual':'Current holdings'}>
  <h3>{es?'Suited Apes originales en esta billetera':'Original Suited Apes in this wallet'} · {number(result.holdings)}</h3>
  <p>{es?'Este saldo no confirma la elegibilidad para acuñar ni una asignación. Consulta el registro final y la lista del creador.':'This balance does not confirm mint eligibility or allocation. Check the creator’s final snapshot and allowlist.'}</p>
  <a href={'https://robinhoodchain.blockscout.com/block/'+result.block} target="_blank" rel="noreferrer noopener">{t.source} {number(result.block)} <ArrowUpRight size={12} aria-hidden="true"/></a>
 </section>}
 {result&&!('holdings' in result)&&<section className="md-wallet-result" aria-label={t.report}><h3>{selected} · {t[result.publicStatus]}</h3>
  <dl className="md-facts"><div><dt>{t.wallet}</dt><dd>{number(result.minted)}</dd></div><div><dt>{t.left}</dt><dd>{result.publicRemaining===null?t.na:number(result.publicRemaining)}</dd></div><div><dt>{t.supply}</dt><dd>{number(result.collectionRemaining)}</dd></div></dl>
  <p>{t.price} · {ethPrice(result.nativePriceWei)} ETH</p>
  <p>{t.at} <time dateTime={new Date(result.timestamp*1000).toISOString()}>{new Intl.DateTimeFormat(es?'es':'en-US',{dateStyle:'medium',timeStyle:'medium',timeZone:'UTC'}).format(result.timestamp*1000)} UTC</time> · <a href={'https://robinhoodchain.blockscout.com/block/'+result.block} target="_blank" rel="noreferrer noopener">{t.source} {number(result.block)} <ArrowUpRight size={12} aria-hidden="true"/></a></p>
  <p className="md-wallet-small">{t.note}</p></section>}
 </div><p className="md-wallet-small">{t.private}</p></div></details>;
}
