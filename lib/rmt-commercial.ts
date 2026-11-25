export const CAMPAIGN_DAYS=30;
export const CAMPAIGN_MS=CAMPAIGN_DAYS*86_400_000;
export const ADVERTISING_PATH='/advertise';
// Product launch switch. Keep false until there is explicit approval to offer ads publicly.
export const PUBLIC_SPONSORSHIPS_ENABLED=false;
export const ADS={
 featured:{name:'Featured',cents:500,capacity:10,placement:'Sponsored row'},
 spotlight:{name:'Spotlight',cents:1500,capacity:6,placement:'Spotlight rail'},
 premier:{name:'Premier',cents:3000,capacity:3,placement:'Premier discovery card'}
} as const;
export type AdTier=keyof typeof ADS;
export const isTier=(x:unknown):x is AdTier=>typeof x==='string'&&Object.hasOwn(ADS,x);
export const isCampaign=(x:unknown):x is string=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
export const PROJECT_ID=/^[a-z0-9][a-z0-9-]{0,119}$/i;
export const money=(cents:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100);
export const tierFor=(balance:number)=>balance>=25?'Founders Circle':balance>=10?'Operator':balance>=5?'Vault':null;
export const NONFINANCIAL_TIERS=[
 {min:5,name:'Vault',detail:'Holder ledger, treasury and mining activity.'},
 {min:10,name:'Operator',detail:'Read-only market monitoring and paper-trading metrics.'},
 {min:25,name:'Founders Circle',detail:'Historical paper-trading evidence and exportable decision log.'}
] as const;
