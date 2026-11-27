'use client';
import {useEffect,useState} from 'react';
import {readRecentProjects,rememberRecentProject,visibleRecentProjects} from '@/lib/recent-projects';
import type {Project} from '@/lib/catalog';

export function useRecentProjects(scope:string|null,selectedId:string|undefined,show:boolean,storefront:Project[]){
 const key=scope?'rmt-recent-projects-v1:'+scope:null;
 const track=selectedId&&storefront.some(p=>p.id===selectedId)?selectedId:undefined;
 const [snapshot,setSnapshot]=useState<{key:string;visits:ReturnType<typeof readRecentProjects>}|null>(null);
 useEffect(()=>{
  if(!key||(!show&&!track))return;
  function load(){
   if(!key)return;
   const now=Date.now();
   try{setSnapshot({key,visits:readRecentProjects(localStorage.getItem(key),now)});}
   catch{setSnapshot({key,visits:[]});}
  }
  if(track){
   try{localStorage.setItem(key,JSON.stringify(rememberRecentProject(localStorage.getItem(key),track,Date.now())));}
   catch{/* The Library still works if browser storage is unavailable. */}
  }
  load();
  const change=(event:StorageEvent)=>{if(event.key===key||event.key===null)load();};
  if(show)window.addEventListener('storage',change);
  return ()=>window.removeEventListener('storage',change);
 },[key,track,show]);
 function clear(){
  if(!key)return false;
  try{localStorage.removeItem(key);setSnapshot({key,visits:[]});return true;}catch{return false;}
 }
 return {projects:show&&snapshot&&key===snapshot.key?visibleRecentProjects(snapshot.visits,storefront):[],clear};
}
