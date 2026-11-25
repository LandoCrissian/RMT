export type DirectoryDensity=2|3|4;
export function parseDensity(value:string|null):DirectoryDensity|null {
  return value==='2'?2:value==='3'?3:value==='4'?4:null;
}
export function directoryPageSize(density:DirectoryDensity|null,view:'grid'|'list'){
  return view==='grid'?(density??2)*4:8;
}
export function pageForItem(firstItem:number,pageSize:number){
  return Math.max(1,Math.floor((Math.max(1,firstItem)-1)/pageSize)+1);
}
export const widgetKeys=['arrivals','calendar','library','explore'] as const;
export type WidgetKey=typeof widgetKeys[number];
export function widgetOrder(value:unknown):WidgetKey[]{
  const valid=Array.isArray(value)?value.filter((item):item is WidgetKey=>widgetKeys.some(key=>key===item)):[];
  return Array.from(new Set([...valid,...widgetKeys]));
}
export function moveWidget(order:WidgetKey[],key:WidgetKey,direction:-1|1):WidgetKey[]{
  const next=widgetOrder(order),index=next.indexOf(key),target=index+direction;
  if(index>=0&&target>=0&&target<next.length)[next[index],next[target]]=[next[target],next[index]];
  return next;
}
