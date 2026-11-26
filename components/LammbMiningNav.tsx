import {ArrowLeft} from 'lucide-react';

export function LammbMiningNav({owner=false}:{owner?:boolean}){
 return <nav className="lm-nav" aria-label="Mining Desk navigation">
  <a className="lm-rmt" href="/" aria-label="RMT home"><img src="/icons/rmt-mark-v5.png" alt="" width="27" height="27"/>RMT<span>.</span></a>
  <span className="lm-nav-sep" aria-hidden="true"/><span className="lm-nav-id">RMT OPERATIONS</span>
  <a className="lm-back" href={owner?'/bitcoin-mining':'/operations'}><ArrowLeft size={16}/>{owner?'Mining Desk':'Operations'}</a>
 </nav>;
}
