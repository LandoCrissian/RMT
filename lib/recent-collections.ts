import type {Project} from './catalog';

const listedAt = '2026-11-25T18:28:00Z';
const exitOpenSea = 'https://opensea.io/collection/exit-liquidity-society-packs';
const cubistOpenSea = 'https://opensea.io/collection/cubist-hoods-genesis-bmt-collection';
const nftLabel = 'NFTs & Collectibles';
const artLabel = 'Art & Entertainment';
const communityLabel = 'Communities';

export const recentCollections: Project[] = [
  {
    id:'exit-liquidity-society-packs', slug:'exit-liquidity-society-packs', name:'Exit Liquidity Society Packs',
    tagline:'Sealed packs with one collectible card inside.',
    description:'A Robinhood Chain trading-card collection sold in sealed packs. At reveal, each pack opens into one card from a fixed set of 669.',
    category:'Community', classification:{primary:'nft',secondary:['communities'],labels:{nft:nftLabel,communities:communityLabel}},
    website:'https://els.gmgnrepeat.com/', launchUrl:exitOpenSea, launchLabel:'View on OpenSea',
    links:[{label:'Official project site',url:'https://els.gmgnrepeat.com/',type:'Website'}],
    collections:[{name:'Exit Liquidity Society Packs',url:exitOpenSea,chain:'Robinhood Chain',relationship:'Primary collection'}],
    initials:'ELS',accent:'#a5d783',cover:'/projects/exit-liquidity-society-packs.webp',coverFit:'contain',coverAspectRatio:1,coverBackground:'#102718',
    claimed:false,source:'curated',sourceStatus:'confirmed',listedAt,
  },
  {
    id:'cubist-hoods', slug:'cubist-hoods', name:'Cubist Hoods',
    tagline:'Geometric outlaws in the Genesis BMT collection.',
    description:'A collection of 7,777 geometric outlaws by BossMan-Troll on Robinhood Chain. Browse the Genesis BMT collection on OpenSea or explore the creator’s gallery.',
    category:'Community', classification:{primary:'nft',secondary:['art','communities'],labels:{nft:nftLabel,art:artLabel,communities:communityLabel}},
    website:'https://cubisthoods.io/', launchUrl:cubistOpenSea, launchLabel:'View on OpenSea',
    officialXProfile:'https://x.com/CubistHood',
    links:[
      {label:'Official project site',url:'https://cubisthoods.io/',type:'Website'},
      {label:'Official gallery',url:'https://cubisthoods.io/#gallery',type:'Art gallery'},
      {label:'Cubist Hoods on X',url:'https://x.com/CubistHood',type:'Social'},
    ],
    collections:[{name:'Cubist Hoods (Genesis BMT Collection)',url:cubistOpenSea,chain:'Robinhood Chain',relationship:'Primary collection'}],
    initials:'CH',accent:'#f4c268',cover:'/projects/cubist-hoods-banner.webp',logo:'/projects/cubist-hoods-logo.webp',coverFit:'contain',coverAspectRatio:1.5,coverBackground:'#241a23',
    claimed:false,source:'curated',sourceStatus:'confirmed',listedAt,
  },
  {
    id:'the-syndicate', slug:'the-syndicate', name:'The Syndicate',
    tagline:'Cyberpunk character art from New Angeles.',
    description:'A pre-launch cyberpunk profile-picture collection on Robinhood Chain. Explore the crew on the official site. An official OpenSea collection link has not been confirmed.',
    category:'Community', classification:{primary:'nft',secondary:['art','communities'],labels:{nft:nftLabel,art:artLabel,communities:communityLabel}},
    website:'https://syndicaterhc.org/', launchUrl:'https://syndicaterhc.org/#collection', launchLabel:'Explore the artwork',
    officialXProfile:'https://x.com/SyndicateRHC',
    links:[
      {label:'Official project site',url:'https://syndicaterhc.org/',type:'Website'},
      {label:'Official allowlist',url:'https://apply.syndicaterhc.org/',type:'Allowlist'},
      {label:'The Syndicate on X',url:'https://x.com/SyndicateRHC',type:'Social'},
    ],
    initials:'TS',accent:'#ff506b',cover:'/projects/the-syndicate-cover.webp',coverFit:'cover',coverAspectRatio:1100/619,
    claimed:false,source:'curated',sourceStatus:'details-pending',stage:'starting',listedAt,
  },
];
