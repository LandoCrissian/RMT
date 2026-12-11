import Ecosystem from '@/components/Ecosystem';
import {publicPageAlternates} from '@/lib/public-locales';
export const dynamic='force-dynamic';
export const metadata={title:'Datos del ecosistema | RMT',description:'Explora bloques de Robinhood Chain, precios mínimos, ofertas y ventas verificadas en RMT.',alternates:publicPageAlternates('ecosystem','es')};
export default function Page(){return <Ecosystem lang="es"/>;}
