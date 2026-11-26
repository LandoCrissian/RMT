import type {Project} from './catalog';

// Collection identity and artwork sources are recorded in docs/catalog-sources.md.
const listedAt = '2026-11-26T05:12:00Z';

export const novemberCollections: Project[] = [
  {
    id:"guns-of-the-hood",slug:"guns-of-the-hood",name:"Guns of the Hood",
    tagline:"Collectible crates for a virtual range.",
    description:"Guns Of The Hood is a Robinhood Chain collection of crates that reveal digital gear for its virtual range.",
    category:"Games",classification:{primary:'nft',secondary:["gaming"],labels:{"nft": "NFTs & Collectibles", "gaming": "Gaming"}},
    website:'',launchUrl:"https://opensea.io/collection/guns-of-the-hood",launchLabel:'View on OpenSea',links:[],
    collections:[{name:"Guns Of The Hood",url:"https://opensea.io/collection/guns-of-the-hood",chain:'Robinhood Chain',relationship:'Primary collection'}],
    initials:"GOTH",accent:"#dbff3d",cover:"/projects/guns-of-the-hood-logo.webp",logo:"/projects/guns-of-the-hood-logo.webp",coverFit:'contain',coverAspectRatio:1,coverBackground:"#1b250d",
    claimed:false,source:'curated',sourceStatus:'confirmed',listedAt,
  },
  {
    id:"digital-humans",slug:"digital-humans",name:"Digital Humans",
    tagline:"Characters from the Shadow universe.",
    description:"Digital Humans is a character collection by Souls Club. Its OpenSea profile ties the characters to the dungeon-based Shadow universe.",
    category:"Games",classification:{primary:'nft',secondary:["gaming"],labels:{"nft": "NFTs & Collectibles", "gaming": "Gaming"}},
    website:'',launchUrl:"https://opensea.io/collection/digitalhumans",launchLabel:'View on OpenSea',links:[],
    collections:[{name:"Digital humans",url:"https://opensea.io/collection/digitalhumans",chain:'Robinhood Chain',relationship:'Primary collection'}],
    initials:"DH",accent:"#a8b8f1",cover:"/projects/digital-humans-banner.webp",logo:"/projects/digital-humans-logo.webp",coverFit:'contain',coverAspectRatio:1,coverBackground:"#161a26",
    claimed:false,source:'curated',sourceStatus:'confirmed',listedAt,
  },
  {
    id:"rh-machines",slug:"rh-machines",name:"RH MACHINES",
    tagline:"Machine characters by Papotoshi.",
    description:"RH MACHINES is an art collection on Robinhood Chain by Papotoshi, the creator of BTC MACHINE.",
    category:"Community",classification:{primary:'nft',secondary:["art"],labels:{"nft": "NFTs & Collectibles", "art": "Art & Entertainment"}},
    website:'',launchUrl:"https://opensea.io/collection/rhmachines",launchLabel:'View on OpenSea',links:[],
    collections:[{name:"RH MACHINES",url:"https://opensea.io/collection/rhmachines",chain:'Robinhood Chain',relationship:'Primary collection'}],
    initials:"RHM",accent:"#c4ff32",cover:"/projects/rh-machines-banner.webp",logo:"/projects/rh-machines-logo.webp",coverFit:'contain',coverAspectRatio:2.994012,coverBackground:"#272810",
    claimed:false,source:'curated',sourceStatus:'confirmed',listedAt,
  },
  {
    id:"toys-rh",slug:"toys-rh",name:"Toys",
    tagline:"A shelf of digital toy characters.",
    description:"Toys is a Robinhood Chain collection of digital toy characters with different roles, outfits and accessories.",
    category:"Community",classification:{primary:'nft',secondary:["art"],labels:{"nft": "NFTs & Collectibles", "art": "Art & Entertainment"}},
    website:'',launchUrl:"https://opensea.io/collection/toysrh",launchLabel:'View on OpenSea',links:[],
    collections:[{name:"Toys",url:"https://opensea.io/collection/toysrh",chain:'Robinhood Chain',relationship:'Primary collection'}],
    initials:"TOY",accent:"#dcff6f",cover:"/projects/toys-rh-banner.webp",logo:"/projects/toys-rh-logo.webp",coverFit:'contain',coverAspectRatio:2,coverBackground:"#1c2718",
    claimed:false,source:'curated',sourceStatus:'confirmed',listedAt,
  },
  {
    id:"hex-lings",slug:"hex-lings",name:"Hex-lings // Plush-lings",
    tagline:"Pixel characters shaped by their holders.",
    description:"Hex-lings // Plush-lings is a Robinhood Chain collection of on-chain pixel characters. A Hex-ling’s appearance can change with its holding wallet until it is frozen.",
    category:"Community",classification:{primary:'nft',secondary:["art"],labels:{"nft": "NFTs & Collectibles", "art": "Art & Entertainment"}},
    website:'',launchUrl:"https://opensea.io/collection/hex-lings",launchLabel:'View on OpenSea',links:[],
    collections:[{name:"Hex-lings // Plush-lings",url:"https://opensea.io/collection/hex-lings",chain:'Robinhood Chain',relationship:'Primary collection'}],
    initials:"HEX",accent:"#e4f996",cover:"/projects/hex-lings-banner.webp",logo:"/projects/hex-lings-logo.webp",coverFit:'contain',coverAspectRatio:2.403846,coverBackground:"#172637",
    claimed:false,source:'curated',sourceStatus:'confirmed',listedAt,
  },
  {
    id:"rektobear",slug:"rektobear",name:"Rektobear",
    tagline:"Pixel bears with a crypto-market sense of humor.",
    description:"Rektobear is a Robinhood Chain pixel-art collection that turns crypto-market ups and downs into bear characters.",
    category:"Community",classification:{primary:'nft',secondary:["art"],labels:{"nft": "NFTs & Collectibles", "art": "Art & Entertainment"}},
    website:'',launchUrl:"https://opensea.io/collection/rektobear",launchLabel:'View on OpenSea',links:[],
    collections:[{name:"Rektobear",url:"https://opensea.io/collection/rektobear",chain:'Robinhood Chain',relationship:'Primary collection'}],
    initials:"RB",accent:"#ff9c78",cover:"/projects/rektobear-logo.webp",logo:"/projects/rektobear-logo.webp",coverFit:'contain',coverAspectRatio:1,coverBackground:"#2d1614",
    claimed:false,source:'curated',sourceStatus:'confirmed',listedAt,
  },
];
