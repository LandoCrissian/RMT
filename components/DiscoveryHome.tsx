'use client';
import {SlidersHorizontal,LayoutGrid} from 'lucide-react';
import ExploreRmt,{type Props} from './ExploreRmt';
import Briefing from './Briefing';
import {projectBriefs} from '../lib/server/briefing';
import registry from '../lib/briefing-assets.json';
import {useSources} from './useSources';
import './experience.css';
import './pulse.css';
import './discovery-home.css';

export default function DiscoveryHome({browse,failed,retry,catalogStamp,...props}:Omit<Props,'live'|'tools'> & {catalogStamp:number;browse:()=>void;failed:boolean;retry:()=>void}){
 const live=useSources(failed?undefined:props.projects,catalogStamp),{es,admin}=props;
 const projects=failed&&live.catalog?.length?live.catalog:props.projects;
 const data=projectBriefs(projects,live.market||null,live.now,{sales:null,launches:live.launches||null});
 return <div className="rmt-v6">
  <div className="v6-actions">
   <h1>Robinhood Chain</h1>
   <button aria-label={es?'Directorio':'All projects'} className="v6-directory" onClick={browse}><LayoutGrid size={17}/><span>{es?'Directorio':'All projects'}</span></button>
   <div id="pulse-key"/><div id="alert-key"/>
   {admin&&<button aria-label={es?'Panel de descubrimiento':'Discovery desk'} onClick={()=>window.dispatchEvent(new Event('rmt-open-desk'))}><SlidersHorizontal size={18}/></button>}
  </div>
  {failed&&!live.catalog&&<p role="status">{projects.length?(es?'Último directorio disponible.':'Showing the last available directory.'):(es?'Directorio temporalmente no disponible.':'Directory temporarily unavailable.')} <button className="text-link" onClick={()=>{retry();live.refresh()}}>{es?'Reintentar':'Retry'}</button></p>}
  <ExploreRmt {...props} projects={projects} live={live} tools={<>
   <Briefing lang={es?'es':'en'} preview data={data}/>
   <small className="extra-info">{es?'Registro bursátil consultado':'Stock registry checked'} · {registry.checked.slice(0,16).replace("T"," ")} UTC</small>
  </>}/>
 </div>
}
