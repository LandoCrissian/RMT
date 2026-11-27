'use client';
import {useEffect,useRef} from 'react';
import {sampleSimulation,type NeuralFrame} from '@/lib/neural-core';
import {signalNodes,type ReplayCase,type ReplayEvent,type SignalNode} from '@/lib/signal-replay';
import {signalAnchors,cortex,cerebellum,stem} from './SignalLattice';

type Point=readonly [number,number];
type Edge={a:Point;b:Point;ch:number;depth:number};
type Path=readonly [Point,Point,Point,Point];
const rgb=['70,247,230','191,119,255','189,255,87','255,132,86','96,154,255','253,107,197'];
const channel=(node:SignalNode)=>node==='market'||node==='opportunity'?0:node==='memory'?5:node==='risk'||node==='decision'?2:node==='performance'||node==='ledger'?4:1;
const rgba=(ch:number,a:number)=>'rgba('+rgb[ch]+','+a+')';
function at([a,b,c,d]:Path,t:number):Point{
 const u=1-t;
 return [u*u*u*a[0]+3*u*u*t*b[0]+3*u*t*t*c[0]+t*t*t*d[0],u*u*u*a[1]+3*u*u*t*b[1]+3*u*t*t*c[1]+t*t*t*d[1]];
}
function curve(a:Point,b:Point,bend:number):Path{
 const dx=b[0]-a[0],dy=b[1]-a[1];
 return [a,[a[0]+dx*.26-dy*bend,a[1]+dy*.18+dx*bend],[a[0]+dx*.72-dy*bend,a[1]+dy*.79+dx*bend],b];
}
function geometry(g:CanvasRenderingContext2D,count:number){
 const mask=new Path2D(cortex+' '+cerebellum+' '+stem);
 const neurons:{p:Point;ch:number;depth:number}[]=[];
 let seed=1987;
 const rand=()=>((seed=(seed*16807)%2147483647)/2147483647);
 for(let i=0;i<1600&&neurons.length<count;i++){
  const x=63+rand()*656,y=29+rand()*350;
  if(!g.isPointInPath(mask,x,y))continue;
  const anchor=signalNodes.reduce((a,b)=>Math.hypot(x-signalAnchors[a][0],y-signalAnchors[a][1])<Math.hypot(x-signalAnchors[b][0],y-signalAnchors[b][1])?a:b);
  neurons.push({p:[x,y],ch:channel(anchor),depth:rand()});
 }
 const edges:Edge[]=[];
 for(let i=0;i<neurons.length;i++){
  const a=neurons[i];
  const nearest=neurons.map((b,j)=>({b,j,d:Math.hypot(a.p[0]-b.p[0],a.p[1]-b.p[1])})).filter(v=>v.j!==i&&v.d<58).sort((a,b)=>a.d-b.d).slice(0,3);
  for(const {b,j} of nearest)if(j>i)edges.push({a:a.p,b:b.p,ch:a.ch,depth:a.depth});
 }
 return {neurons,edges};
}
function comet(g:CanvasRenderingContext2D,p:Path,t:number,ch:number,strength:number){
 if(t<=0||t>1.34)return;
 const tail=.34, segments=13;
 g.lineCap='round';
 for(let i=0;i<segments;i++){
  const from=t-tail+i*tail/segments,to=t-tail+(i+1)*tail/segments;
  if(to<0||from>=1)continue;
  const a=at(p,Math.max(0,from)),b=at(p,Math.min(1,to)), glow=((i+1)/segments)**2*strength;
  g.beginPath();g.moveTo(...a);g.lineTo(...b);
  g.lineWidth=7;g.strokeStyle=rgba(ch,glow*.10);g.stroke();
  g.lineWidth=.6+2.5*glow;g.strokeStyle=rgba(ch,glow*.94);g.stroke();
 }
 if(t<1){
  const [x,y]=at(p,t);
  const glow=g.createRadialGradient(x,y,0,x,y,13);
  glow.addColorStop(0,rgba(ch,strength));glow.addColorStop(1,rgba(ch,0));
  g.fillStyle=glow;g.fillRect(x-13,y-13,26,26);
  g.fillStyle=rgba(ch,strength*.95);g.beginPath();g.arc(x,y,3,0,Math.PI*2);g.fill();
  g.fillStyle='rgba(247,255,252,'+strength+')';g.beginPath();g.arc(x,y,1.65,0,Math.PI*2);g.fill();
 }
}
function excitation(g:CanvasRenderingContext2D,f:NeuralFrame,neurons:ReturnType<typeof geometry>['neurons']){
 const {event,age,lane}=f, target=signalAnchors[event.node], index=signalNodes.indexOf(event.node);
 const from:Point=event.from?signalAnchors[event.from]:[target[0]-52,target[1]+28];
 const ch=event.outcome==='reject'?3:channel(event.node);
 const path=curve(from,target,(-1+lane)*.19+(index%2?.28:-.26));
 const arrive=760;
 comet(g,path,age/arrive,ch,1);
 if(age>105)comet(g,path,(age-105)/arrive,ch,.53);
 const t=(age-arrive+115)/570;
 if(t<=0||t>=1.34)return;
 const local=neurons.filter(n=>{const d=Math.hypot(n.p[0]-target[0],n.p[1]-target[1]);return d>15&&d<84;});
 for(let i=0;i<4&&i<local.length;i++){
  const tip=local[(lane*7+index*3+i*5)%local.length].p;
  comet(g,curve(target,tip,i%2?.30:-.27),t-i*.052,ch,.74);
 }
 if(t<1){
  const [x,y]=target,r=13+t*31,glow=g.createRadialGradient(x,y,0,x,y,r);
  glow.addColorStop(0,rgba(ch,(1-t)*.48));glow.addColorStop(1,rgba(ch,0));
  g.fillStyle=glow;g.fillRect(x-r,y-r,r*2,r*2);
  g.strokeStyle=rgba(ch,(1-t)*.67);g.lineWidth=1;
  g.beginPath();g.arc(x,y,6+t*22,0,Math.PI*2);g.stroke();
 }
}

