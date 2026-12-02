'use client';
import {useState} from 'react';
import type {PublicLanguage} from '@/lib/public-locales';

export default function VaultStudioPreview({language}:{language:PublicLanguage}){
 const [minimum,setMinimum]=useState(1),[contribution,setContribution]=useState(25);
 const es=language==='es', t=(en:string,spanish:string)=>es?spanish:en;
 const usd=(value:number)=>new Intl.NumberFormat(es?'es-US':'en-US',{style:'currency',currency:'USD'}).format(value);
 return <section className="rv-studio" aria-labelledby="rv-config">
  <h2 id="rv-config">{t('Try your settings','Prueba tu configuración')}</h2>
  <label htmlFor="rv-min"><span>{t('Minimum NFTs per wallet','NFT mínimos por billetera')}</span><output htmlFor="rv-min">{minimum}</output></label>
  <input id="rv-min" type="range" min="1" max="25" value={minimum} onChange={e=>setMinimum(Number(e.target.value))}/>
  <label htmlFor="rv-contribution"><span>{t('Share of received royalties to contribute','Porcentaje de regalías recibidas que se aporta')}</span><output htmlFor="rv-contribution">{contribution}%</output></label>
  <input id="rv-contribution" type="range" min="0" max="100" value={contribution} onChange={e=>setContribution(Number(e.target.value))}/>
  <h3>{t('For every $100 in received royalties','Por cada $100 en regalías recibidas')}</h3>
  <dl className="rv-rules" aria-live="polite"><div><dt>{t('Creator keeps','Conserva el creador')}</dt><dd>{usd(100-contribution)}</dd></div><div><dt>{t('Project vault receives','Recibe la bóveda del proyecto')}</dt><dd>{usd(contribution*0.99)}</dd></div><div><dt>{t('RMT fee · 1% of contributions','Comisión RMT · 1 % de los aportes')}</dt><dd>{usd(contribution*0.01)}</dd></div></dl>
 </section>;
}
