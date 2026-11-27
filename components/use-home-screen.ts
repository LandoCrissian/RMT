'use client';

import {useEffect,useState} from 'react';
import {mobileInstallHelp,type InstallHelp} from '@/lib/guest-engagement';

type InstallPrompt = Event & {
  prompt: () => Promise<unknown>;
  userChoice: Promise<{outcome: 'accepted'|'dismissed'}>;
};

export function useHomeScreen() {
  const [prompt,setPrompt]=useState<InstallPrompt|null>(null);
  const [help,setHelp]=useState<InstallHelp>(null);
  const [available,setAvailable]=useState(false);
  const [installed,setInstalled]=useState(false);

  useEffect(()=>{
    if(window.self!==window.top)return;
    const mode=window.matchMedia('(display-mode: standalone)');
    const standalone=()=>mode.matches||(navigator as Navigator & {standalone?:boolean}).standalone===true;
    const update=()=>setAvailable(!standalone());
    const onPrompt=(event:Event)=>{
      if(standalone())return;
      event.preventDefault();
      setPrompt(event as InstallPrompt);
    };
    const onInstalled=()=>{setInstalled(true);setPrompt(null);};
    update();
    setHelp(mobileInstallHelp(navigator.userAgent,navigator.platform,navigator.maxTouchPoints));
    window.addEventListener('beforeinstallprompt',onPrompt);
    window.addEventListener('appinstalled',onInstalled);
    mode.addEventListener('change',update);
    return ()=>{
      window.removeEventListener('beforeinstallprompt',onPrompt);
      window.removeEventListener('appinstalled',onInstalled);
      mode.removeEventListener('change',update);
    };
  },[]);

  async function request():Promise<'help'|'accepted'|'dismissed'|'unavailable'> {
    if(!available||installed)return 'unavailable';
    if(!prompt)return help?'help':'unavailable';
    setPrompt(null);
    try{
      await prompt.prompt();
      return (await prompt.userChoice).outcome;
    }catch{return help?'help':'unavailable';}
  }

  return {help,canInstall:available&&!installed&&!!(prompt||help),request};
}