export function NeuralCanvas({traces,clock,enabled,visible}:{
 traces:Readonly<Record<ReplayCase,readonly ReplayEvent[]>>;clock:{current:number};enabled:boolean;visible:boolean;
}){
 const base=useRef<HTMLCanvasElement>(null), active=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const bg=base.current, fg=active.current, b=bg?.getContext('2d'),g=fg?.getContext('2d');
  if(!bg||!fg||!b||!g)return;
  let mesh:ReturnType<typeof geometry>|undefined,raf=0,stamp=-Infinity;
  function size(){
   if(!bg||!fg||!b||!g)return;
   const width=fg.clientWidth;
   // Cap backing resolution and drop geometry density on small screens.
   const w=Math.min(1100,Math.max(360,Math.round(width*Math.min(1.5,window.devicePixelRatio||1))));
   for(const c of [bg,fg]){c.width=w;c.height=Math.round(w*408/760);}
   mesh=geometry(b,width<500?180:320);
   b.setTransform(w/760,0,0,bg.height/408,0,0);g.setTransform(w/760,0,0,fg.height/408,0,0);
   for(const edge of mesh.edges){
    const {a,b:to,ch,depth}=edge;
    b.beginPath();b.moveTo(...a);b.quadraticCurveTo((a[0]+to[0])/2+4,(a[1]+to[1])/2-8,...to);
    b.strokeStyle=rgba(ch,.10+depth*.22);b.lineWidth=.55+depth*.72;b.stroke();
   }
   for(const {p,ch,depth} of mesh.neurons){
    b.fillStyle=rgba(ch,.08+depth*.15);b.beginPath();b.arc(...p,2+depth*2.2,0,Math.PI*2);b.fill();
    b.fillStyle=rgba(ch,.27+depth*.56);b.beginPath();b.arc(...p,.62+depth*1.25,0,Math.PI*2);b.fill();
   }
  }
  size();
  const ro=new ResizeObserver(size);ro.observe(fg);
  const draw=(now:number)=>{
   if(now-stamp>=32&&mesh){
    stamp=now;g.clearRect(0,0,760,408);
    const {frames}=sampleSimulation(traces,now-clock.current,false);
    fg.dataset.impulses=String(frames.length);
    for(const frame of frames)excitation(g,frame,mesh.neurons);
   }
   raf=requestAnimationFrame(draw);
  };
  if(enabled&&visible)raf=requestAnimationFrame(draw);
  return ()=>{cancelAnimationFrame(raf);ro.disconnect();delete fg.dataset.impulses;};
 },[traces,clock,enabled,visible]);
 return <div className="nc-canvas" aria-hidden="true"><canvas ref={base}/><canvas ref={active}/></div>;
}
