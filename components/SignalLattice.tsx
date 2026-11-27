import {useId} from 'react';
import {signalNodes,type SignalNode,type SignalOutcome} from '@/lib/signal-replay';

export const signalAnchors:Record<SignalNode,readonly [number,number]> = {
 market:[118,209],opportunity:[215,139],strategy:[328,92],memory:[344,212],eligibility:[463,108],
 liquidity:[464,282],risk:[553,203],decision:[659,148],ledger:[640,266],performance:[557,315],
};
const channels:Record<SignalNode,'sensing'|'reasoning'|'review'|'record'>={
 market:'sensing',opportunity:'sensing',strategy:'reasoning',memory:'reasoning',eligibility:'reasoning',
 liquidity:'reasoning',risk:'review',decision:'review',ledger:'record',performance:'record',
};
const poolColors={sensing:'#70f3db',reasoning:'#c6a2ff',review:'#cde78c',record:'#91baff',reject:'#ffc078',pass:'#ddff8b'} as const;
const routes=[
 'M118 209C153 198 170 148 215 139', 'M215 139C255 125 267 87 328 92',
 'M328 92C399 100 401 161 344 212', 'M344 212C380 174 413 99 463 108',
 'M463 108C511 119 533 198 464 282', 'M464 282C493 254 523 254 553 203',
 'M553 203C575 164 616 167 659 148', 'M659 148C708 159 701 242 640 266',
 'M640 266C621 298 590 298 557 315',
] as const;

const cortex='M54 226C48 212 54 188 64 173C57 153 72 130 91 121C95 104 114 90 133 87C137 66 161 56 178 58C195 39 218 33 239 39C253 24 283 21 303 31C325 20 350 20 370 31C392 25 414 29 431 39C454 29 485 35 501 49C532 41 557 50 575 65C599 58 629 67 642 84C663 84 683 96 692 115C713 125 724 141 725 160C741 179 735 200 726 214C729 234 712 252 694 260C675 284 645 291 620 284C596 305 571 303 550 290C527 312 499 321 466 310C447 319 416 310 394 299C363 315 330 312 306 297C279 307 257 300 235 291C210 303 172 295 157 282C131 287 106 277 95 265C74 263 55 246 54 226Z';
const cerebellum='M535 277C568 256 626 246 671 254C701 261 699 282 685 296C685 313 666 324 649 325C631 341 609 341 593 337C576 352 548 351 531 339C510 336 499 318 507 302C509 292 520 284 535 277Z';
const stem='M417 278C446 287 464 287 475 281C498 271 519 272 535 282C539 297 524 312 512 321C498 334 500 357 508 379C496 388 470 386 465 376C462 350 452 338 440 322Z';
const folds=[
 'M63 208C101 169 136 177 160 145S183 94 240 82S288 63 306 34',
 'M92 127C119 133 142 124 156 99S188 64 223 61',
 'M59 224C106 210 133 223 165 212S188 178 215 139S262 133 290 111',
 'M72 249C119 237 145 250 178 238S220 207 224 175',
 'M98 270C151 257 172 282 205 265S258 208 285 214S313 246 344 212',
 'M140 88C182 97 213 68 254 62S318 70 338 45',
 'M191 286C234 270 252 252 267 235S294 237 312 248S362 247 383 220',
 'M225 293C251 284 273 275 298 279S331 291 354 276',
 'M255 271C284 244 311 274 340 263S375 243 386 217',
 'M272 134C307 130 315 130 328 92S376 64 398 56',
 'M283 193C322 184 337 148 365 140S396 154 422 123S422 84 460 70',
 'M306 301C339 283 365 309 394 285S418 239 433 233',
 'M341 40C366 54 415 42 431 67S429 95 463 108S510 98 544 80',
 'M373 64C356 101 415 100 412 135S373 166 388 193',
 'M386 218C416 199 406 184 423 168S467 153 485 161S512 162 534 148',
 'M394 300C422 282 450 304 464 282S470 237 492 230S541 240 553 203',
 'M435 62C481 31 515 73 541 66S573 66 603 94',
 'M445 204C470 182 505 187 537 193S576 187 599 167',
 'M460 135C475 123 503 127 527 120S541 98 563 96S597 103 619 113S649 119 665 107',
 'M482 155C506 140 523 141 548 141S594 134 603 120',
 'M493 305C531 290 519 259 550 249S586 259 610 240',
 'M511 86C535 94 536 116 561 120S599 107 627 124S641 156 659 148',
 'M539 209C565 227 611 208 633 187S688 169 709 142',
 'M564 281C582 254 632 264 649 241S662 220 697 224',
 'M584 65C583 83 611 90 637 89S679 98 683 117',
 'M612 148C626 164 635 167 654 161S699 156 722 179',
 'M619 218C656 215 658 193 689 190S716 192 731 203',
 'M648 248C678 244 687 255 709 240',
] as const;
const fissure='M377 37C366 66 391 87 383 109C370 142 380 160 399 180C413 197 403 229 390 250C377 275 389 287 398 298';
const cerebellarFolds=[
 'M514 301C557 275 639 256 694 273','M510 312C560 295 644 263 696 284',
 'M514 321C572 307 631 282 688 292','M527 330C569 324 639 289 682 304',
 'M541 340C597 327 629 303 670 313','M574 343C609 329 646 318 660 319',
 'M442 296C476 307 482 336 484 379','M472 297C497 317 485 323 495 375',
] as const;
const anchors=signalNodes.map(node=>signalAnchors[node]);
const dendrites=anchors.map(([x,y],i)=>[0,1,2,3,4].map(j=>{
 const a=(i*97+j*72+12)*Math.PI/180, l=24+((i*11+j*7)%21);
 const end=(angle:number,len:number)=>[Math.round(x+Math.cos(angle)*len),Math.round(y+Math.sin(angle)*len)] as const;
 const [bx,by]=end(a,l*.58), [cx,cy]=end(a-.2,l*.77), [tx,ty]=end(a+.02,l);
 const [sx,sy]=end(a+.28,l*.88), [rx,ry]=end(a-.26,l*1.13);
 return {d:`M${x} ${y}Q${bx} ${by} ${cx} ${cy}T${tx} ${ty}M${bx} ${by}Q${sx} ${sy} ${rx} ${ry}`,tx,ty};
}));

