'use client';
import {usePublicLocale} from './PublicLocaleContext';
import {useEffect,useState} from 'react';
import {ArrowRight} from 'lucide-react';
import type {DiscoveryPage} from '@/lib/client/discovery';

export default function InterestPicker({page,busy,onSave}:{page:Pick<DiscoveryPage,'interests'|'categories'|'categoryLabels'>;busy:boolean;onSave:(values:string[])=>Promise<boolean>}) {
  const {t}=usePublicLocale();
  const [open,setOpen]=useState(false);
  const [selected,setSelected]=useState(page.interests);
  useEffect(()=>{setSelected(page.interests);},[page.interests]);
  async function save(values:string[]) {
    if(await onSave(values))setOpen(false);
  }
  return <section className="activity-profile-card interest-picker" data-expanded={open}>
    <h2>{t('Your interests')}</h2>
    {open?<><fieldset disabled={busy}><legend>{t('Choose the topics you want to follow.')}</legend>
      {page.categories.map(category=><label key={category}><input type="checkbox" checked={selected.includes(category)} onChange={event=>setSelected(current=>event.target.checked?[...current,category]:current.filter(value=>value!==category))}/>{t(page.categoryLabels[category])}</label>)}</fieldset>
      <div className="preference-actions"><button type="button" disabled={busy} onClick={()=>void save(selected)}>{t('Save interests')}</button>
      <button type="button" disabled={busy} onClick={()=>{setSelected(page.interests);setOpen(false);}}>{t('Cancel')}</button></div>
      {(page.interests.length>0)&&<button type="button" disabled={busy} onClick={()=>void save([])}>{t('Reset interests')}</button>}</>
    :<><p>{page.interests.length?page.interests.map(id=>t(page.categoryLabels[id])).join(' · '):t('Choose topics for your For You feed. Your selections are private.')}</p><button type="button" aria-expanded={open} onClick={()=>setOpen(true)}>{t('Edit interests')} <ArrowRight size={15}/></button></>}
  </section>;

}
