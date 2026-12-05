export const miningOwnerPath = '/lammb-vault/market/owner';
export const mintAssistOwnerPath = '/mint-assist/';

export type AccountContinuation = {href: string; label: string; context: string};

/** Only application destinations are permitted; never echo an arbitrary redirect URL. */
export function accountContinuation(value: unknown): AccountContinuation | null {
  if (typeof value !== 'string' || value.length > 180 || /[\u0000-\u0020\u007f\\]/.test(value)) return null;
  if (value.startsWith('/es/') || /^\/es(?:[?#]|$)/.test(value)) {
    const unprefixed=value.slice(3).replace(/^([?#])/,'/$1');
    if (!/^\/(?:projects\/|[?#])/.test(unprefixed)) return null;
    const paired=accountContinuation(unprefixed);
    return paired ? {...paired, href:value} : null;
  }
  if (/^\/#claim\/[a-zA-Z0-9][a-zA-Z0-9-]{0,119}$/.test(value)) {
    return {href: value, label: 'Continue to your project', context: 'Your project’s ownership claim is ready to continue after sign-in.'};
  }
  if (/^\/projects\/[a-zA-Z0-9][a-zA-Z0-9-]{0,119}(?:#updates)?$/.test(value) || /^\/#project\/[a-zA-Z0-9][a-zA-Z0-9-]{0,119}$/.test(value)) {
    return {href: value, label: 'Continue to your project', context: 'Return to the project you were exploring after sign-in.'};
  }
  if (/^\/(?:\?studio=(?:add|claims|projects(?:&project=[a-z0-9][a-z0-9-]{0,119})?))?#studio$/.test(value)) {
    return {href: value, label: 'Continue to Builder Studio', context: value.includes('studio=projects') ? 'Your project management workspace is ready after sign-in.' : value.includes('studio=claims') ? 'Return to your ownership claims after sign-in.' : 'Continue your project application in Builder Studio after sign-in.'};
  }
  if(value===miningOwnerPath)return {href:value,label:'Return to Mining Desk owner access',context:'Sign in with the existing RMT owner account to manage the Braiins connection.'};
  if(value===mintAssistOwnerPath||value===mintAssistOwnerPath+'?lang=es')return {href:value,label:'Open Mint Assist',context:'Sign in with your RMT owner account to schedule testnet mints.'};
  if(value==='/lammb-vault/market#operator')return {href:value,label:'Return to the Bitcoin Mining Desk',context:'Sign in with the RMT owner account to unlock private mining tools.'};
  if (value === '/#library') return {href: value, label: 'Continue to your library', context: 'Return to your saved projects after sign-in.'};
  if (value === '/#profile') return {href: value, label: 'Continue to your profile', context: 'Choose what to share on your RMT profile after sign-in.'};
  if (value === '/#control' || value === '/?workspace=calendar#control') return {href:value,label:'Open the Control Center',context:'Return to RMT site management after sign-in. Your account must have administrator access.'};
  if (value === '/#activity') return {href: value, label: 'Continue to activity', context: 'Return to the latest project activity after sign-in.'};
  if (/^\/u\/[a-z0-9][a-z0-9_-]{1,22}[a-z0-9]$/.test(value)) return {href: value, label: 'Continue to this profile', context: 'Return to the member profile you were exploring after sign-in.'};
  if (/^\/#(?:discover|games|music|tools)$/.test(value)) return {href: value, label: 'Continue exploring', context: 'Return to the directory you were exploring after sign-in.'};
  return null;
}

export function signInHref(returnTo = '/#account'): string {
  const next = accountContinuation(returnTo);
  const home=returnTo===mintAssistOwnerPath+'?lang=es' || returnTo.startsWith('/es/') || /^\/es(?:[?#]|$)/.test(returnTo) ? '/es' : '/';
  return next ? home+'?continue=' + encodeURIComponent(next.href) + '#account' : home+'#account';
}

export function continuationFromSearch(search: string): AccountContinuation | null {
  if (search.length > 2048) return null;
  const values = new URLSearchParams(search).getAll('continue');
  return values.length === 1 ? accountContinuation(values[0]) : null;
}

export function studioSectionFromSearch(search: string): 'add' | 'projects' | 'claims' {
  const values = new URLSearchParams(search).getAll('studio');
  return values.length === 1 && (values[0] === 'projects' || values[0] === 'claims') ? values[0] : 'add';
}

export function studioProjectFromSearch(search:string):string|null {
 if(search.length>512||studioSectionFromSearch(search)!=='projects')return null;
 const values=new URLSearchParams(search).getAll('project');
 return values.length===1&&/^[a-z0-9][a-z0-9-]{0,119}$/.test(values[0])?values[0]:null;
}
