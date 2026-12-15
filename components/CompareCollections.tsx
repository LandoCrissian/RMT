'use client';
import {useState,useEffect} from 'react';
import {ChevronDown,ExternalLink,Link2} from 'lucide-react';
import {destinations,game,pinned,validWindow} from '@/lib/nft-discovery';
import {comparePair,tileArt} from '@/lib/discovery-highlights';
import type {WindowData} from '@/lib/server/nft-window';
import type {Project} from '@/lib/catalog';
import type {Props} from './ExploreRmt';
import DiscoveryQuote from './DiscoveryQuote';
import {MarketCurrencyControl} from './MarketCurrency';
import type {ReactNode} from 'react';

type CompareProps=Pick<Props,'floors'|'es'|'saved'> & {
  ranked:Project[];now:number;window:WindowData|null;choices:string[];
  change:(ids:string[])=>void;open:(p:Project)=>void;save:(p:Project)=>ReactNode;note:ReactNode
};

export default function CompareCollections({floors,es,saved,ranked,now,window,choices,change,open,save,note}:CompareProps){
  const t=(a:string,b:string)=>es?b:a;
  const tracked=ranked.filter(p=>pinned.has(p.id));
  const ids=comparePair(tracked.map(p=>p.id),choices,saved);
  const [copied,copy]=useState('');
  // Keep the selected pair stable if saving or refreshing changes the ranking.
  useEffect(()=>{
    if(ids.length===2&&ids.join()!==choices.join())change(ids);
    copy('');
  },[ids.join(),choices.join()]);
  async function share(){
    try{await navigator.clipboard.writeText(location.href);copy(t('Link copied','Enlace copiado'))}
    catch{copy(location.href)}
  }
  const sorted=tracked.slice().sort((a,b)=>a.name.localeCompare(b.name));
  const valid=validWindow(window,now);
  if(ids.length<2)return <p role="status">{t('Two tracked collections are needed.','Se necesitan dos colecciones registradas.')}</p>;
  return <section className="rmt-compare">
    <div className="compare-heading"><h2>{t('Compare NFTs','Comparar NFT')}</h2><MarketCurrencyControl/></div>
    <p>{t('Choose two collections to compare project links, OpenSea quotes and onchain activity.','Compara los enlaces, los precios de OpenSea y la actividad de dos colecciones.')}</p>
    <div className="share-pair"><button onClick={share}><Link2 size={17}/>{t('Copy comparison link','Copiar enlace de comparación')}</button>
      <span role="status">{copied}</span></div>
    {valid&&<p className="compare-time">{t('Both collections · Blocks ','Ambas colecciones · Bloques ')}{window.from}–{window.through} · {new Date(window.at).toISOString().slice(0,16).replace('T',' ')} UTC</p>}
    <div className="compare-grid">
      {ids.map((id,i)=>{
        const p=tracked.find(v=>v.id===id)!;
        const {contract,slug}=pinned.get(id)!;
        const row=valid?window.rows.find(r=>r.contract===contract):undefined;
        const links=destinations(p);
        const values=[
          [t('Project links','Enlaces'),new Set(links.map(l=>l.url)).size],
          [t('Games listed','Juegos en la ficha'),links.filter(l=>game(l.type)).length],
          [t('Transactions','Transacciones'),row?.transactions],
          [t('Mints','Acuñaciones'),row?.mints],
          [t('Transfers','Transferencias'),row?.transfers],
          [t('Recipients','Destinatarios'),row?.recipients]
        ] as const;
        return <article key={i}>
          <label><select value={id} aria-label={t('Collection ','Colección ')+(i+1)}
            onChange={e=>change(ids.map((old,n)=>n===i?e.target.value:old))}>
            {sorted.map(opt=><option key={opt.id} value={opt.id} disabled={ids[1-i]===opt.id}>{opt.name}</option>)}
          </select><ChevronDown size={16}/></label>
          <div className="compare-cover"><button onClick={()=>open(p)}>
            <img src={tileArt(p)} alt="" referrerPolicy="no-referrer"/><strong>{p.name}</strong>
          </button>{save(p)}</div>
          <div className="compare-prices"><DiscoveryQuote id={id} floors={floors} es={es} now={now}
            fallback={<small>{t('No current OpenSea quote','Sin cotización vigente de OpenSea')}</small>}/></div>
          <dl>{values.map(([key,value])=><div key={key}><dt>{key}</dt>
            <dd>{value===undefined?<span aria-label={t('Unavailable','Sin datos')}>—</span>:value.toLocaleString(es?'es-US':'en-US')}</dd></div>)}</dl>
          <button className="ex-link" onClick={()=>open(p)}>{t('Details','Detalles')}</button>
          <div className="compare-links"><a href={'https://opensea.io/collection/'+slug} target="_blank" rel="noopener noreferrer">OpenSea <ExternalLink size={15}/></a>
          <a href={'https://robinhoodchain.blockscout.com/address/'+contract} target="_blank" rel="noopener noreferrer">Blockscout <ExternalLink size={15}/></a></div>
        </article>;
      })}
    </div>
    <p>{t('A dash means no verified count. Transfers can include gifts.','La raya indica que falta el dato verificado. Las transferencias pueden incluir regalos.')}</p>
    {note}
  </section>
}
