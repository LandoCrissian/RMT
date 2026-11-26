import { ArrowLeft, Compass, UserRound } from 'lucide-react';
import {localizedPath,type PublicLanguage} from '@/lib/public-locales';
import {spanishText} from '@/lib/spanish-ui';

export default function UnavailablePage({kind,language='en'}: {kind: 'project' | 'profile'; language?:PublicLanguage}) {
  const Icon = kind === 'project' ? Compass : UserRound;
  const t=language==='es'?spanishText:(text:string)=>text;
  return <main className="unavailable-page">
    <section>
      <img src="/icons/rmt-mark-v5.png" alt="RMT" width="44" height="44" />
      <h1>{t(kind === 'project' ? 'This project isn’t available.' : 'This profile isn’t available.')}</h1>
      <p>{t(kind === 'project'
        ? 'The link may have changed, or the listing may no longer be in the directory.'
        : 'The member may have made it private, or this link may be out of date.')}</p>
      <a className="button button-lime" href={localizedPath('/',language)}><ArrowLeft size={16} /> {t('Explore RMT')}</a>
      <Icon className="unavailable-mark" size={96} aria-hidden="true" />
    </section>
  </main>;
}
