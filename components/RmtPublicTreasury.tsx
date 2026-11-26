import {ArrowUpRight,Landmark} from 'lucide-react';
import {ASSETS,formatUnits,type Asset,type AssetTotals} from '@/lib/lammb-vault';
import './rmt-public-operations.css';

export function RmtPublicTreasury({data,es=false}:{data:{totals:AssetTotals;count:number}|null;es?:boolean}){
 const t=(en:string,sp:string)=>es?sp:en;
 const rows=(Object.keys(ASSETS) as Asset[]).filter(asset=>data?.totals[asset]!==undefined);
 return <main className="rmt-ops-shell">
  <header className="rmt-ops-nav"><a href={es?'/es/operations':'/operations'}>{t('← RMT Operations','← Operaciones RMT')}</a><a href={es?'/treasury':'/es/treasury'} hrefLang={es?'en':'es'}>{t('Español','English')}</a></header>
  <section className="rmt-ops-hero"><p>{t('PUBLIC OPERATIONS','OPERACIONES PÚBLICAS')}</p><h1>{t('Treasury','Tesorería')}<span>.</span></h1><p>{t('Verified creator royalties, reported separately from mining research and simulated NFT trading.','Regalías verificadas de creadores, separadas del análisis minero y de las operaciones NFT simuladas.')}</p></section>
  <article className="rmt-ops-card">
   <span className="rmt-ops-icon"><Landmark size={21} aria-hidden="true"/></span><h2>{t('LAMMB royalty receipts','Recibos de regalías de LAMMB')}</h2>
   {data?<><p>{data.count} {t('verified receipts across recipient addresses','recibos verificados entre las direcciones receptoras')}</p>
   {rows.length?<ul className="rmt-ops-amounts">{rows.map(asset=><li key={asset}><strong>{formatUnits(data.totals[asset]!,asset)}</strong> {asset}</li>)}</ul>:<p>{t('No verified receipts logged.','No hay recibos verificados registrados.')}</p>}</>:<p>{t('The royalty ledger is temporarily unavailable.','El registro de regalías no está disponible en este momento.')}</p>}
   <p>{t('These are tracked payments, not a wallet balance, a complete sales history, or Bitcoin mining income.','Son pagos registrados, no el saldo de una billetera, el historial completo de ventas ni ingresos por minería de Bitcoin.')}</p>
   <a className="rmt-ops-source" href="/lammb-vault#treasury">{t('Royalty setting and treasury details','Configuración de regalías y detalles de tesorería')} <ArrowUpRight size={14} aria-hidden="true"/></a>
  </article>
 </main>;
}
