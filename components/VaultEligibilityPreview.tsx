'use client';
import {useState} from 'react';
import type {PublicLanguage} from '@/lib/public-locales';

export default function VaultEligibilityPreview({language}:{language:PublicLanguage}){
 const es=language==='es', t=(en:string,spanish:string)=>es?spanish:en;
 const [genesis,setGenesis]=useState(5),[outskirts,setOutskirts]=useState(0);
 const eligible=genesis>=5;
 return <section className="rv-studio" aria-labelledby="rv-eligibility">
  <h2 id="rv-eligibility">{t('Try eligibility','Prueba el acceso')}</h2>
  <label htmlFor="rv-genesis"><span>Genesis</span><output htmlFor="rv-genesis">{genesis}</output></label>
  <input id="rv-genesis" type="range" min="0" max="25" value={genesis} onChange={e=>setGenesis(Number(e.target.value))}/>
  <label htmlFor="rv-outskirts"><span>The Outskirts</span><output htmlFor="rv-outskirts">{outskirts}</output></label>
  <input id="rv-outskirts" type="range" min="0" max="25" value={outskirts} onChange={e=>setOutskirts(Number(e.target.value))}/>
  <dl className="rv-rules" aria-live="polite"><div><dt>{t('Wallet status','Estado de la billetera')}</dt><dd>{eligible?t('Eligible','Cumple los requisitos'):t('Needs 5 Genesis','Requiere 5 Genesis')}</dd></div>
   <div><dt>{t('Active pairings','Parejas activas')}</dt><dd>{eligible?Math.min(genesis,outskirts):0}</dd></div></dl>
  <p className="rv-preview-note">{t('Example only. No wallet check or estimated payouts.','Solo un ejemplo. No verifica billeteras ni estima pagos.')}</p>
 </section>;
}
