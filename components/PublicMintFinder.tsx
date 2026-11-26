'use client';
import {useEffect,useRef,useState} from 'react';
import {ArrowUpRight,Clock3,Wallet} from 'lucide-react';
import {ethPrice,type WalletCheck} from '../lib/lammb-mint-wallet';
import {findPublicMints,isPublicMintDrop,publicMintDrops,publicMintState,type MintFinderRow,type PublicMintDrop} from '../lib/public-mint-finder';

export function PublicMintFinder({es}:{es:boolean}){
 const t=(en:string,sp:string)=>es?sp:en;
 const [rows,setRows]=useState<MintFinderRow[]>([]),[loaded,setLoaded]=useState(false),[enabled,setEnabled]=useState(true);
 const [now,setNow]=useState(0),[mode,setMode]=useState<'active'|'free'|'all'>('active');
 const [selected,setSelected]=useState<PublicMintDrop|null>(null),[address,setAddress]=useState('');
 const [proof,setProof]=useState<WalletCheck|null>(null),[error,setError]=useState(''),[waiting,setWaiting]=useState(false);
 const check=useRef<AbortController|null>(null);
 useEffect(()=>{
  const end=new AbortController();let working=false;
  async function refresh(){
   if(working||document.visibilityState!=='visible'||end.signal.aborted)return;
   working=true;
   try{
    const r=await fetch('/api/mint-radar/public-mints',{cache:'no-store',signal:AbortSignal.any([end.signal,AbortSignal.timeout(8000)])});
    const result=r.ok?await r.json() as {status?:string;rows?:MintFinderRow[]}:null;
    if(!end.signal.aborted){
     setRows(result?.status==='ok'&&Array.isArray(result.rows)?result.rows.filter((x:MintFinderRow)=>isPublicMintDrop(x.key)):[]);
     setEnabled(result?.status!=='disabled');setLoaded(true);setNow(Date.now());
    }
   }catch{if(!end.signal.aborted){setRows([]);setLoaded(true);}}
   finally{working=false;}
  }
  void refresh();
  // One early warmup for a cold cache, then only refresh while the page is visible.
  const warmup=window.setTimeout(refresh,4000);
  const pulse=window.setInterval(refresh,15_000);
  const age=window.setInterval(()=>setNow(Date.now()),1000);
  document.addEventListener('visibilitychange',refresh);
  return ()=>{end.abort();check.current?.abort();window.clearTimeout(warmup);window.clearInterval(pulse);window.clearInterval(age);document.removeEventListener('visibilitychange',refresh);};
 },[]);
 function resetCheck(){
  check.current?.abort();setWaiting(false);setProof(null);setError('');
 }
 async function submit(e:React.FormEvent){
  e.preventDefault();
  if(!selected)return;
  const wallet=address.trim();
  if(!/^0x[0-9a-f]{40}$/i.test(wallet)||/^0x0{40}$/i.test(wallet)){setError(t('Enter a valid public wallet address.','Introduce una dirección pública válida.'));return;}
  resetCheck();const token=new AbortController();check.current=token;setWaiting(true);
  try{
   const response=await fetch('/api/lammb-mint-wallet',{method:'POST',cache:'no-store',credentials:'omit',headers:{'content-type':'application/json'},
    body:JSON.stringify({slug:selected,wallet}),signal:AbortSignal.any([token.signal,AbortSignal.timeout(27_000)])});
   if(!response.ok)throw Error(response.status===429?'rate':'unavailable');
   const data=await response.json() as WalletCheck;
   if(!Number.isSafeInteger(data.block)||!Number.isSafeInteger(data.timestamp)||!['room','upcoming','closed','sold-out','wallet-cap'].includes(data.publicStatus)||
    (data.publicStatus==='room'&&(!Number.isSafeInteger(data.publicRemaining)||(data.publicRemaining??0)<1)))throw Error('unavailable');
   if(!token.signal.aborted){setProof(data);setNow(Date.now());}
  }catch(e){if(!token.signal.aborted)setError(e instanceof Error&&e.message==='rate'?t('Too many checks. Try in a minute.','Demasiadas consultas. Inténtalo en un minuto.'):
   t('No wallet result could be verified. Try again.','No se pudo verificar el resultado. Inténtalo de nuevo.'));}
  finally{if(!token.signal.aborted)setWaiting(false);}
 }
 if(!enabled)return null;
 const shown=findPublicMints(rows,now,mode),anyFresh=rows.some(row=>publicMintState(row.terms,now)!=='unavailable');
 const labels={open:t('Open at check','Abierta al consultar'),upcoming:t('Upcoming','Próxima'),closed:t('Closed','Cerrada'),'sold-out':t('Sold out','Agotada'),unavailable:t('Not verified','Sin verificar')};
 const date=(s:number)=>new Date(s*1000).toLocaleString(es?'es-US':'en-US',{year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
 const freshProof=proof&&now-proof.timestamp*1000<120_000&&proof.timestamp*1000<=now+10_000&&proof.close*1000>now?proof:null;
 return <section className="radar-finder md-card" aria-labelledby="public-mint-finder-title">
  <div className="radar-finder-head"><h2 id="public-mint-finder-title">{t('Public mint finder','Buscador de acuñaciones públicas')}</h2><span>{t('Robinhood Chain','Robinhood Chain')}</span></div>
  <p>{t('Check the contract price, public cap, remaining supply and source before opening a mint.','Consulta el precio del contrato, el cupo público, el suministro restante y la fuente antes de abrir una acuñación.')}</p>
  <div className="md-filter" role="group" aria-label={t('Public mint filters','Filtros de acuñación pública')}>
   {([['active',t('Open & upcoming','Abiertas y próximas')],['free',t('Free + gas','Gratis + gas')],['all',t('All checked','Todas las consultadas')]] as const).map(([k,label])=><button type="button" key={k} aria-pressed={mode===k} onClick={()=>setMode(k)}>{label}</button>)}
  </div>
  {!shown.length&&<p role="status">{!loaded?t('Checking Robinhood Chain…','Consultando Robinhood Chain…'):!anyFresh?t('No fresh contract data. Checking again shortly.','No hay datos recientes del contrato. Volveremos a consultar.'):
   mode==='free'?t('No verified open or upcoming free mints among the supported contracts at the last check.','No hay acuñaciones gratuitas abiertas o próximas verificadas entre los contratos compatibles.'):
   t('No open or upcoming public phases among the supported contracts at the last check.','No hay fases públicas abiertas o próximas entre los contratos compatibles.')}</p>}
  <div className="radar-finder-list">{shown.map(row=>{
   const state=publicMintState(row.terms,now),info=publicMintDrops[row.key],terms=state==='unavailable'?null:row.terms;
   return <article key={row.key}>
    <header><h3>{info.name}</h3><span>{labels[state]}</span></header>
    {terms&&<><dl>
     <div><dt>{t('Price before gas','Precio sin gas')}</dt><dd>{terms.nativePriceWei==='0'?t('Free + gas','Gratis + gas'):ethPrice(terms.nativePriceWei)+' ETH'}</dd></div>
     <div><dt>{t('Public wallet cap','Cupo público por billetera')}</dt><dd>{terms.walletCap}</dd></div>
     <div><dt>{t('Collection remaining','Disponibles en la colección')}</dt><dd>{terms.collectionRemaining.toLocaleString(es?'es-US':'en-US')}</dd></div>
    </dl><p className="radar-finder-time"><Clock3 size={13} aria-hidden="true"/> {state==='upcoming'?t('Opens','Abre'):t('Ends','Termina')} {date(state==='upcoming'?terms.open:terms.close)} · <a href={'https://robinhoodchain.blockscout.com/block/'+terms.block} target="_blank" rel="noreferrer">{t('Checked at block','Consultado en el bloque')} {terms.block}</a></p></>}
    <div className="radar-finder-actions">
     {state==='open'&&<button type="button" className="button button-outline" aria-expanded={selected===row.key} aria-controls="public-mint-wallet-check" onClick={()=>{resetCheck();setSelected(selected===row.key?null:row.key);}}><Wallet size={15} aria-hidden="true"/>{t('Check public cap','Consultar cupo público')}</button>}
     <a href={info.source} target="_blank" rel="noreferrer">{t('View on OpenSea','Ver en OpenSea')} <ArrowUpRight size={14} aria-hidden="true"/></a>
    </div>
    {selected===row.key&&state==='open'&&<form id="public-mint-wallet-check" className="radar-finder-wallet" onSubmit={submit}>
     <label>{t('Public wallet address','Dirección pública de la billetera')}<input inputMode="text" value={address} autoComplete="off" spellCheck={false} maxLength={42} required placeholder="0x…" onChange={e=>{resetCheck();setAddress(e.target.value);}}/></label>
     <button type="submit" className="button button-lime" disabled={waiting}>{waiting?t('Checking…','Consultando…'):t('Check this mint','Consultar esta acuñación')}</button>
     <p>{t('No signature. Checks the public cap only, not private allowlists or a guaranteed mint.','Sin firma. Solo consulta el cupo público. No verifica listas privadas ni garantiza una acuñación.')}</p>
     <div role="status">{error|| (freshProof?(freshProof.publicStatus==='room'?t('Remaining under public cap: ','Cupo público restante: ')+freshProof.publicRemaining:
      freshProof.publicStatus==='wallet-cap'?t('This wallet has reached its public cap.','Esta billetera alcanzó su cupo público.'):t('No available public cap verified for this wallet.','No se verificó un cupo público disponible.')):proof?t('Wallet check expired. Check again.','La consulta caducó. Inténtalo de nuevo.'):'')}</div>
    </form>}
   </article>;
  })}</div>
 </section>;
}
