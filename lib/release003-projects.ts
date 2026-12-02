import type {Project} from './catalog';

export const hoodSurvivorsMarket={projectId:'hood-survivors',slug:'hood-survivors-rh',contract:'0x2d77097530512dd9d3dbc6e80c36d5c9ce26effb'} as const;
export const chainSocietyMarket={projectId:'fomo4nft',slug:'chain-society',contract:'0x42411286529e1da56c7c8c7535737961b2e06955'} as const;
export const chainSocietyUrl='https://opensea.io/collection/chain-society';
export const marketCollectionName=(id:string)=>id===chainSocietyMarket.projectId?'Chain Society':undefined;

export const release003Projects:Project[]=[
 {
  id:hoodSurvivorsMarket.projectId,slug:'hood-survivors',name:'Hood Survivors',
  category:'Community',classification:{primary:'nft',secondary:['communities'],labels:{}},
  tagline:'Streetwear characters and head-to-head games on Robinhood Chain.',
  description:'Hood Survivors is a character collection on Robinhood Chain. Its official site links to Mr.BRC’s profile and describes head-to-head games including rock paper scissors, high card and Hood Dice. Browse the collection on OpenSea or visit the project site to see how the games work.',
  website:'https://hoodsurvivors.xyz/',launchUrl:'https://opensea.io/collection/hood-survivors-rh',launchLabel:'View on OpenSea',
  links:[{label:'Official website',url:'https://hoodsurvivors.xyz/',type:'Community'},{label:'Collection on OpenSea',url:'https://opensea.io/collection/hood-survivors-rh',type:'External collection'}],
  stage:'live',sourceStatus:'confirmed',initials:'HS',accent:'#e7be68',cover:'/projects/hood-survivors-cover.webp',coverAspectRatio:1200/406,logo:'/projects/hood-survivors-logo.webp',
  coverFit:'contain',claimed:false,source:'curated',listedAt:'2026-12-02',
 },
 {
  id:chainSocietyMarket.projectId,slug:'fomo4nft',name:'FOMO4NFT',
  category:'Tools',classification:{primary:'apps',secondary:['devtools','nft'],labels:{}},
  tagline:'Tools for launching and exploring NFTs on Robinhood Chain.',
  description:'FOMO4NFT runs an NFT app and the OnChain Launchpad for Robinhood Chain. Builders can use the launchpad to publish on-chain artwork and configure mint phases and allowlists. The documentation explains optional features such as wallets attached to NFTs and agent registration. Chain Society is listed here as an associated FOMO4NFT collection.',
  website:'https://fomo4nft.com/',launchUrl:'https://launch.fomo4nft.com/launch',launchLabel:'Open launchpad',
  links:[{label:'OnChain Launchpad',url:'https://launch.fomo4nft.com/launch',type:'Creator tool'},{label:'Launchpad documentation',url:'https://launch.fomo4nft.com/docs',type:'Documentation'},{label:'Official website',url:'https://fomo4nft.com/',type:'Application'}],
  collections:[{name:'Chain Society',url:chainSocietyUrl,chain:'Robinhood Chain',relationship:'By FOMO4NFT'}],
  presentation:{supporting:{[chainSocietyUrl]:'/projects/chain-society-logo.webp'}},
  stage:'live',sourceStatus:'confirmed',initials:'F4',accent:'#e99b64',cover:'/projects/fomo4nft-launchpad.webp',coverAspectRatio:1200/400,
  claimed:false,source:'curated',listedAt:'2026-12-02',
 },
];
