'use client';
import {useEffect,useId,useState,type ReactNode} from 'react';
import {ArrowDown,ArrowUp,SlidersHorizontal} from 'lucide-react';
import {moveWidget,widgetKeys,widgetOrder,type WidgetKey} from '@/lib/mobile-discovery';
import {usePublicLocale} from './PublicLocaleContext';

const key='rmt-widget-order-v1';
const labels:Record<WidgetKey,string>={arrivals:'New to RMT',calendar:'Ecosystem calendar',library:'Your shortcuts',explore:'Explore RMT'};
export default function DiscoveryWidgets({widgets}:{widgets:Record<WidgetKey,ReactNode>}){
  const {t}=usePublicLocale(),id=useId();
  const [order,setOrder]=useState<WidgetKey[]>(()=>widgetOrder(null));
  const [editing,setEditing]=useState(false),[status,setStatus]=useState('');
  useEffect(()=>{try{setOrder(widgetOrder(JSON.parse(localStorage.getItem(key)??'null')));}catch{}},[]);
  function set(next:WidgetKey[],message:string){
    setOrder(next);setStatus(message);
    try{localStorage.setItem(key,JSON.stringify(next));}catch{}
  }
  return <section className="discovery-widgets" aria-labelledby={id}>
    <div className="widget-board-heading"><div><h2 id={id}>{t('Explore RMT')}</h2><p>{t('Find what’s new, what’s next, and what you saved.')}</p></div>
      <button className="widget-settings" type="button" onClick={()=>setEditing(!editing)} aria-expanded={editing} aria-controls={id+'-order'}><SlidersHorizontal size={16}/>{t(editing?'Done':'Customize')}</button>
    </div>
    <div id={id+'-order'} className="widget-order" hidden={!editing}>
      <p>{t('Changes apply only to this browser. Spotlight and directory order stay the same.')}</p>
      <ol>{order.map((item,index)=><li key={item}><span>{t(labels[item])}</span>
        <button type="button" aria-disabled={index===0} aria-label={t('Move up')+' · '+t(labels[item])} onClick={()=>{if(index>0)set(moveWidget(order,item,-1),t('Widget moved.'));}}><ArrowUp size={16}/></button>
        <button type="button" aria-disabled={index===order.length-1} aria-label={t('Move down')+' · '+t(labels[item])} onClick={()=>{if(index<order.length-1)set(moveWidget(order,item,1),t('Widget moved.'));}}><ArrowDown size={16}/></button>
      </li>)}</ol>
      <button type="button" className="widget-settings" onClick={()=>set([...widgetKeys],t('Default order restored.'))}>{t('Reset widget order')}</button>
    </div>
    <span className="sr-only" role="status">{status}</span>
    <div className="widget-board">{order.map(item=><div key={item} className={'home-widget widget-'+item} data-widget={item}>{widgets[item]}</div>)}</div>
  </section>;
}
