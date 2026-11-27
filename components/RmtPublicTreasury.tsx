import {RmtOperationsNav} from './RmtOperationsNav';
import {UtilityTitle,UtilityMetrics,UtilityNotice,UtilityStatus} from './utility-ui';
import {utilityCount} from '@/lib/utility-presentation';
import {ArrowUpRight,Landmark} from 'lucide-react';
import {ASSETS,formatUnits,type Asset,type AssetTotals} from '@/lib/lammb-vault';
import './rmt-public-operations.css';

export function RmtPublicTreasury({data,es=false}:{data:{totals:AssetTotals;count:number}|null;es?:boolean}){
 const t=(en:string,sp:string)=>es?sp:en;
 const rows=(Object.keys(ASSETS) as Asset[]).filter(asset=>data?.totals[asset]!==undefined);
 return <main id="operations-content" tabIndex={-1} className="rmt-ops-shell ops-workspace" lang={es?'es':'en'}>
  <RmtOperationsNav active="treasury" es={es}/>
  <UtilityTitle title={t('Treasury','Tesorería')} description={t('Track verified creator royalties separately from mining research and simulated NFT trading.','Consulta las regalías verificadas de creadores, separadas del análisis minero y del trading NFT simulado.')}/>
  <article className="rmt-ops-card">
   <span className="rmt-ops-icon"><Landmark size={21} aria-hidden="true"/></span><h2>{t('LAMMB royalty receipts','Recibos de regalías de LAMMB')}</h2>
   {data?<><UtilityStatus tone={data.count?'evidence':'neutral'}>{t('Verified receipts','Recibos verificados')}</UtilityStatus>
   <p>{utilityCount(data.count,es?'es':'en')} {t('verified receipts across recipient addresses','recibos verificados entre las direcciones receptoras')}</p>
   {rows.length?<UtilityMetrics summary={t('Verified receipts by asset','Recibos verificados por activo')} items={rows.map(asset=>({label:asset,value:formatUnits(data.totals[asset]!,asset)}))}/>:<UtilityNotice>{t('No verified receipts logged.','No hay recibos verificados registrados.')}</UtilityNotice>}</>:<UtilityNotice tone="unavailable" announce>{t('The royalty ledger is temporarily unavailable.','El registro de regalías no está disponible en este momento.')}</UtilityNotice>}
   <p>{t('These are tracked payments, not a wallet balance, a complete sales history, or Bitcoin mining income.','Son pagos registrados, no el saldo de una billetera, el historial completo de ventas ni ingresos por minería de Bitcoin.')}</p>
   <a className="rmt-ops-source" href="/lammb-vault#treasury">{t('Royalty setting and treasury details','Configuración de regalías y detalles (en inglés)')} <ArrowUpRight size={14} aria-hidden="true"/></a>
  </article>
 </main>;
}
