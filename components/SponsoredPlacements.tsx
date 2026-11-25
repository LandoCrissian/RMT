'use client';
import {usePublicLocale} from './PublicLocaleContext';
import {useEffect,useRef,useState} from 'react';
import {ArrowUpRight,Radio} from 'lucide-react';
import {ADS,type AdTier} from '@/lib/rmt-commercial';
import './rmt-commercial.css';
type Placement={id:string;tier:AdTier;name:string;slug:string};
function metric(id:string,kind:'impression'|'click'){
  void fetch('/api/advertising/metric',{method:'POST',keepalive:true,headers:{'content-type':'application/json'},body:JSON.stringify({id,kind})}).catch(()=>{});
}
function PlacementCard({row}:{row:Placement}){
  const {t}=usePublicLocale();
  const ref=useRef<HTMLAnchorElement>(null);
  useEffect(()=>{
    const element=ref.current;if(!element||!('IntersectionObserver' in window))return;
    let timeout:number,done=false,visible=false;
    function schedule(){
      window.clearTimeout(timeout);
      if(visible&&!done&&!document.hidden)timeout=window.setTimeout(()=>{
        if(!visible||done||document.hidden)return;done=true;observer.disconnect();metric(row.id,'impression');
      },1000);
    }
    const observer=new IntersectionObserver(([entry])=>{visible=Boolean(entry?.isIntersecting&&entry.intersectionRatio>=.5);schedule();},{threshold:[.5]});
    observer.observe(element);document.addEventListener('visibilitychange',schedule);
    return ()=>{window.clearTimeout(timeout);observer.disconnect();document.removeEventListener('visibilitychange',schedule);};
  },[row.id]);
  return <a ref={ref} className={'rc-placement rc-'+row.tier} href={'/projects/'+encodeURIComponent(row.slug)} onClick={()=>metric(row.id,'click')}>
    <div><span>{t("Sponsored ·")} {ADS[row.tier].name}</span><strong>{row.name}</strong></div><ArrowUpRight size={17}/>
  </a>;
}
export default function SponsoredPlacements(){
  const {t}=usePublicLocale();
  const [rows,setRows]=useState<Placement[]>([]);
  useEffect(()=>{
    const stop=new AbortController();
    void fetch('/api/advertising/placements',{cache:'no-store',signal:stop.signal}).then(async r=>{if(r.ok)setRows((await r.json() as {placements:Placement[]}).placements);}).catch(()=>{});
    return ()=>stop.abort();
  },[]);
  return <><aside className="rc-ad-prompt"><span><Radio size={15}/> {t("RMT Sponsorships")}</span><a href="/advertise">{t("Promote a verified project")} <ArrowUpRight size={15}/></a></aside>
    {(['premier','spotlight','featured'] as const).map(tier=>{
      const group=rows.filter(row=>row.tier===tier);
      return group.length>0&&<section key={tier} className={'rc-placement-group rc-group-'+tier} aria-label={'Paid sponsored placements · '+ADS[tier].name}>
        <h3>{ADS[tier].placement}</h3><div className="rc-placement-grid">{group.map(row=><PlacementCard key={row.id} row={row}/>)}</div>
      </section>;
    })}</>;
}
