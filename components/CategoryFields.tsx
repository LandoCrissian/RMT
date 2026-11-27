'use client';
import {usePublicLocale} from './PublicLocaleContext';
import type {TaxonomyCategory} from '@/lib/taxonomy';
export default function CategoryFields({choices,ids,onChange,compact=false,primaryName,invalid}:{choices:TaxonomyCategory[];ids:string[];onChange:(ids:string[])=>void;compact?:boolean;primaryName?:string;invalid?:boolean}){
  const {t}=usePublicLocale();
 const active=choices.filter(c=>!c.archived);
 return <fieldset className="taxonomy-fields"><legend>{t("Project categories")}</legend>
 <label className="st-field">{t("Primary category")}<select name={primaryName} aria-invalid={invalid||undefined} aria-describedby={invalid?"submission-field-error":undefined} required value={ids[0]??''} onChange={e=>onChange([e.target.value,...ids.slice(1).filter(id=>id!==e.target.value)])}>
 <option value="" disabled>{t("Choose a category")}</option>{active.map(c=><option key={c.id} value={c.id}>{t(c.name)}</option>)}</select></label>
 {compact?<details className="st-extra-categories"><summary>{t("Secondary categories")}{ids.length>1?" · "+(ids.length-1):""}</summary> <fieldset disabled={!ids[0]}><legend>{t("Secondary categories")}</legend>{active.filter(c=>c.id!==ids[0]).map(c=><label key={c.id}><input type="checkbox" checked={ids.slice(1).includes(c.id)} onChange={e=>onChange(e.target.checked?[...ids,c.id]:ids.filter(id=>id!==c.id))}/>{t(c.name)}</label>)}</fieldset></details>: <fieldset disabled={!ids[0]}><legend>{t("Secondary categories")}</legend>{active.filter(c=>c.id!==ids[0]).map(c=><label key={c.id}><input type="checkbox" checked={ids.slice(1).includes(c.id)} onChange={e=>onChange(e.target.checked?[...ids,c.id]:ids.filter(id=>id!==c.id))}/>{t(c.name)}</label>)}</fieldset>}</fieldset>;
}
