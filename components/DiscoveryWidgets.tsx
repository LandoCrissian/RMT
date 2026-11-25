'use client';
import {useEffect,useId,useState,type ReactNode} from 'react';
import {ArrowDown,ArrowUp,SlidersHorizontal} from 'lucide-react';
import {widgetKeys,widgetOrder,type WidgetKey} from '@/lib/mobile-discovery';
import {homepageWidgetGroup,moveHomepageWidget} from '@/lib/discovery-carousel';
import {usePublicLocale} from './PublicLocaleContext';

const key='rmt-widget-order-v1';
const labels:Record<WidgetKey,string>={arrivals:'New to RMT',calendar:'Coming up',library:'Your shortcuts',explore:'Explore RMT'};
export function useDiscoveryWidgetOrder(){
  const [order,setOrder]=useState<WidgetKey[]>(()=>widgetOrder(null));
  const primary=order.filter(item=>homepageWidgetGroup(item)==='primary');
  const secondary=order.filter(item=>homepageWidgetGroup(item)==='secondary');
  useEffect(()=>{try{setOrder(widgetOrder(JSON.parse(localStorage.getItem(key)??'null')));}catch{}},[]);
  function update(next:WidgetKey[]){
    setOrder(next);
    try{localStorage.setItem(key,JSON.stringify(next));}catch{}
  }
  return {order,primary,secondary,update};
}
export default function DiscoveryWidgets({widgets,layout}:{widgets:Pick<Record<WidgetKey,ReactNode>,'library'|'explore'>;layout:ReturnType<typeof useDiscoveryWidgetOrder>}){
  const {t}=usePublicLocale(),id=useId();
  const [editing,setEditing]=useState(false),[status,setStatus]=useState('');
  const groups=[layout.primary,layout.secondary];
  function set(next:WidgetKey[],message:string){layout.update(next);setStatus(message);}
  return <section className="discovery-widgets" aria-labelledby={id}>
    <div className="widget-board-heading"><h2 id={id}>{t('Discover more')}</h2>
      <button className="widget-settings" type="button" onClick={()=>setEditing(!editing)} aria-expanded={editing} aria-controls={id+'-order'}><SlidersHorizontal size={16}/>{t(editing?'Done':'Customize')}</button>
    </div>
    <div id={id+'-order'} className="widget-order" hidden={!editing}>
      <p>{t('Your top sections stay above Spotlight. Reorder sections within each group on this browser.')}</p>
      {groups.map((list,group)=><ol key={group} aria-label={t(group===0?'Top of homepage':'Below the directory')}>{list.map((item,index)=><li key={item}><span>{t(labels[item])}</span>
        <button type="button" aria-disabled={index===0} aria-label={t('Move up')+' · '+t(labels[item])} onClick={()=>{if(index>0)set(moveHomepageWidget(layout.order,item,-1),t('Widget moved.'));}}><ArrowUp size={16}/></button>
        <button type="button" aria-disabled={index===list.length-1} aria-label={t('Move down')+' · '+t(labels[item])} onClick={()=>{if(index<list.length-1)set(moveHomepageWidget(layout.order,item,1),t('Widget moved.'));}}><ArrowDown size={16}/></button>
      </li>)}</ol>)}
      <button type="button" className="widget-settings" onClick={()=>set([...widgetKeys],t('Default order restored.'))}>{t('Reset widget order')}</button>
    </div>
    <span className="sr-only" role="status">{status}</span>
    <div className="widget-board">{layout.secondary.map(item=><div key={item} className={'home-widget widget-'+item} data-widget={item}>{widgets[item as 'library'|'explore']}</div>)}</div>
  </section>;
}
