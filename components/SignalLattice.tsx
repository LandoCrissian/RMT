import {signalNodes,type SignalNode,type SignalOutcome} from '@/lib/signal-replay';

export const signalAnchors:Record<SignalNode,readonly [number,number]> = {
 market:[105,222],opportunity:[212,150],strategy:[329,93],memory:[344,220],eligibility:[462,113],
 liquidity:[464,307],risk:[561,226],decision:[655,141],ledger:[670,271],performance:[578,342],
};
const routes=[
 'M105 222C143 213 170 156 212 150', 'M212 150C245 142 263 90 329 93',
 'M329 93C392 102 404 166 344 220', 'M344 220C377 184 414 105 462 113',
 'M462 113C511 124 539 219 464 307', 'M464 307C492 281 536 285 561 226',
 'M561 226C577 172 619 164 655 141', 'M655 141C701 140 731 235 670 271',
 'M670 271C657 312 614 323 578 342',
] as const;
const context=[
 'M46 240C116 138 141 95 226 104S295 141 329 93S423 38 510 72S582 146 655 141S731 163 726 219',
 'M56 263C153 271 177 208 212 150S267 134 344 220S420 344 464 307S514 269 561 226',
 'M100 307C176 310 178 218 244 230S325 267 344 220S370 133 436 163S472 215 561 226',
 'M124 181C170 96 250 50 334 51S433 50 462 113S503 208 550 171S622 85 699 114',
 'M160 335C255 303 277 246 344 220S412 209 451 225S529 305 578 342S662 364 710 323',
 'M210 346C258 363 302 331 358 325S425 298 464 307S540 372 578 342',
 'M310 51C389 49 427 94 462 113S515 129 560 106S642 50 690 91',
 'M44 256C119 200 134 220 193 236S275 233 317 191S434 139 503 172S575 198 610 250S671 311 727 265',
 'M82 293C126 311 191 312 228 279S295 203 344 220S391 271 441 279S528 264 561 226S605 184 645 209S694 261 715 248',
] as const;
const contours=[
 'M48 235C113 153 153 144 198 99C262 37 362 28 412 44C475 61 499 44 565 75C606 94 641 87 691 109C736 130 746 180 740 230C737 296 695 339 643 363C588 389 527 351 472 360C405 370 359 344 314 352C229 369 184 336 132 325C85 320 36 305 48 235Z',
 'M76 238C153 160 174 156 210 117C269 55 361 47 411 62C457 76 493 60 552 90C606 110 639 103 676 125C716 149 729 181 721 232C714 280 680 321 631 343C577 367 530 332 472 341C408 351 357 330 310 334C241 347 196 314 143 308C109 305 69 291 76 238Z',
 'M105 237C164 180 189 166 222 131C286 75 357 67 407 79C453 92 491 81 542 103C591 125 629 122 664 140C697 157 710 187 702 228C694 271 666 302 619 324C576 344 527 317 474 322C410 332 353 306 307 317C250 325 204 292 158 287C133 283 100 270 105 237Z',
] as const;

/** Geometry renders with no canvas, external assets or automatic animation. */
export function SignalLattice({step,outcome='continue',pulse=false,preview=false}:{
 step:number;outcome?:SignalOutcome;pulse?:boolean;preview?:boolean;
}){
 const active=Math.max(0,Math.min(step,signalNodes.length-1)), route=routes[active-1];
 return <svg className="sig-lattice" viewBox={preview?'32 38 710 350':'0 0 760 408'} aria-hidden="true" focusable="false" data-outcome={outcome}>
  <g className="sig-contours">{contours.map(d=><path key={d} d={d}/>)}</g>
  <g className="sig-filaments">{context.map(d=><path key={d} d={d}/>)}</g>
  <g className="sig-axon-tracks">{routes.map((d,i)=><path key={d} d={d} data-visited={i<active} data-current={i===active-1}/>)}</g>
  {signalNodes.map((node,i)=>{
   const [x,y]=signalAnchors[node];
   return <g key={node} className="sig-soma" data-current={i===active} data-visited={i<=active} transform={`translate(${x},${y})`}>
    <circle r={i===active?24:15} className="sig-soma-aura"/><circle r={i===active?16:9} className="sig-soma-ring"/><circle r={i===active?5:3} className="sig-soma-core"/>
    {i===active&&<path className="sig-brackets" d="M-29 -17v-12h12m34 0h12v12m0 34v12H17m-34 0h-12V17"/>}
   </g>;
  })}
  {!preview&&pulse&&route&&<circle className="sig-travel" r="3.6">
   <animateMotion path={route} dur="0.64s" begin="0s" repeatCount="1" fill="freeze"/>
   <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.16;0.72;1" dur="0.64s" begin="0s" repeatCount="1" fill="freeze"/>
  </circle>}
 </svg>;
}
