import {directoryTitle, type PublicLanguage} from './public-locales';
import {spanishText} from './spanish-ui';

const sectionLabels = {
  library:'My library', games:'Games', music:'Music', tools:'Tools', studio:'Builder Studio',
  review:'Review queue', claim:'Claim a project', account:'My account', activity:'Activity',
  profile:'My profile', member:'Member profile', control:'Control Center',
};
export type HubSection = 'discover' | keyof typeof sectionLabels;

export function hubPageTitle(language: PublicLanguage, section: HubSection, project?: string, claim?: string, searching = false) {
  const translate = (label: string) => language === 'es' ? spanishText(label) : label;
  if (project) return `${project} | RMT`;
  if (claim) return `${translate('Claim')} ${claim} | RMT`;
  if (searching && ['discover','library','games','music','tools'].includes(section)) return `${translate('Search results')} | RMT`;
  return section === 'discover' ? directoryTitle(language) : `${translate(sectionLabels[section])} | RMT`;
}
