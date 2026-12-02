import type {WidgetKey} from './mobile-discovery';

export const carouselInterval = { arrivals: 5500, calendar: 5900, featured: 6000, ecosystem: 6000 } as const;
export function canAutoAdvance({count,visible,reducedMotion,paused,interacting}:{
  count:number;visible:boolean;reducedMotion:boolean;paused:boolean;interacting:boolean;
}) {
  return count > 1 && visible && !reducedMotion && !paused && !interacting;
}
export function homepageWidgetGroup(key:WidgetKey):'primary'|'secondary'{
  return key==='arrivals'||key==='calendar'?'primary':'secondary';
}
export function moveHomepageWidget(order:WidgetKey[],key:WidgetKey,step:-1|1):WidgetKey[]{
  const indexes=order.flatMap((item,index)=>homepageWidgetGroup(item)===homepageWidgetGroup(key)?[index]:[]);
  const origin=order.indexOf(key),target=indexes[indexes.indexOf(origin)+step];
  if(origin<0||target===undefined)return order;
  const next=[...order];
  [next[origin],next[target]]=[next[target],next[origin]];
  return next;
}
