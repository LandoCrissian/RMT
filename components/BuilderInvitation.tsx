'use client';

import {ArrowRight,Plus,Search} from 'lucide-react';
import {usePublicLocale} from './PublicLocaleContext';
import './builder-invitation.css';

export default function BuilderInvitation({submissionsOpen,claimsOpen,onSubmit,onFind}:{
 submissionsOpen:boolean;claimsOpen:boolean;onSubmit:()=>void;onFind:()=>void;
}) {
 const {t}=usePublicLocale();
 if(!submissionsOpen&&!claimsOpen)return null;
 return <section className="builder-invitation" aria-labelledby="builder-invite-title">
  <div className="builder-invitation-intro">
   <span>{t('FOR ROBINHOOD CHAIN BUILDERS')}</span>
   <h2 id="builder-invite-title">{t('You build it. We help people discover it.')}</h2>
   <p>{t('Put your project, official links and reviewed updates in one place. Listings and ownership claims are free.')}</p>
  </div>
  <div className="builder-invitation-paths">
   <div className="builder-invitation-path">
    <h3><Plus size={16} aria-hidden="true"/>{t('New to the directory?')}</h3>
    {submissionsOpen?<><p>{t('Bring a short description and an official link. RMT reviews applications before listing them.')}</p>
     <button type="button" className="button button-lime" onClick={onSubmit}>{t('Submit a project')} <ArrowRight size={15} aria-hidden="true"/></button></>
     :<p>{t('New project applications are temporarily paused.')}</p>}
   </div>
   <div className="builder-invitation-path">
    <h3><Search size={16} aria-hidden="true"/>{t('Already listed?')}</h3>
    {claimsOpen?<><p>{t('Find your project and choose “Claim this project” on its page. RMT reviews proof before granting edit access.')}</p>
     <button type="button" className="button button-outline" onClick={onFind}>{t('Find my project')} <ArrowRight size={15} aria-hidden="true"/></button></>
     :<p>{t('New ownership claims are temporarily paused.')}</p>}
   </div>
  </div>
 </section>;
}