/** Fixed anatomy provides context; only an advancing replay triggers excitation. */
export function SignalLattice({step,outcome='continue',pulse=false,preview=false}:{
 step:number;outcome?:SignalOutcome;pulse?:boolean;preview?:boolean;
}){
 const id=useId(), active=Math.max(0,Math.min(step,signalNodes.length-1)), route=routes[active-1];
 const beam=outcome==='reject'?'reject':outcome==='allow-paper'?'pass':channels[signalNodes[active]];
 const [x,y]=anchors[active];
 const pool=(key:keyof typeof poolColors)=>`url(#${id}-pool-${key})`;
 return <svg className="sig-lattice" viewBox={preview?'44 20 698 368':'0 0 760 408'} aria-hidden="true" focusable="false" data-beam={beam}>
  <defs>
   <radialGradient id={id+'-shell'} cx=".51" cy=".38" r=".68"><stop stopColor="#222a37"/><stop offset=".64" stopColor="#172129"/><stop offset="1" stopColor="#101719"/></radialGradient>
   <linearGradient id={id+'-rim'} x1="0%" x2="84%" y1="65%" y2="30%"><stop stopColor="#477f81"/><stop offset=".48" stopColor="#66527b"/><stop offset="1" stopColor="#55796e"/></linearGradient>
   {Object.entries(poolColors).map(([key,color])=><radialGradient key={key} id={id+'-pool-'+key}><stop stopColor={color} stopOpacity=".36"/><stop offset=".46" stopColor={color} stopOpacity=".14"/><stop offset="1" stopColor={color} stopOpacity="0"/></radialGradient>)}
   <clipPath id={id+'-anatomy'}><path d={stem}/><path d={cerebellum}/><path d={cortex}/></clipPath>
  </defs>
  <g className="sig-brain-shell" fill={`url(#${id}-shell)`} stroke={`url(#${id}-rim)`}>
   <path d={stem}/><path d={cerebellum}/><path d={cortex}/>
  </g>
  <g clipPath={`url(#${id}-anatomy)`}>
   <g className="sig-brain-depth">
    <ellipse fill={pool('sensing')} cx="154" cy="184" rx="111" ry="103"/>
    <ellipse fill={pool('reasoning')} cx="365" cy="122" rx="194" ry="112"/>
    <ellipse fill={pool('review')} cx="619" cy="165" rx="112" ry="90"/>
    <ellipse fill={pool('record')} cx="569" cy="278" rx="156" ry="97"/>
   </g>
   <g className="sig-brain-folds">
    {folds.map((d,i)=><path key={d} d={d} data-channel={i<6?'sensing':i<20?'reasoning':'review'}/>)}
    <path d={fissure} className="sig-brain-fissure"/>
    {cerebellarFolds.map(d=><path key={d} d={d} data-channel="record"/>)}
   </g>
   <g className="sig-dendrites">
    {dendrites.map((rays,i)=><g key={signalNodes[i]} data-channel={channels[signalNodes[i]]} data-current={i===active}>
     {rays.map(({d,tx,ty},j)=><g key={d}><path d={d}/><circle cx={tx} cy={ty} r={j%2?1.35:1.8}/></g>)}
    </g>)}
   </g>
  </g>
  <g className="sig-axon-tracks">{routes.map((d,i)=><path key={d} d={d} data-channel={channels[signalNodes[i+1]]} data-visited={i<active} data-current={i===active-1}/>)}</g>
  {route&&<g className="sig-current-axon"><path d={route}/><path d={route}/><path d={route}/></g>}
  {signalNodes.map((node,i)=>{
   const [sx,sy]=anchors[i];
   return <g key={node} className="sig-soma" data-channel={channels[node]} data-current={i===active} data-visited={i<=active} transform={`translate(${sx},${sy})`}>
    <circle r={i===active?34:15} className="sig-soma-aura" fill={pool(i===active?beam:channels[node])}/>
    <circle r={i===active?14:8.5} className="sig-soma-ring"/><circle r={i===active?4.8:3} className="sig-soma-core"/>
    {i===active&&<path className="sig-brackets" d="M-23 -13v-9h9m28 0h9v9m0 26v9h-9m-28 0h-9v-9"/>}
   </g>;
  })}
  {!preview&&pulse&&route&&<g className="sig-excitation" data-replay-pulse="true">
   {[0,.12,.24].map((delay,i)=><g key={delay} opacity="0">
    <circle className="sig-travel-halo" r={i===0?8:5}/><circle className="sig-travel" r={i===0?3.4:2}/>
    <animateMotion path={route} dur="0.62s" begin={delay+'s'} repeatCount="1" fill="freeze"/>
    <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.11;0.81;1" dur="0.62s" begin={delay+'s'} repeatCount="1" fill="freeze"/>
   </g>)}
   <circle className="sig-arrival" cx={x} cy={y} r="12" opacity="0">
    <animate attributeName="r" values="12;31" dur="0.42s" begin="0.55s" repeatCount="1" fill="freeze"/>
    <animate attributeName="opacity" values="0;0.8;0" keyTimes="0;0.22;1" dur="0.42s" begin="0.55s" repeatCount="1" fill="freeze"/>
   </circle>
  </g>}
 </svg>;
}
